import { afterAll, beforeAll, expect, it } from 'vitest';
import { exercises } from '@db/schema';
import { contains, everyWord } from '@/lib/db/search';
import { createTestDb, type TestDbHandle } from '../workout-tracking/test-db';

let handle: TestDbHandle;
beforeAll(async () => {
  handle = createTestDb();
  await handle.db.insert(exercises).values(
    ['Pollo al limón con arroz', 'JALAPEÑO y maíz', '100% cacao', 'Pão de açúcar'].map((name) => ({ name, muscleGroup: 'chest', equipment: 'other' })) as never,
  );
});
afterAll(() => handle.close());

const find = async (typed: string) =>
  (await handle.db.select({ name: exercises.name }).from(exercises).where(everyWord(typed, (w) => contains(exercises.name, w)))).map((r) => r.name);

it.each([
  ['limon', ['Pollo al limón con arroz']],
  ['LIMÓN', ['Pollo al limón con arroz']],
  ['limo\u0301n', ['Pollo al limón con arroz']],
  ['  arroz   pollo ', ['Pollo al limón con arroz']],
  ['arroz ternera', []],
  ['jalapeno MAIZ', ['JALAPEÑO y maíz']],
  ['pao acucar', ['Pão de açúcar']],
  ['%', ['100% cacao']],
  ['_', []],
  ["'", []],
  ['pollo al limón con arroz y verduras salteadas al estilo de casa', []],
])('finds %j', async (typed, names) => {
  expect(await find(typed)).toEqual(names);
});
