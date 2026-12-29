import { randomInt } from 'crypto';
import { LocalString } from 'src/utils/local-string';
import { parseNumber, parseTolerance, Rational } from 'src/lesson/numeric-answer';
import { TOLERANCE_FAULT } from './answer-key';
import { evaluate, FUNCTIONS, parseExpression, Tree } from './expression';

export type Parameter = { name: string; min: number; max: number };
/** One drawn value per parameter, in the order of the parameters. */
export type Draw = { values: number[]; names: string[]; version?: number };

export type GeneratedProblem = {
  kind?: string;
  parameters?: Parameter[] | null;
  expected?: string;
  tolerance?: string;
  question?: LocalString;
  explanation?: LocalString;
};

export const MAX_PARAMETERS = 3;
export const MAX_RANGE = 20;
const LIMIT = 100_000;
const PLACEHOLDER = /\{\{\s*([^{}]*?)\s*\}\}/g;

export const isGenerated = (problem: GeneratedProblem) =>
  problem.kind === 'typed' && Array.isArray(problem.parameters) && problem.parameters.length > 0;

export const storedParameters = (parameters: Parameter[]): Parameter[] =>
  parameters.slice(0, MAX_PARAMETERS + 1).map((p) => ({ name: (p?.name ?? '').trim(), min: p?.min ?? 0, max: p?.max ?? 0 }));

const reserved = (name: string) =>
  name === 'e' || name.startsWith('pi') || FUNCTIONS.some((f) => name.startsWith(f));
const validName = (name: unknown) => typeof name === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,11}$/.test(name) && !reserved(name);
const validRange = ({ min, max }: Parameter) =>
  Number.isInteger(min) && Number.isInteger(max) && min <= max && Math.abs(min) <= LIMIT && Math.abs(max) <= LIMIT;

function abs(n: bigint) { return n < 0n ? -n : n; }
function reduce(n: bigint, d: bigint): Rational {
  if (d < 0n) [n, d] = [-n, -d];
  let [a, b] = [abs(n), d];
  while (b) [a, b] = [b, a % b];
  return a ? { n: n / a, d: d / a } : { n: 0n, d: 1n };
}

const TOO_LARGE = 4000;
const sized = (r: Rational) => (abs(r.n).toString(2).length + r.d.toString(2).length > TOO_LARGE ? null : r);

/** The exact value, or null when the tree leaves rational arithmetic. */
function exact(tree: Tree, values: Map<string, number>): Rational | null {
  switch (tree.type) {
    case 'number': {
      const [whole, fraction = ''] = tree.text.split('.');
      return reduce(BigInt((whole || '0') + fraction), 10n ** BigInt(fraction.length));
    }
    case 'variable': return { n: BigInt(values.get(tree.name) ?? 0), d: 1n };
    case 'constant': return null;
    case 'negate': {
      const r = exact(tree.operand, values);
      return r && { n: -r.n, d: r.d };
    }
    case 'call': {
      const r = tree.name === 'abs' ? exact(tree.operand, values) : null;
      return r && { n: abs(r.n), d: r.d };
    }
    case 'binary': {
      const a = exact(tree.left, values);
      const b = exact(tree.right, values);
      if (!a || !b) return null;
      switch (tree.operator) {
        case '+': return sized(reduce(a.n * b.d + b.n * a.d, a.d * b.d));
        case '-': return sized(reduce(a.n * b.d - b.n * a.d, a.d * b.d));
        case '*': return sized(reduce(a.n * b.n, a.d * b.d));
        case '/': return b.n === 0n ? null : sized(reduce(a.n * b.d, a.d * b.n));
        case '^': {
          if (b.d !== 1n || abs(b.n) > 64n || (a.n === 0n && b.n < 0n)) return null;
          const [n, d] = b.n < 0n ? [a.d, a.n] : [a.n, a.d];
          return sized(reduce(n ** abs(b.n), d ** abs(b.n)));
        }
      }
    }
  }
}

function writeExact({ n, d }: Rational): string {
  const sign = n < 0n ? '-' : '';
  if (d === 1n) return `${sign}${abs(n)}`;
  for (let digits = 1; digits <= 12; digits++) {
    const scale = 10n ** BigInt(digits);
    if (scale % d === 0n) {
      const text = ((abs(n) * scale) / d).toString().padStart(digits + 1, '0');
      return `${sign}${text.slice(0, -digits)}.${text.slice(-digits)}`;
    }
  }
  return `${sign}${abs(n)}/${d}`;
}

const writeDecimal = (value: number) => {
  const text = value.toFixed(10).replace(/\.?0+$/, '');
  return text === '-0' ? '0' : text;
};

/** Reads a formula, accepting parameters written bare or as placeholders. */
function readFormula(problem: GeneratedProblem) {
  const words = (problem.parameters ?? []).map((p) => p.name);
  const source = typeof problem.expected === 'string' && problem.expected.length <= 400
    ? problem.expected.replace(PLACEHOLDER, (_, name) => (words.includes(name) ? `(${name})` : '?'))
    : null;
  return parseExpression(source, { words });
}

function resultOf(tree: Tree, names: string[], values: number[], exactOnly: boolean): string | null {
  const point = new Map(names.map((name, i) => [name, values[i]]));
  const value = evaluate(tree, point);
  if (!Number.isFinite(value) || Math.abs(value) > 1e12) return null;
  const r = exact(tree, point);
  if (r) {
    const text = writeExact(r);
    if (parseNumber(text)) return text;
  }
  return exactOnly ? null : writeDecimal(value);
}

function placeholders(text: string | undefined) {
  return new Set([...(text ?? '').matchAll(PLACEHOLDER)].map((m) => m[1]));
}

function* combinations(parameters: Parameter[], chosen: number[] = []): Generator<number[]> {
  const next = parameters[chosen.length];
  if (!next) yield chosen;
  else for (let v = next.min; v <= next.max; v++) yield* combinations(parameters, [...chosen, v]);
}

function check(problem: GeneratedProblem): string[] {
  const parameters = problem.parameters ?? [];
  const faults: string[] = [];
  const names = parameters.map((p) => p?.name);
  if (parameters.length > MAX_PARAMETERS) faults.push('at most 3 parameters');
  if (!names.every(validName)) faults.push('parameter names of up to 12 Latin letters or digits that start with a letter and are not reserved words');
  else if (new Set(names).size !== names.length) faults.push('a different name for each parameter');
  if (!parameters.every((p) => p && validRange(p))) faults.push('whole-number ranges between -100000 and 100000 with the minimum not above the maximum');
  else if (parameters.some(({ min, max }) => max - min + 1 > MAX_RANGE)) faults.push('at most 20 values in each range');
  if (faults.length) return faults;

  let unknown = false;
  let uneven = false;
  for (const text of [problem.question, problem.explanation]) {
    const [en, ar] = [placeholders(text?.en), placeholders(text?.ar)];
    if ([...en, ...ar].some((name) => !names.includes(name))) unknown = true;
    if (en.size !== ar.size || [...en].some((name) => !ar.has(name))) uneven = true;
  }
  if (unknown) faults.push('only placeholders that name a parameter');
  if (uneven) faults.push('the same placeholders in English and Arabic');

  const tolerance = parseTolerance(problem.tolerance);
  const formula = readFormula(problem);
  if (!formula) faults.push('a valid formula over its parameters');
  else {
    for (const values of combinations(parameters)) {
      if (resultOf(formula.tree, names, values, false) === null) {
        faults.push('a formula that gives a finite result for every combination');
        break;
      }
      if (tolerance?.n === 0n && resultOf(formula.tree, names, values, true) === null) {
        faults.push('a tolerance above 0 because its formula gives results that need rounding');
        break;
      }
    }
  }
  if (!tolerance) faults.push(TOLERANCE_FAULT);
  return faults;
}

// The publish rules run on every public read of a course.
const checked = new Map<string, string[]>();

export function generatedFaults(problem: GeneratedProblem): string[] {
  const { parameters, expected, tolerance, question, explanation } = problem;
  const key = JSON.stringify([parameters, expected, tolerance, question?.en, question?.ar, explanation?.en, explanation?.ar]);
  let faults = checked.get(key);
  if (!faults) {
    faults = check(problem);
    if (checked.size >= 200) checked.clear();
    checked.set(key, faults);
  }
  return faults;
}

export function fits(problem: GeneratedProblem, draw: Draw | null | undefined): draw is Draw {
  const parameters = problem.parameters ?? [];
  return Array.isArray(draw?.values) && Array.isArray(draw?.names) && draw.values.length === parameters.length &&
    parameters.every((p, i) => draw.names[i] === p.name && Number.isInteger(draw.values[i]) && draw.values[i] >= p.min && draw.values[i] <= p.max);
}

/** A random set of values, different from the previous one when there is a choice. */
export function draw(problem: GeneratedProblem, previous?: Draw | null): Draw {
  const parameters = problem.parameters ?? [];
  const sizes = parameters.map((p) => p.max - p.min + 1);
  const total = sizes.reduce((a, b) => a * b, 1);
  let index = randomInt(total);
  if (total > 1 && fits(problem, previous)) {
    const before = parameters.reduce((sum, p, i) => sum * sizes[i] + previous.values[i] - p.min, 0);
    index = randomInt(total - 1);
    if (index >= before) index++;
  }
  const values = new Array<number>(parameters.length);
  for (let i = parameters.length - 1; i >= 0; i--) {
    values[i] = parameters[i].min + (index % sizes[i]);
    index = Math.floor(index / sizes[i]);
  }
  return { names: parameters.map((p) => p.name), values, version: (previous?.version ?? 0) + 1 };
}

export function expectedFor(problem: GeneratedProblem, { names, values }: Draw): string {
  return resultOf(readFormula(problem)!.tree, names, values, false)!;
}

/** Puts the drawn values into the text. Negative ones get parentheses. */
export function fill(text: LocalString | undefined, { names, values }: Draw): LocalString {
  const put = (source = '') => source.replace(PLACEHOLDER, (whole, name) => {
    const i = names.indexOf(name);
    return i < 0 ? whole : values[i] < 0 ? `(${values[i]})` : String(values[i]);
  });
  return { en: put(text?.en), ar: put(text?.ar) };
}
