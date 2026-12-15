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

describe('Admin — import (R2)', () => {
  const paste = (p: Awaited<ReturnType<typeof panel>>, text: string) => {
    fireEvent.change(p.getByRole('textbox', { name: /JSON от ИИ/ }), { target: { value: text } });
    fireEvent.click(p.getByRole('button', { name: 'Проверить' }));
  };

  it('shows field errors from the schema before calling the server', async () => {
    const { api } = renderWith(<Admin />);
    const p = await panel('Импорт JSON');
    paste(p, '{"items":[{"es":"hola"}]}');
    expect(await p.findByText('items.0.ru:')).toBeInTheDocument();
    expect(api.importItems).not.toHaveBeenCalled();
  });

  it('previews with a dry run, then saves to the chosen topic and kind', async () => {
    const api = fakeApi({
      importItems: vi.fn(() =>
        Promise.resolve({ added: 1, items: ['Yo [soy].'], duplicates: ['Tú [eres].'] }),
      ),
    });
    renderWith(<Admin />, api);
    const p = await panel('Импорт JSON');
    fireEvent.change(p.getByRole('combobox', { name: 'Тема' }), { target: { value: '2' } });
    fireEvent.click(p.getByRole('button', { name: 'Грамматика' }));
    const item = { sentence: 'Yo ___.', answer: 'soy', wrong: ['es', 'eres'] };
    paste(p, JSON.stringify([item]));
    expect(await p.findByText('Tú [eres]. — повтор')).toBeInTheDocument();
    expect(api.importItems).toHaveBeenCalledWith('grammar', 2, [item], true);
    fireEvent.click(p.getByRole('button', { name: 'Сохранить 1' }));
    await waitFor(() => {
      expect(api.importItems).toHaveBeenLastCalledWith('grammar', 2, [item], false);
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Добавлено: 1');
  });

  it('shows server-side issues of a dry run', async () => {
    const err = new ApiError('Topic 1 not found', 404, [{ path: 'topicId', message: 'missing' }]);
    renderWith(<Admin />, fakeApi({ importItems: vi.fn(() => Promise.reject(err)) }));
    const p = await panel('Импорт JSON');
    paste(p, '[{"es":"a","ru":"b"}]');
    expect(await p.findByText('missing')).toBeInTheDocument();
  });

  it('asks for a topic first when there are none', async () => {
    renderWith(<Admin />, fakeApi({ topics: vi.fn(() => Promise.resolve([])) }));
    expect(await screen.findByText('Сначала добавьте тему.')).toBeInTheDocument();
  });
});

describe('Admin — prompts (R3)', () => {
  it('copies the prompt, the schema and both, and saves edits', async () => {
    const { api, platform } = renderWith(<Admin />);
    const p = await panel('Промпты для ИИ');
    const box = p.getByRole('textbox', { name: 'Текст промпта' });
    await waitFor(() => {
      expect(box).toHaveValue('Words prompt');
    });
    fireEvent.click(p.getByRole('button', { name: 'Копировать схему' }));
    expect(platform.copy).toHaveBeenCalledWith('{"w":1}');
    fireEvent.click(p.getByRole('button', { name: 'Глаголы' }));
    await waitFor(() => {
      expect(box).toHaveValue('Verbs prompt');
    });
    fireEvent.click(p.getByRole('button', { name: 'Копировать промпт' }));
    expect(platform.copy).toHaveBeenCalledWith('Verbs prompt');
    fireEvent.click(p.getByRole('button', { name: 'Копировать промпт + схему' }));
    expect(platform.copy).toHaveBeenCalledWith(withSchema('Verbs prompt', '{"v":1}'));
    expect(await screen.findByRole('status')).toHaveTextContent('скопирован');

    expect(p.getByRole('button', { name: 'Сохранить промпт' })).toBeDisabled();
    fireEvent.change(box, { target: { value: 'Better' } });
    fireEvent.click(p.getByRole('button', { name: 'Сохранить промпт' }));
    await waitFor(() => {
      expect(api.savePrompt).toHaveBeenCalledWith('verbs', 'Better');
    });
  });

  it('reports prompts that fail to load', async () => {
    renderWith(<Admin />, fakeApi({ prompts: vi.fn(() => Promise.reject(new Error('nope'))) }));
    expect(await screen.findByText(/Не удалось загрузить промпты: nope/)).toBeInTheDocument();
  });

  it('joins prompt and schema', () => {
    expect(withSchema('P', '{}')).toBe('P\n\nJSON Schema:\n{}\n');
  });
});

describe('Admin — manual word (R4)', () => {
  it('adds a word to the bank only or to a topic', async () => {
    const { api } = renderWith(<Admin />);
    const p = await panel('Добавить слово');
    fireEvent.change(p.getByRole('textbox', { name: 'По-испански' }), {
      target: { value: ' el libro ' },
    });
    fireEvent.change(p.getByRole('textbox', { name: 'Перевод' }), { target: { value: 'книга' } });
    fireEvent.click(p.getByRole('button', { name: 'Добавить слово' }));
    await waitFor(() => {
      expect(api.createWord).toHaveBeenCalledWith({ es: 'el libro', ru: 'книга', topicId: null });
    });
    await waitFor(() => {
      expect(p.getByRole('textbox', { name: 'По-испански' })).toHaveValue('');
    });

    fireEvent.change(p.getByRole('textbox', { name: 'По-испански' }), {
      target: { value: 'la mesa' },
    });
    fireEvent.change(p.getByRole('textbox', { name: 'Перевод' }), { target: { value: 'стол' } });
    fireEvent.change(p.getByRole('textbox', { name: /Заметка/ }), { target: { value: 'f.' } });
    fireEvent.change(p.getByRole('combobox', { name: 'Куда' }), { target: { value: '2' } });
    fireEvent.click(p.getByRole('button', { name: 'Добавить слово' }));
    await waitFor(() => {
      expect(api.createWord).toHaveBeenLastCalledWith({
        es: 'la mesa',
        ru: 'стол',
        note: 'f.',
        topicId: 2,
      });
    });
  });

  it('keeps the form when the word already exists', async () => {
    renderWith(
      <Admin />,
      fakeApi({ createWord: vi.fn(() => Promise.reject(new Error('already in the bank'))) }),
    );
    const p = await panel('Добавить слово');
    fireEvent.change(p.getByRole('textbox', { name: 'По-испански' }), {
      target: { value: 'hola' },
    });
    fireEvent.change(p.getByRole('textbox', { name: 'Перевод' }), { target: { value: 'привет' } });
    fireEvent.click(p.getByRole('button', { name: 'Добавить слово' }));
    expect(await screen.findByRole('status')).toHaveTextContent('already in the bank');
    expect(p.getByRole('textbox', { name: 'По-испански' })).toHaveValue('hola');
  });
});

describe('Admin — words of a topic', () => {
  it('lists, edits, moves and deletes words', async () => {
    const { api } = renderWith(<Admin />);
    const p = await panel('Слова');
    expect(await p.findByText('hola')).toBeInTheDocument();
    expect(api.words).toHaveBeenCalledWith(1);

    fireEvent.click(p.getAllByRole('button', { name: 'Изменить' })[1]!);
    fireEvent.change(p.getByRole('textbox', { name: 'Перевод' }), { target: { value: 'учебник' } });
    fireEvent.change(p.getByRole('textbox', { name: 'Заметка' }), { target: { value: '' } });
    fireEvent.change(p.getByRole('combobox', { name: 'Тема' }), { target: { value: '' } });
    fireEvent.click(p.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => {
      expect(api.updateWord).toHaveBeenCalledWith(2, {
        es: 'el libro',
        ru: 'учебник',
        topicId: null,
      });
    });

    fireEvent.click(p.getAllByRole('button', { name: 'Изменить' })[0]!);
    fireEvent.change(p.getByRole('textbox', { name: 'Заметка' }), { target: { value: 'saludo' } });
    fireEvent.change(p.getByRole('combobox', { name: 'Тема' }), { target: { value: '2' } });
    fireEvent.click(p.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => {
      expect(api.updateWord).toHaveBeenLastCalledWith(1, {
        es: 'hola',
        ru: 'привет',
        note: 'saludo',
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

    fireEvent.change(p.getByRole('combobox', { name: 'Показать' }), { target: { value: 'none' } });
    await waitFor(() => {
      expect(api.words).toHaveBeenLastCalledWith('none');
    });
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
