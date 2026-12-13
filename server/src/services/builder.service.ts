import { findCandidates, type Candidate } from '../models/builder.model';
import { SLOT_DEFS, candidateProblem, checkSetup, slotsFor, type Part, type SlotKey } from './builder.rules';
import type { BuildCheckInput } from '../validators/builder.validator';

const toPart = (slot: SlotKey, c: Candidate): Part => ({
  slot,
  variantId: c.variantId,
  name: c.name,
  availability: c.availability,
  attrs: c.attrs,
});

// Who can go in a slot. PC handhelds (ROG Ally) aren't consoles for this purpose.
export const candidatesFor = (key: SlotKey, candidates: Candidate[]) =>
  candidates.filter(
    (c) => SLOT_DEFS[key].subcategories.includes(c.subcategory) && !(key === 'console' && c.attrs.platform === 'PC'),
  );

// The whole builder screen in one answer: what can go in each slot (and why not, when it
// can't), what's picked, the problems, what's still missing, the total, and whether the
// setup can go in the bag. Everything is worked out here, so the browser can't be talked
// into accepting a setup that doesn't fit.
export async function checkBuild({ base, complete, picks }: BuildCheckInput) {
  const slots = slotsFor(base, complete);
  const subcategories = [...new Set(slots.flatMap((s) => SLOT_DEFS[s.key].subcategories))];
  const candidates = await findCandidates(subcategories);

  const forSlot = (key: SlotKey) => candidatesFor(key, candidates);

  // Keep only real picks for slots this setup has, at most the slot's limit
  const chosen: { slot: SlotKey; quantity: number; candidate: Candidate }[] = [];
  for (const pick of picks) {
    const slot = slots.find((s) => s.key === pick.slot);
    const candidate = slot && forSlot(slot.key).find((c) => c.variantId === pick.variantId);
    if (!slot || !candidate) continue;
    const inSlot = chosen.filter((c) => c.slot === slot.key);
    if (inSlot.some((c) => c.candidate.variantId === candidate.variantId)) continue;
    if (inSlot.length >= SLOT_DEFS[slot.key].max) continue;
    const quantity = SLOT_DEFS[slot.key].max === 1 ? 1 : Math.min(pick.quantity, SLOT_DEFS[slot.key].max);
    chosen.push({ slot: slot.key, quantity, candidate });
  }

  const parts = chosen.map((c) => toPart(c.slot, c.candidate));
  const issues = checkSetup(base, parts);
  const missing = slots.filter((s) => s.required && !chosen.some((c) => c.slot === s.key)).map((s) => SLOT_DEFS[s.key].label);
  const totalKobo = chosen.reduce((sum, c) => sum + c.candidate.priceKobo * c.quantity, 0);

  return {
    base,
    complete,
    slots: slots.map((s) => ({
      key: s.key,
      label: SLOT_DEFS[s.key].label,
      required: s.required,
      max: SLOT_DEFS[s.key].max,
      candidates: forSlot(s.key).map(({ attrs, ...c }) => ({
        ...c,
        problem: candidateProblem(base, parts, toPart(s.key, { ...c, attrs })),
      })),
    })),
    picks: chosen.map((c) => ({
      slot: c.slot,
      variantId: c.candidate.variantId,
      quantity: c.quantity,
      name: c.candidate.name,
      slug: c.candidate.slug,
      imageUrl: c.candidate.imageUrl,
      priceKobo: c.candidate.priceKobo,
    })),
    issues,
    missing,
    totalKobo,
    canAdd: chosen.length > 0 && missing.length === 0 && !issues.some((i) => i.severity === 'error'),
  };
}
