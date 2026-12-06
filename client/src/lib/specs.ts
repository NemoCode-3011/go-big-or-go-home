// How a spec value reads on screen: 1000 GB -> 1 TB, 27 in -> 27", 240 Hz -> 240 Hz.
export function formatSpecValue(value: string, unit: string | null) {
  if (!unit) return value;
  const n = Number(value);
  if (unit === 'GB' && n >= 1000) return `${n / 1000} TB`;
  if (unit === 'in') return `${value}"`;
  return `${value} ${unit}`;
}
