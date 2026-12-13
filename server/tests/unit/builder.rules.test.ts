import { describe, expect, it } from 'vitest';
import { candidateProblem, checkSetup, type Part, type SlotKey } from '../../src/services/builder.rules';

let nextId = 1;
const part = (slot: SlotKey, name: string, attrs: Part['attrs'], availability: Part['availability'] = 'in_stock'): Part => ({
  slot, name, attrs, availability, variantId: nextId++,
});
const errors = (issues: ReturnType<typeof checkSetup>) => issues.filter((i) => i.severity === 'error').map((i) => i.message);
const warnings = (issues: ReturnType<typeof checkSetup>) => issues.filter((i) => i.severity === 'warning').map((i) => i.message);

// Real specs from the catalogue
const ps5 = part('console', 'PlayStation 5', { platform: 'PS5', output_resolution: '3840 x 2160', output_refresh_hz: '120' });
const switchLite = part('console', 'Nintendo Switch Lite', { platform: 'Nintendo Switch' });
const switchOled = part('console', 'Nintendo Switch OLED', { platform: 'Nintendo Switch', output_resolution: '1920 x 1080', output_refresh_hz: '60' });
const dualSense = part('controller', 'DualSense', { compatible_platforms: ['PS5', 'PC'] });
const switchPro = part('controller', 'Switch Pro Controller', { compatible_platforms: ['Nintendo Switch'] });
const ps5Game = part('game', 'Astro Bot (PS5)', { platform: 'PS5' });
const xboxGame = part('game', 'Forza Horizon 6 (Xbox Series X|S)', { platform: 'Xbox Series X|S' });
const switch2Game = part('game', 'Mario Kart World (Nintendo Switch 2)', { platform: 'Nintendo Switch 2' });
const g7 = part('monitor', 'Odyssey G7', { resolution: '2560 x 1440', refresh_rate_hz: '240' });
const fourK = part('monitor', 'Predator X27', { resolution: '3840 x 2160', refresh_rate_hz: '144' });

const ryzen = part('cpu', 'Ryzen 7 7800X3D', { socket: 'AM5', tdp_w: '162' });
const intel = part('cpu', 'Core i5-14600K', { socket: 'LGA1700', tdp_w: '181' });
const b650 = part('motherboard', 'B650-A', { socket: 'AM5', memory_type: 'DDR5' });
const ddr4 = part('memory', 'Some DDR4 kit', { memory_type: 'DDR4' });
const ddr5 = part('memory', 'FURY Beast DDR5', { memory_type: 'DDR5' });
const rtx5080 = part('gpu', 'RTX 5080', { gpu_length_mm: '348', tdp_w: '360' });
const psu850 = part('psu', '850W Gold', { psu_wattage_w: '850' });
const psu650 = part('psu', '650W Bronze', { psu_wattage_w: '650' });
const psu550 = part('psu', '550W', { psu_wattage_w: '550' });
const roomyCase = part('case', 'H5 Flow', { max_gpu_length_mm: '365' });
const tinyCase = part('case', 'Tiny case', { max_gpu_length_mm: '330' });

describe('console setups', () => {
  it('accepts parts that all work with the console', () => {
    expect(checkSetup('console', [ps5, dualSense, ps5Game])).toEqual([]);
  });

  it('refuses a controller made for another console', () => {
    expect(errors(checkSetup('console', [ps5, switchPro]))).toEqual(["Switch Pro Controller doesn't work with the PlayStation 5."]);
  });

  it("refuses a game for another platform, treating 'Xbox Series X|S' and 'Xbox' as one", () => {
    expect(errors(checkSetup('console', [ps5, xboxGame]))).toHaveLength(1);
    expect(errors(checkSetup('console', [switchOled, switch2Game]))).toHaveLength(1); // Switch 2 games need a Switch 2
  });

  it("refuses a monitor for a console that can't connect to one", () => {
    expect(errors(checkSetup('console', [switchLite, g7]))).toEqual(["The Nintendo Switch Lite can't connect to a TV or monitor."]);
  });

  it("warns, without blocking, when a monitor is better than the console's output", () => {
    const issues = checkSetup('console', [switchOled, fourK]);
    expect(errors(issues)).toEqual([]);
    expect(warnings(issues)).toHaveLength(2); // 144 Hz on a 60 Hz console, and 4K on a 1080p one
  });

  it('blocks anything out of stock', () => {
    const soldOut = part('controller', 'Sold-out pad', { compatible_platforms: ['PS5'] }, 'out_of_stock');
    expect(errors(checkSetup('console', [ps5, soldOut]))).toEqual(['Sold-out pad is out of stock.']);
  });
});

describe('PC setups', () => {
  it('accepts a build where everything fits', () => {
    expect(checkSetup('pc', [ryzen, b650, ddr5, rtx5080, psu850, roomyCase])).toEqual([]);
  });

  it('refuses a processor for a different socket', () => {
    expect(errors(checkSetup('pc', [intel, b650]))).toEqual(['Core i5-14600K needs an LGA1700 motherboard, but B650-A is AM5.']);
  });

  it("refuses memory the motherboard doesn't take", () => {
    expect(errors(checkSetup('pc', [b650, ddr4]))).toHaveLength(1);
  });

  it("refuses a graphics card too long for the case", () => {
    expect(errors(checkSetup('pc', [rtx5080, tinyCase]))).toEqual(['RTX 5080 is 348 mm long, but Tiny case fits cards up to 330 mm.']);
  });

  it('sizes the power supply for the most the CPU and graphics card can draw', () => {
    // 162 + 360 + 100 for the rest = 622 W
    expect(errors(checkSetup('pc', [ryzen, rtx5080, psu550]))[0]).toContain('about 622 W');
    expect(warnings(checkSetup('pc', [ryzen, rtx5080, psu650]))[0]).toContain('650 W will work'); // under 25% spare
    expect(checkSetup('pc', [ryzen, rtx5080, psu850])).toEqual([]);
  });
});

describe('what the picker marks as not fitting', () => {
  it('explains why a candidate would clash with what is already picked', () => {
    expect(candidateProblem('pc', [b650], intel)).toContain('LGA1700');
    expect(candidateProblem('pc', [b650], ryzen)).toBeNull();
  });

  it('judges a single-slot candidate as a swap, not as an extra part', () => {
    // An Intel chip is already picked; the Ryzen would replace it, so it fits the board
    expect(candidateProblem('pc', [intel, b650], ryzen)).toBeNull();
  });
});
