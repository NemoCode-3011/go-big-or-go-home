import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../../src/database/db';
import { redis } from '../../src/database/redis';
import { checkBuild } from '../../src/services/builder.service';
import { resetDatabase, seedBuilderStore } from './fixtures';

let ids: Record<string, number> = {};

beforeEach(async () => {
  await resetDatabase();
  ids = await seedBuilderStore();
});

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('checking a console setup', () => {
  it("doesn't offer PC handhelds as consoles", async () => {
    const result = await checkBuild({ base: 'console', complete: false, picks: [] });
    const consoles = result.slots.find((s) => s.key === 'console')!.candidates.map((c) => c.name);
    expect(consoles).toEqual(['ps5']);
  });

  it('marks parts that clash with the chosen console, and says why', async () => {
    const result = await checkBuild({ base: 'console', complete: false, picks: [{ slot: 'console', variantId: ids.ps5, quantity: 1 }] });
    const controllers = result.slots.find((s) => s.key === 'controller')!.candidates;
    expect(controllers.find((c) => c.name === 'dualsense')!.problem).toBeNull();
    expect(controllers.find((c) => c.name === 'switch-pro')!.problem).toContain("doesn't work with the ps5");
  });

  it('can be added to the bag once it fits, with the total worked out on the server', async () => {
    const result = await checkBuild({
      base: 'console',
      complete: false,
      picks: [
        { slot: 'console', variantId: ids.ps5, quantity: 1 },
        { slot: 'controller', variantId: ids.dualsense, quantity: 2 },
      ],
    });
    expect(result.issues).toEqual([]);
    expect(result.canAdd).toBe(true);
    expect(result.totalKobo).toBe(3 * 5000000);
  });

  it("can't be added while something clashes", async () => {
    const result = await checkBuild({
      base: 'console',
      complete: false,
      picks: [
        { slot: 'console', variantId: ids.ps5, quantity: 1 },
        { slot: 'controller', variantId: ids['switch-pro'], quantity: 1 },
      ],
    });
    expect(result.canAdd).toBe(false);
  });

  it('ignores picks that are not real or not for that slot', async () => {
    const result = await checkBuild({
      base: 'console',
      complete: false,
      picks: [
        { slot: 'console', variantId: 999_999, quantity: 1 },
        { slot: 'console', variantId: ids.dualsense, quantity: 1 }, // a controller is not a console
      ],
    });
    expect(result.picks).toEqual([]);
    expect(result.missing).toEqual(['Console']);
  });
});
