// Short names for platform chips: "Xbox Series X|S" won't fit on a card.
const SHORT: Record<string, string> = {
  'Xbox Series X|S': 'Xbox',
  'Nintendo Switch': 'Switch',
  'Nintendo Switch 2': 'Switch 2',
};

export const shortPlatform = (label: string) => SHORT[label] ?? label;

// "Battlefield 6 (PS5)" -> "Battlefield 6". Game listings carry their platform in the name;
// once we show platforms as chips or a picker, the name doesn't need it.
export const gameTitle = (name: string) => name.replace(/\s*\([^)]*\)$/, '');