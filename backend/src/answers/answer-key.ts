import { parseNumber, parseTolerance, withinTolerance } from 'src/lesson/numeric-answer';
import { expressionFault, readAnswer, sameValue, variablesOf } from './expression';

/** Kinds of answer a student types. "typed" is the stored name of a single number. */
export const ENTRY_KINDS = ['typed', 'vector', 'matrix', 'expression'] as const;
export const KINDS = ['choice', ...ENTRY_KINDS] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];
export type Kind = (typeof KINDS)[number];

/** What a student types: one text, or one text per cell in reading order. */
export type Entry = string | string[];

/** The key of a typed answer, as the admin wrote it. */
export type AnswerKey = {
  kind?: Kind;
  expected?: string;
  tolerance?: string;
  rows?: number;
  columns?: number;
  entries?: string[];
  rejected?: string[];
};

/** What a student may know about a key before answering. */
export type AnswerShape = {
  kind: EntryKind;
  rows?: number;
  columns?: number;
  variables?: string[];
};

export const VECTOR_SIZE = { min: 2, max: 6 };
export const MATRIX_SIZE = { min: 1, max: 4 };
export const MAX_CELLS = 16;
export const MAX_REJECTED = 10;

export const kindOf = (key: { kind?: string | null }): Kind =>
  (ENTRY_KINDS as readonly string[]).includes(key.kind ?? '') ? (key.kind as EntryKind) : 'choice';
export const hasEntry = (key: { kind?: string | null }) => kindOf(key) !== 'choice';

const trim = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const within = (n: unknown, { min, max }: { min: number; max: number }) =>
  Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

export function validSize({ kind, rows, columns }: AnswerKey) {
  if (kind === 'vector') return rows === 1 && within(columns, VECTOR_SIZE);
  return within(rows, MATRIX_SIZE) && within(columns, MATRIX_SIZE) && rows! * columns! > 1;
}

/** The fields that belong to a key of this kind, or null for multiple choice. */
export function storedKey(key: AnswerKey): AnswerKey | null {
  const kind = kindOf(key);
  const tolerance = trim(key.tolerance) || '0';
  switch (kind) {
    case 'choice':
      return null;
    case 'typed':
      return { kind, expected: trim(key.expected), tolerance };
    case 'vector':
    case 'matrix':
      return {
        kind,
        rows: kind === 'vector' ? 1 : (key.rows ?? 0),
        columns: key.columns ?? 0,
        entries: listOf(key.entries).slice(0, MAX_CELLS + 1).map(trim),
        tolerance,
      };
    case 'expression':
      return {
        kind,
        expected: trim(key.expected),
        rejected: listOf(key.rejected).map(trim).filter(Boolean),
      };
  }
}

export const TOLERANCE_FAULT = 'a tolerance that is a valid number of 0 or more';
const EXPRESSION_FAULTS = {
  syntax: 'a valid expected expression of at most 200 characters',
  variables: 'an expected expression with at most 3 different variables',
  undefined: 'an expected expression that has a value at enough points between -8 and 8',
};

/** Everything a key still needs before it can grade answers. */
export function keyFaults(key: AnswerKey): string[] {
  const faults: string[] = [];
  const kind = kindOf(key);
  if (kind === 'expression') {
    const fault = expressionFault(key.expected);
    if (fault) return [EXPRESSION_FAULTS[fault]];
    const rejected = listOf(key.rejected);
    if (rejected.length > MAX_REJECTED) faults.push(`at most ${MAX_REJECTED} rejected expressions`);
    const right = readAnswer(key.expected, key.expected)!.form;
    const read = rejected.map((entry) => readAnswer(entry, key.expected));
    if (read.some((entry) => !entry)) faults.push('rejected expressions that are valid and use only the expected variables');
    if (read.some((entry) => entry?.form === right)) faults.push('rejected expressions that differ from the expected one');
    return faults;
  }
  if (kind === 'typed') {
    if (!parseNumber(key.expected)) faults.push('a valid expected value (a whole number, decimal or fraction)');
  } else if (!validSize(key)) {
    faults.push(kind === 'vector' ? 'a vector of 2 to 6 entries' : 'a matrix of at most 4 rows and 4 columns with at least 2 entries');
  } else {
    const entries = listOf(key.entries);
    if (entries.length !== key.rows! * key.columns! || entries.some((entry) => !parseNumber(entry))) {
      faults.push('a valid number in every entry');
    }
  }
  if (!parseTolerance(key.tolerance)) faults.push(TOLERANCE_FAULT);
  return faults;
}

export function shapeOf(key: AnswerKey): AnswerShape {
  const kind = kindOf(key) as EntryKind;
  if (kind === 'vector' || kind === 'matrix') return { kind, rows: key.rows, columns: key.columns };
  if (kind === 'expression') return { kind, variables: variablesOf(key.expected) };
  return { kind };
}

/** The expected answer as shown after grading. */
export const expectedOf = (key: AnswerKey): Entry =>
  key.kind === 'vector' || key.kind === 'matrix' ? [...(key.entries ?? [])] : (key.expected ?? '');

/** The entry when it can be graded, or null when it is malformed or incomplete. */
export function readEntry(key: AnswerKey, input: unknown): Entry | null {
  const kind = kindOf(key);
  if (kind === 'vector' || kind === 'matrix') {
    const size = (key.entries ?? []).length;
    if (!Array.isArray(input) || size === 0 || input.length !== size) return null;
    return input.every((cell) => parseNumber(cell)) ? input.map(trim) : null;
  }
  const readable = kind === 'expression' ? readAnswer(input, key.expected) : kind === 'typed' && parseNumber(input);
  return readable ? trim(input) : null;
}

export function isRight(key: AnswerKey, input: unknown): boolean {
  const entry = readEntry(key, input);
  if (entry === null) return false;
  if (key.kind === 'expression') return sameValue(entry, key.expected, key.rejected ?? []);
  const tolerance = parseTolerance(key.tolerance);
  const close = (given: string, expected: string | undefined) => {
    const wanted = parseNumber(expected);
    return wanted !== null && tolerance !== null && withinTolerance(parseNumber(given)!, wanted, tolerance);
  };
  return Array.isArray(entry) ? entry.every((cell, i) => close(cell, key.entries![i])) : close(entry, key.expected);
}
