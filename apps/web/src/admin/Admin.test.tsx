import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api.ts';
import { fakeApi, renderWith } from '../testing/fakes.tsx';
import { Admin } from './Admin.tsx';
import { withSchema } from './PromptsPanel.tsx';

const panel = async (name: string) =>
  within((await screen.findByRole('heading', { name })).closest('section')!);

describe('Admin — topics (R1)', () => {
  it('adds, renames, moves and deletes topics', async () => {
    const { api } = renderWith(<Admin />);
    const p = await panel('Темы');
    fireEvent.change(p.getByPlaceholderText(/Новая тема/), { target: { value: ' La familia ' } });
    fireEvent.click(p.getByRole('button', { name: 'Добавить тему' }));
    await waitFor(() => {
      expect(api.createTopic).toHaveBeenCalledWith('La familia');
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Тема добавлена');

    fireEvent.click(p.getByRole('button', { name: 'Ниже: Тема 1' }));
    await waitFor(() => {
      expect(api.updateTopic).toHaveBeenCalledWith(1, { position: 1 });
    });
    expect(p.getByRole('button', { name: 'Выше: Тема 1' })).toBeDisabled();
    fireEvent.click(p.getByRole('button', { name: 'Выше: Тема 2' }));
    await waitFor(() => {
      expect(api.updateTopic).toHaveBeenCalledWith(2, { position: 0 });
    });

    fireEvent.click(p.getAllByRole('button', { name: 'Изменить' })[0]!);
    fireEvent.change(p.getByRole('textbox', { name: 'Название' }), {
      target: { value: 'Saludos' },
    });
    fireEvent.click(p.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => {
      expect(api.updateTopic).toHaveBeenCalledWith(1, { title: 'Saludos' });
    });

    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(p.getAllByRole('button', { name: 'Удалить' })[0]!);
    expect(api.deleteTopic).not.toHaveBeenCalled();
    fireEvent.click(p.getAllByRole('button', { name: 'Удалить' })[0]!);
    await waitFor(() => {
      expect(api.deleteTopic).toHaveBeenCalledWith(1);
    });
  });

  it('shows a red toast when the server refuses', async () => {
    renderWith(
      <Admin />,
      fakeApi({ createTopic: vi.fn(() => Promise.reject(new Error('Invalid request'))) }),
    );
    const p = await panel('Темы');
    fireEvent.change(p.getByPlaceholderText(/Новая тема/), {
      target: { value: 'ben@example.test' },
    });
    fireEvent.click(p.getByRole('button', { name: 'Добавить тему' }));
    expect(await screen.findByRole('status')).toHaveClass('bad');
  });

  it('reports when topics fail to load', async () => {
    renderWith(<Admin />, fakeApi({ topics: vi.fn(() => Promise.reject(new Error('down'))) }));
    expect(await screen.findByText(/down/)).toBeInTheDocument();
  });
});

describe('Admin — import (R2: one JSON, user 2026-12-16)', () => {
  const paste = (p: Awaited<ReturnType<typeof panel>>, text: string) => {
    fireEvent.change(p.getByRole('textbox', { name: /JSON от ИИ/ }), { target: { value: text } });
    fireEvent.click(p.getByRole('button', { name: 'Проверить' }));
  };

  it('shows field errors from the schema before calling the server', async () => {
    const { api } = renderWith(<Admin />);
    const p = await panel('Импорт JSON');
    paste(p, '{"words":[{"es":"hola","type":"phrase"}]}');
    expect(await p.findByText('words.0.ru:')).toBeInTheDocument();
    expect(api.importItems).not.toHaveBeenCalled();
  });

  it('previews words, grammar and verbs with a dry run, then saves them to the chosen topic', async () => {
    const api = fakeApi({
      importItems: vi.fn(() =>
        Promise.resolve({
          added: { words: 1, grammar: 1, verbs: 0 },
          items: ['hola — привет', 'Yo [soy].'],
          duplicates: ['Tú [eres].'],
        }),
      ),
    });
    renderWith(<Admin />, api);
    const p = await panel('Импорт JSON');
    fireEvent.change(p.getByRole('combobox', { name: 'Тема' }), { target: { value: '2' } });
    const file = {
      words: [{ es: 'hola', ru: 'привет', type: 'phrase' }],
      grammar: [{ sentence: 'Yo ___.', answer: 'soy', wrong: ['es', 'eres'] }],
    };
    paste(p, JSON.stringify(file));
    expect(await p.findByText('Tú [eres]. — повтор')).toBeInTheDocument();
    expect(p.getByText(/слова: 1, грамматика: 1, глаголы: 0/)).toBeInTheDocument();
    expect(api.importItems).toHaveBeenCalledWith(2, file, true);
    fireEvent.click(p.getByRole('button', { name: 'Сохранить 2' }));
    await waitFor(() => {
      expect(api.importItems).toHaveBeenLastCalledWith(2, file, false);
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Добавлено: 2');
  });

  it('shows server-side issues of a dry run', async () => {
    const err = new ApiError('Topic 1 not found', 404, [{ path: 'topicId', message: 'missing' }]);
    renderWith(<Admin />, fakeApi({ importItems: vi.fn(() => Promise.reject(err)) }));
    const p = await panel('Импорт JSON');
    paste(p, '{"words":[{"es":"a","ru":"b","type":"noun"}]}');
    expect(await p.findByText('missing')).toBeInTheDocument();
  });

  it('asks for a topic first when there are none', async () => {
    renderWith(<Admin />, fakeApi({ topics: vi.fn(() => Promise.resolve([])) }));
    expect(await screen.findByText('Сначала добавьте тему.')).toBeInTheDocument();
  });
});

describe('Admin — prompt (R3: one prompt, user 2026-12-16)', () => {
  it('copies the prompt, the schema and both, and saves edits', async () => {
    const { api, platform } = renderWith(<Admin />);
    const p = await panel('Промпт для ИИ');
    const box = p.getByRole('textbox', { name: 'Текст промпта' });
    await waitFor(() => {
      expect(box).toHaveValue('Materials prompt');
    });
    fireEvent.click(p.getByRole('button', { name: 'Копировать схему' }));
    expect(platform.copy).toHaveBeenCalledWith('{"s":1}');
    fireEvent.click(p.getByRole('button', { name: 'Копировать промпт' }));
    expect(platform.copy).toHaveBeenCalledWith('Materials prompt');
    fireEvent.click(p.getByRole('button', { name: 'Копировать промпт + схему' }));
    expect(platform.copy).toHaveBeenCalledWith(withSchema('Materials prompt', '{"s":1}'));
    expect(await screen.findByRole('status')).toHaveTextContent('скопирован');

    expect(p.getByRole('button', { name: 'Сохранить промпт' })).toBeDisabled();
    fireEvent.change(box, { target: { value: 'Better' } });
    fireEvent.click(p.getByRole('button', { name: 'Сохранить промпт' }));
    await waitFor(() => {
      expect(api.savePrompt).toHaveBeenCalledWith('Better');
    });
  });

  it('reports a prompt that fails to load', async () => {
    renderWith(<Admin />, fakeApi({ prompt: vi.fn(() => Promise.reject(new Error('nope'))) }));
    expect(await screen.findByText(/Не удалось загрузить промпт: nope/)).toBeInTheDocument();
  });

  it('joins prompt and schema', () => {
    expect(withSchema('P', '{}')).toBe('P\n\nJSON Schema:\n{}\n');
  });
});

describe('Admin — layout (user, 2026-12-16)', () => {
  it('puts the admins before the long word list, which comes last', async () => {
    renderWith(<Admin />);
    await screen.findByRole('heading', { name: 'Слова' });
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings.indexOf('Администраторы')).toBeLessThan(headings.indexOf('Импорт JSON'));
    expect(headings.at(-1)).toBe('Слова');
  });
});

describe('Admin — words: one topic list for showing and adding (R4, R14; user 2026-12-16)', () => {
  const addForm = (p: Awaited<ReturnType<typeof panel>>) =>
    within(p.getByRole('form', { name: 'Добавить слово' }));

  it('adds a word to the shown topic and shows it at once', async () => {
    const { api } = renderWith(<Admin />);
    const p = await panel('Слова');
    await p.findByText('hola');
    const calls = vi.mocked(api.words).mock.calls.length;
    const f = addForm(p);
    fireEvent.change(f.getByRole('textbox', { name: 'Слово' }), { target: { value: ' comer ' } });
    fireEvent.change(f.getByRole('textbox', { name: 'Перевод' }), { target: { value: 'есть' } });
    fireEvent.change(f.getByRole('combobox', { name: 'Часть речи' }), {
      target: { value: 'verb' },
    });
    fireEvent.click(f.getByRole('button', { name: 'Добавить слово' }));
    await waitFor(() => {
      expect(api.createWord).toHaveBeenCalledWith({
        es: 'comer',
        ru: 'есть',
        type: 'verb',
        topicId: 1,
      });
    });
    // The list asks again at once (no page reload needed).
    await waitFor(() => {
      expect(vi.mocked(api.words).mock.calls.length).toBeGreaterThan(calls);
    });
    expect(f.getByRole('textbox', { name: 'Слово' })).toHaveValue('');

    fireEvent.change(p.getByRole('combobox', { name: 'Тема' }), { target: { value: 'none' } });
    await waitFor(() => {
      expect(api.words).toHaveBeenLastCalledWith('none');
    });
    fireEvent.change(f.getByRole('textbox', { name: 'Слово' }), { target: { value: 'la mesa' } });
    fireEvent.change(f.getByRole('textbox', { name: 'Перевод' }), { target: { value: 'стол' } });
    fireEvent.change(f.getByRole('textbox', { name: /Заметка/ }), { target: { value: 'f.' } });
    fireEvent.click(f.getByRole('button', { name: 'Добавить слово' }));
    await waitFor(() => {
      expect(api.createWord).toHaveBeenLastCalledWith({
        es: 'la mesa',
        ru: 'стол',
        note: 'f.',
        topicId: null,
      });
    });
  });

  it('keeps the form when the word already exists', async () => {
    renderWith(
      <Admin />,
      fakeApi({ createWord: vi.fn(() => Promise.reject(new Error('already in the bank'))) }),
    );
    const f = addForm(await panel('Слова'));
    fireEvent.change(f.getByRole('textbox', { name: 'Слово' }), { target: { value: 'hola' } });
    fireEvent.change(f.getByRole('textbox', { name: 'Перевод' }), { target: { value: 'привет' } });
    fireEvent.click(f.getByRole('button', { name: 'Добавить слово' }));
    expect(await screen.findByRole('status')).toHaveTextContent('already in the bank');
    expect(f.getByRole('textbox', { name: 'Слово' })).toHaveValue('hola');
  });

  it('lists, edits, moves and deletes words', async () => {
    const { api } = renderWith(<Admin />);
    const p = await panel('Слова');
    expect(await p.findByText('hola')).toBeInTheDocument();
    expect(api.words).toHaveBeenCalledWith(1);
    const edit = () => within(p.getByRole('form', { name: 'Изменить слово' }));

    fireEvent.click(p.getAllByRole('button', { name: 'Изменить' })[1]!);
    fireEvent.change(edit().getByRole('textbox', { name: 'Перевод' }), {
      target: { value: 'учебник' },
    });
    fireEvent.change(edit().getByRole('textbox', { name: /Заметка/ }), { target: { value: '' } });
    fireEvent.change(edit().getByRole('combobox', { name: 'Тема' }), { target: { value: '' } });
    fireEvent.click(edit().getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => {
      expect(api.updateWord).toHaveBeenCalledWith(2, {
        es: 'el libro',
        ru: 'учебник',
        topicId: null,
      });
    });

    fireEvent.click(p.getAllByRole('button', { name: 'Изменить' })[0]!);
    fireEvent.change(edit().getByRole('textbox', { name: /Заметка/ }), {
      target: { value: 'saludo' },
    });
    fireEvent.change(edit().getByRole('combobox', { name: 'Часть речи' }), {
      target: { value: 'phrase' },
    });
    fireEvent.change(edit().getByRole('combobox', { name: 'Тема' }), { target: { value: '2' } });
    fireEvent.click(edit().getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => {
      expect(api.updateWord).toHaveBeenLastCalledWith(1, {
        es: 'hola',
        ru: 'привет',
        note: 'saludo',
        type: 'phrase',
        topicId: 2,
      });
    });

    fireEvent.click(p.getAllByRole('button', { name: 'Изменить' })[0]!);
    fireEvent.click(p.getByRole('button', { name: 'Отмена' }));
    expect(p.queryByRole('button', { name: 'Отмена' })).not.toBeInTheDocument();

    vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    // The save above may still hold the panel busy (buttons disabled) on a loaded machine.
    await waitFor(() => {
      expect(p.getAllByRole('button', { name: 'Удалить' })[0]).toBeEnabled();
    });
    fireEvent.click(p.getAllByRole('button', { name: 'Удалить' })[0]!);
    await waitFor(() => {
      expect(api.deleteWord).toHaveBeenCalledWith(1);
    });
  });

  it('shows the word type in the list', async () => {
    renderWith(
      <Admin />,
      fakeApi({
        words: vi.fn(() =>
          Promise.resolve([
            { id: 1, es: 'comer', ru: 'есть', note: null, topicId: 1, type: 'verb' as const },
          ]),
        ),
      }),
    );
    expect(
      await (await panel('Слова')).findByText('глагол', { selector: '.meta' }),
    ).toBeInTheDocument();
  });

  it('shows empty and failed lists', async () => {
    renderWith(<Admin />, fakeApi({ words: vi.fn(() => Promise.resolve([])) }));
    expect(await (await panel('Слова')).findByText('Здесь пока нет слов.')).toBeInTheDocument();
  });

  it('reports a list that failed to load', async () => {
    renderWith(<Admin />, fakeApi({ words: vi.fn(() => Promise.reject(new Error('gone'))) }));
    expect(await (await panel('Слова')).findByText(/gone/)).toBeInTheDocument();
  });
});

describe('Admin — admins (R19, user 2026-12-15)', () => {
  it('lists the owner, adds and removes admins by email', async () => {
    const { api } = renderWith(<Admin />);
    const p = await panel('Администраторы');
    expect(await p.findByText('ana@example.test')).toBeInTheDocument();
    expect(p.getByText('владелец')).toBeInTheDocument();
    expect(p.queryByRole('button', { name: /Убрать администратора ana/ })).not.toBeInTheDocument();

    fireEvent.change(p.getByLabelText('Email нового администратора'), {
      target: { value: ' Ben@Example.test ' },
    });
    fireEvent.click(p.getByRole('button', { name: 'Добавить' }));
    await waitFor(() => {
      expect(api.addAdmin).toHaveBeenCalledWith('Ben@Example.test');
    });
    expect(await p.findByText('ben@example.test')).toBeInTheDocument();
    expect(p.getByLabelText('Email нового администратора')).toHaveValue('');

    fireEvent.click(p.getByRole('button', { name: 'Убрать администратора ben@example.test' }));
    await waitFor(() => {
      expect(api.removeAdmin).toHaveBeenCalledWith('ben@example.test');
    });
    await waitFor(() => {
      expect(p.queryByText('ben@example.test')).not.toBeInTheDocument();
    });
  });

  it('shows a refused change as a red toast', async () => {
    renderWith(
      <Admin />,
      fakeApi({ addAdmin: vi.fn(() => Promise.reject(new ApiError('Invalid request', 400))) }),
    );
    const p = await panel('Администраторы');
    fireEvent.change(p.getByLabelText('Email нового администратора'), {
      target: { value: 'ben@example.test' },
    });
    fireEvent.click(p.getByRole('button', { name: 'Добавить' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Invalid request');
  });
});
