import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Never call the real Gemini from tests: each test says what "Gemini" answers
vi.mock('../../src/services/gemini.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/services/gemini.service')>()),
  askGemini: vi.fn(),
}));

import { pool } from '../../src/database/db';
import { redis } from '../../src/database/redis';
import { env } from '../../src/config/env';
import { GeminiError, askGemini } from '../../src/services/gemini.service';
import { suggestSetup } from '../../src/services/builderSuggest.service';
import { resetDatabase, seedBuilderStore } from './fixtures';

const gemini = vi.mocked(askGemini);
const todaysKey = () => `gbgh:ai:suggest:${new Date().toISOString().slice(0, 10)}`;
const ask = () => suggestSetup({ base: 'console', complete: false, request: 'PS5 for two players' });

let ids: Record<string, number> = {};

beforeEach(async () => {
  await resetDatabase();
  await redis.del(todaysKey());
  gemini.mockReset();
  ids = await seedBuilderStore();
});

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('AI setup suggestions', () => {
  it('keeps real picks in the right slots and drops anything made up', async () => {
    gemini.mockResolvedValue({
      title: 'The Couch Co-op',
      summary: 'A PS5 with two pads.',
      budgetNaira: 1_200_000,
      picks: [
        { slot: 'console', variantId: ids.ps5, quantity: 1, reason: 'The console you asked for.' },
        { slot: 'controller', variantId: ids.dualsense, quantity: 2, reason: 'One each.' },
        { slot: 'controller', variantId: 999_999, quantity: 1, reason: 'Not a real product.' },
        { slot: 'game', variantId: ids.dualsense, quantity: 1, reason: 'A pad is not a game.' },
        { slot: 'spaceship', variantId: ids.ps5, quantity: 1, reason: 'Not a slot.' },
      ],
    });

    const result = await ask();
    expect(result.title).toBe('The Couch Co-op');
    expect(result.summary).toBe('A PS5 with two pads.');
    expect(result.budgetKobo).toBe(1_200_000_00);
    expect(result.picks).toEqual([
      { slot: 'console', variantId: ids.ps5, quantity: 1, reason: 'The console you asked for.' },
      { slot: 'controller', variantId: ids.dualsense, quantity: 2, reason: 'One each.' },
    ]);
  });

  it('only offers Gemini parts that are actually for sale in each slot', async () => {
    gemini.mockResolvedValue({ title: 'Test', summary: '', budgetNaira: 0, picks: [] });
    await ask();

    const prompt = gemini.mock.calls[0][1];
    expect(prompt).toContain('"name":"ps5"');
    expect(prompt).not.toContain('rog-ally'); // a PC handheld isn't a console
  });

  it('says suggestions are unavailable when Gemini fails or answers nonsense', async () => {
    gemini.mockRejectedValue(new GeminiError('Gemini returned 429'));
    await expect(ask()).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });

    gemini.mockResolvedValue({ picks: 'not a list' });
    await expect(ask()).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
  });

  it('stops once the store has used up the day’s suggestions, without calling Gemini', async () => {
    await redis.set(todaysKey(), env.gemini.dailyLimit);
    await expect(ask()).rejects.toMatchObject({ code: 'AI_BUSY' });
    expect(gemini).not.toHaveBeenCalled();
  });
});
