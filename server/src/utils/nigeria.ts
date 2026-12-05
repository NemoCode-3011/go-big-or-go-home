export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River',
  'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Federal Capital Territory', 'Gombe', 'Imo', 'Jigawa',
  'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo',
  'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
] as const; // "as const" makes this a fixed list Zod can use as allowed values

// "0803 123 4567", "+2348031234567", "2348031234567" → "+2348031234567". Invalid → null.
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, '').replace(/^\+/, '');
  let local: string;
  if (digits.startsWith('234') && digits.length === 13) local = digits.slice(3);
  else if (digits.startsWith('0') && digits.length === 11) local = digits.slice(1);
  else return null;
  return /^[789][01]\d{8}$/.test(local) ? `+234${local}` : null;
}