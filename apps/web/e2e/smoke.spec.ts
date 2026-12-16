import { expect, test } from '@playwright/test';

const words = [
  { es: 'hola', ru: 'привет', type: 'phrase' },
  { es: 'adiós', ru: 'пока', type: 'phrase' },
  { es: 'la casa', ru: 'дом', type: 'noun' },
  { es: 'el libro', ru: 'книга', type: 'noun' },
  { es: 'la mesa', ru: 'стол', type: 'noun' },
];

test('add a topic, import words, learn them and see progress', async ({ page }) => {
  await page.goto('/');
  // R17: a fresh device signs in first (the local build has no Google client id, so the dev form).
  await page.getByLabel(/Email/).fill('e2e@example.test');
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.getByRole('link', { name: 'Открыть материалы' }).click();

  await page.getByPlaceholder(/Новая тема/).fill('Unidad 1. Saludos');
  await page.getByRole('button', { name: 'Добавить тему' }).click();
  await expect(page.getByText('Unidad 1. Saludos').first()).toBeVisible();

  await page.getByRole('textbox', { name: /JSON от ИИ/ }).fill(JSON.stringify({ words }));
  await page.getByRole('button', { name: 'Проверить' }).click();
  await expect(page.getByText('Будет добавлено:')).toBeVisible();
  await page.getByRole('button', { name: 'Сохранить 5' }).click();
  await expect(page.getByRole('status')).toHaveText('Добавлено: 5');

  await page.getByRole('link', { name: /Учить/ }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText('Новое слово')).toBeVisible();
    await page.getByRole('button', { name: 'Запомнил' }).click();
  }
  await expect(page.getByText('Как перевести?')).toBeVisible();
  const prompt = (await page.locator('.word').textContent()) ?? '';
  const answer = words.find((w) => w.es === prompt.trim())?.ru ?? '';
  await page.getByRole('button', { name: answer, exact: true }).click();
  // The runway lights the answer green. (Not the button's class: a right answer moves on after
  // 0.8 s, and the next card may offer the same word.)
  await expect(page.locator('.runway .mark.ok')).toHaveCount(1);

  await page.getByRole('link', { name: /Прогресс/ }).click();
  await expect(page.getByRole('heading', { name: 'Unidad 1. Saludos' })).toBeVisible();
  await expect(page.getByText('ответов сегодня')).toBeVisible();
});
