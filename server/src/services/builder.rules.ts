// The setup builder's compatibility rules. Pure functions: parts in, problems out.
// No database here, so every rule is easy to test on its own.

export type Base = 'console' | 'pc';
export type SlotKey =
  | 'console' | 'controller' | 'game' | 'headset' | 'storage' | 'charger'
  | 'cpu' | 'motherboard' | 'memory' | 'gpu' | 'ssd' | 'psu' | 'case'
  | 'monitor' | 'keyboard' | 'chair';

export type Attrs = Record<string, string | number | string[] | undefined>;

export type Part = {
  slot: SlotKey;
  variantId: number;
  name: string;
  availability: 'in_stock' | 'low_stock' | 'out_of_stock';
  attrs: Attrs;
};

export type Issue = { severity: 'error' | 'warning'; slots: SlotKey[]; message: string };

type SlotDef = { label: string; subcategories: string[]; max: number };

// Which products can go in each slot, by subcategory, and how many of them
export const SLOT_DEFS: Record<SlotKey, SlotDef> = {
  console: { label: 'Console', subcategories: ['home-consoles', 'handhelds'], max: 1 },
  controller: { label: 'Controllers', subcategories: ['console-controllers'], max: 4 },
  game: { label: 'Games', subcategories: ['playstation-games', 'xbox-games', 'nintendo-games'], max: 10 },
  headset: { label: 'Headset', subcategories: ['headsets'], max: 1 },
  storage: { label: 'Extra storage', subcategories: ['storage'], max: 1 },
  charger: { label: 'Charging', subcategories: ['cables-and-chargers'], max: 1 },
  cpu: { label: 'Processor', subcategories: ['processors'], max: 1 },
  motherboard: { label: 'Motherboard', subcategories: ['motherboards'], max: 1 },
  memory: { label: 'Memory', subcategories: ['memory'], max: 1 },
  gpu: { label: 'Graphics card', subcategories: ['graphics-cards'], max: 1 },
  ssd: { label: 'Storage', subcategories: ['storage'], max: 1 },
  psu: { label: 'Power supply', subcategories: ['power-supplies'], max: 1 },
  case: { label: 'Case', subcategories: ['cases'], max: 1 },
  monitor: { label: 'Monitor', subcategories: ['monitors'], max: 1 },
  keyboard: { label: 'Keyboard', subcategories: ['keyboards'], max: 1 },
  chair: { label: 'Chair', subcategories: ['chairs'], max: 1 },
};

// The slots for each kind of setup, in the order the builder shows them.
// "Complete" adds the desk around the console or PC.
export function slotsFor(base: Base, complete: boolean) {
  const core: { key: SlotKey; required: boolean }[] =
    base === 'console'
      ? [
          { key: 'console', required: true },
          { key: 'controller', required: false },
          { key: 'game', required: false },
          { key: 'headset', required: false },
          { key: 'storage', required: false },
          { key: 'charger', required: false },
        ]
      : (['cpu', 'motherboard', 'memory', 'gpu', 'ssd', 'psu', 'case'] as const).map((key) => ({ key, required: true }));

  if (!complete) return core;
  const extras: { key: SlotKey; required: boolean }[] = [
    ...(base === 'pc' ? [{ key: 'headset' as const, required: false }] : []),
    { key: 'monitor', required: true }, // a complete setup needs something to look at
    ...(base === 'pc' ? [{ key: 'keyboard' as const, required: false }] : []),
    { key: 'chair', required: false },
  ];
  return [...core, ...extras];
}

// ---------- small helpers ----------

const num = (v: Attrs[string]) => (v === undefined || v === '' || Array.isArray(v) ? null : Number(v));
const list = (v: Attrs[string]) => (Array.isArray(v) ? v : v ? [String(v)] : []);

// Games say "Xbox Series X|S" where accessories say "Xbox": treat them as one platform
export const normPlatform = (p: string) => (p.startsWith('Xbox') ? 'Xbox' : p);

// "3840 x 2160" → 8294400 pixels, so resolutions can be compared
const pixels = (res: Attrs[string]) => {
  const m = typeof res === 'string' ? res.match(/(\d+)\s*x\s*(\d+)/i) : null;
  return m ? Number(m[1]) * Number(m[2]) : null;
};
const shortRes = (res: string) => (res.includes('2160') ? '4K' : res.includes('1440') ? '1440p' : res.includes('1080') ? '1080p' : res);

// Everything outside the CPU and graphics card (board, memory, drives, fans), in watts
export const REST_OF_SYSTEM_W = 100;
// A power supply should have at least this much spare over the estimate
export const PSU_HEADROOM = 1.25;

// ---------- the rules ----------

export function checkSetup(base: Base, parts: Part[]): Issue[] {
  const issues: Issue[] = [];
  const one = (slot: SlotKey) => parts.find((p) => p.slot === slot);
  const all = (slot: SlotKey) => parts.filter((p) => p.slot === slot);
  const error = (slots: SlotKey[], message: string) => issues.push({ severity: 'error', slots, message });
  const warning = (slots: SlotKey[], message: string) => issues.push({ severity: 'warning', slots, message });

  for (const p of parts) {
    if (p.availability === 'out_of_stock') error([p.slot], `${p.name} is out of stock.`);
  }

  if (base === 'console') {
    const consolePart = one('console');
    if (consolePart) {
      const platform = normPlatform(String(consolePart.attrs.platform ?? ''));
      const label = consolePart.name;

      // Accessories list the platforms they work with
      for (const slot of ['controller', 'headset', 'storage', 'charger'] as const) {
        for (const p of all(slot)) {
          if (!list(p.attrs.compatible_platforms).map(normPlatform).includes(platform)) {
            error([slot, 'console'], `${p.name} doesn't work with the ${label}.`);
          }
        }
      }
      // A game is made for one platform
      for (const g of all('game')) {
        const gamePlatform = String(g.attrs.platform ?? '');
        if (normPlatform(gamePlatform) !== platform) {
          error(['game', 'console'], `${g.name} is the ${gamePlatform} version, so it won't play on the ${label}.`);
        }
      }
      // A screen needs a console that can output to one
      const monitor = one('monitor');
      if (monitor) {
        const outRes = consolePart.attrs.output_resolution;
        if (!outRes) {
          error(['monitor', 'console'], `The ${label} can't connect to a TV or monitor.`);
        } else {
          const outHz = num(consolePart.attrs.output_refresh_hz);
          const monHz = num(monitor.attrs.refresh_rate_hz);
          if (outHz && monHz && monHz > outHz) {
            warning(['monitor'], `The ${label} outputs up to ${outHz} Hz, so this ${monHz} Hz monitor won't reach its full speed.`);
          }
          const outPx = pixels(outRes);
          const monPx = pixels(monitor.attrs.resolution);
          if (outPx && monPx && monPx > outPx) {
            warning(['monitor'], `The ${label} outputs up to ${shortRes(String(outRes))}, so the picture will be scaled up on this monitor.`);
          }
        }
      }
    }
  }

  if (base === 'pc') {
    const cpu = one('cpu');
    const board = one('motherboard');
    const memory = one('memory');
    const gpu = one('gpu');
    const psu = one('psu');
    const pcCase = one('case');

    if (cpu && board && cpu.attrs.socket && board.attrs.socket && cpu.attrs.socket !== board.attrs.socket) {
      error(['cpu', 'motherboard'], `${cpu.name} needs an ${cpu.attrs.socket} motherboard, but ${board.name} is ${board.attrs.socket}.`);
    }
    if (board && memory && board.attrs.memory_type && memory.attrs.memory_type && board.attrs.memory_type !== memory.attrs.memory_type) {
      error(['memory', 'motherboard'], `${board.name} takes ${board.attrs.memory_type} memory, but ${memory.name} is ${memory.attrs.memory_type}.`);
    }

    const gpuLength = gpu ? num(gpu.attrs.gpu_length_mm) : null;
    const caseLimit = pcCase ? num(pcCase.attrs.max_gpu_length_mm) : null;
    if (gpu && pcCase && gpuLength && caseLimit && gpuLength > caseLimit) {
      error(['gpu', 'case'], `${gpu.name} is ${gpuLength} mm long, but ${pcCase.name} fits cards up to ${caseLimit} mm.`);
    }

    // Power: the most the CPU and graphics card can draw, plus the rest of the system
    const watts = psu ? num(psu.attrs.psu_wattage_w) : null;
    if (psu && watts && (cpu || gpu)) {
      const need = (num(cpu?.attrs.tdp_w) ?? 0) + (num(gpu?.attrs.tdp_w) ?? 0) + REST_OF_SYSTEM_W;
      const recommended = Math.ceil((need * PSU_HEADROOM) / 50) * 50; // rounded up to a size PSUs come in
      if (watts < need) {
        error(['psu'], `This build can draw about ${need} W, more than the ${watts} W power supply can give. Choose at least ${recommended} W.`);
      } else if (watts < need * PSU_HEADROOM) {
        warning(['psu'], `This build can draw about ${need} W. ${watts} W will work, but ${recommended} W leaves comfortable room.`);
      }
    }

    // Peripherals have to work with a PC
    for (const slot of ['headset', 'keyboard'] as const) {
      for (const p of all(slot)) {
        if (!list(p.attrs.compatible_platforms).includes('PC')) error([slot], `${p.name} doesn't work with a PC.`);
      }
    }
  }

  return issues;
}

// Why a candidate can't go into the current setup, if it can't. It's tried in place of
// whatever is in its slot (or beside it, for slots that take several), and the first
// error that involves it is the answer.
export function candidateProblem(base: Base, parts: Part[], candidate: Part): string | null {
  const max = SLOT_DEFS[candidate.slot].max;
  const others = max === 1 ? parts.filter((p) => p.slot !== candidate.slot) : parts;
  const trial = [...others.filter((p) => p.variantId !== candidate.variantId), candidate];
  const hit = checkSetup(base, trial).find(
    (i) => i.severity === 'error' && i.slots.includes(candidate.slot) && i.message.includes(candidate.name),
  );
  return hit?.message ?? null;
}
