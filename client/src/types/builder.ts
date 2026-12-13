import type { Availability } from '@/types/catalogue';

export type Base = 'console' | 'pc';

export type BuildPick = { slot: string; variantId: number; quantity: number };

export type BuildCandidate = {
  variantId: number;
  productId: number;
  slug: string;
  name: string;
  subcategory: string;
  priceKobo: number;
  availability: Availability;
  imageUrl: string | null;
  problem: string | null; // why it won't fit what's already picked
};

export type BuildSlot = {
  key: string;
  label: string;
  required: boolean;
  max: number;
  candidates: BuildCandidate[];
};

export type BuildIssue = { severity: 'error' | 'warning'; slots: string[]; message: string };

export type BuildCheck = {
  base: Base;
  complete: boolean;
  slots: BuildSlot[];
  picks: (BuildPick & { name: string; slug: string; imageUrl: string | null; priceKobo: number })[];
  issues: BuildIssue[];
  missing: string[];
  totalKobo: number;
  canAdd: boolean;
};

export type BuildSuggestion = {
  title: string;
  summary: string;
  budgetKobo: number | null; // the budget Gemini read from the request, if any
  picks: (BuildPick & { reason: string })[];
};

// What the AI said about each part it picked, by variant id. order = when it appears on screen.
export type AiNotes = Record<number, { reason: string; order: number }>;
