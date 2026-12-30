/** An exact number, so that 1/3 equals 2/6 and never 0.333. */
export type Rational = { n: bigint; d: bigint };

const MAX_LENGTH = 64;
const NUMBER = '([+-]?)(?:([0-9]+)(?:\\.([0-9]*))?|\\.([0-9]+))';
const INPUT = new RegExp(`^${NUMBER}(?: */ *${NUMBER})?$`);

// Marks and zero-width characters that travel with pasted bidirectional text.
const INVISIBLE = /[\u061C\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g;

export function normalizeText(input: string): string {
  return input
    .replace(INVISIBLE, '')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.')
    .replace(/−/g, '-')
    .replace(/\u00A0/g, ' ')
    .trim();
}

function decimal([sign, whole, fraction, leading]: (string | undefined)[]): Rational {
  const digits = fraction ?? leading ?? '';
  const n = BigInt((whole ?? '0') + digits);
  return { n: sign === '-' ? -n : n, d: 10n ** BigInt(digits.length) };
}

/** Reads an integer, a decimal or one fraction of two of them. */
export function parseNumber(input: unknown): Rational | null {
  if (typeof input !== 'string' || input.length > MAX_LENGTH) return null;
  const match = INPUT.exec(normalizeText(input));
  if (!match) return null;
  const top = decimal(match.slice(1, 5));
  if (match[5] === undefined) return top;
  const bottom = decimal(match.slice(5, 9));
  if (bottom.n === 0n) return null;
  const sign = bottom.n < 0n ? -1n : 1n;
  return { n: sign * top.n * bottom.d, d: sign * top.d * bottom.n };
}

/** An empty tolerance means none. Negative or unreadable ones are invalid. */
export function parseTolerance(input: unknown): Rational | null {
  if (input == null || (typeof input === 'string' && normalizeText(input) === '')) return { n: 0n, d: 1n };
  const value = parseNumber(input);
  return value && value.n >= 0n ? value : null;
}

/** Whether |given - expected| <= tolerance, compared without rounding. */
export function withinTolerance(given: Rational, expected: Rational, tolerance: Rational): boolean {
  const gap = given.n * expected.d - expected.n * given.d;
  return (gap < 0n ? -gap : gap) * tolerance.d <= tolerance.n * given.d * expected.d;
}
