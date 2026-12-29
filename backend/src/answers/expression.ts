import { normalizeText } from 'src/lesson/numeric-answer';

/**
 * A parser with a fixed grammar for arithmetic expressions. It builds a tree and walks it;
 * the text a person types is never run as code.
 */

export const MAX_LENGTH = 200;
export const MAX_DEPTH = 24;
export const MAX_VARIABLES = 3;
export const FUNCTIONS = ['sin', 'cos', 'tan', 'sqrt', 'abs', 'ln', 'exp'] as const;
type FunctionName = (typeof FUNCTIONS)[number];

export type Operator = '+' | '-' | '*' | '/' | '^';
export type Tree =
  | { type: 'number'; text: string }
  | { type: 'constant'; name: 'pi' | 'e' }
  | { type: 'variable'; name: string }
  | { type: 'negate'; operand: Tree }
  | { type: 'binary'; operator: Operator; left: Tree; right: Tree }
  | { type: 'call'; name: FunctionName; operand: Tree };

export type Expression = { tree: Tree; variables: string[]; form: string };

type Token =
  | { type: 'number'; text: string }
  | { type: 'name'; text: string }
  | { type: 'call'; text: FunctionName }
  | { type: 'constant'; text: 'pi' | 'e' }
  | { type: 'symbol'; text: string };

/** Which names an expression may use. */
export type Names =
  /** Any single letters except "e"; the expression itself says which ones it uses. */
  | { letters: 'any' }
  | { letters: string[] }
  /** Whole names, longest first, as used by generated formulas. */
  | { words: string[] };

const NUMBER = /^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)/;
const WORD = /^[A-Za-z]+/;
const IDENTIFIER = /^[A-Za-z][A-Za-z0-9_]*/;

function clean(input: string) {
  return normalizeText(input).replace(/×|·/g, '*').replace(/÷/g, '/');
}

const isFunction = (text: string): text is FunctionName => (FUNCTIONS as readonly string[]).includes(text);

function split(word: string, names: Names): Token[] | null {
  const tokens: Token[] = [];
  const words = 'words' in names ? [...names.words].sort((a, b) => b.length - a.length) : null;
  let rest = word;
  while (rest) {
    const call = FUNCTIONS.find((name) => rest.startsWith(name));
    const known = words?.find((name) => rest.startsWith(name));
    let token: Token;
    if (known !== undefined && !(call && call.length >= known.length)) token = { type: 'name', text: known };
    else if (call) token = { type: 'call', text: call };
    else if (rest.startsWith('pi')) token = { type: 'constant', text: 'pi' };
    else if (rest[0] === 'e') token = { type: 'constant', text: 'e' };
    else if ('letters' in names && (names.letters === 'any' || names.letters.includes(rest[0]))) {
      token = { type: 'name', text: rest[0] };
    } else return null;
    tokens.push(token);
    rest = rest.slice(token.text.length);
  }
  return tokens;
}

function tokenize(input: string, names: Names): Token[] | null {
  const tokens: Token[] = [];
  let rest = clean(input);
  while (rest) {
    rest = rest.replace(/^\s+/, '');
    if (!rest) break;
    let match = NUMBER.exec(rest);
    if (match) {
      tokens.push({ type: 'number', text: match[0] });
      rest = rest.slice(match[0].length);
    } else if ((match = ('words' in names ? IDENTIFIER : WORD).exec(rest))) {
      const parts = split(match[0], names);
      if (!parts) return null;
      tokens.push(...parts);
      rest = rest.slice(match[0].length);
    } else if ('+-*/^()'.includes(rest[0])) {
      tokens.push({ type: 'symbol', text: rest[0] });
      rest = rest.slice(1);
    } else return null;
  }
  return tokens;
}

class Malformed {}

class Parser {
  private at = 0;
  constructor(private readonly tokens: Token[]) {}

  parse(): Tree {
    const tree = this.sum(0);
    if (this.at < this.tokens.length) throw new Malformed();
    return tree;
  }

  private peek(symbol: string) {
    const token = this.tokens[this.at];
    return token?.type === 'symbol' && token.text === symbol;
  }

  private take(symbol: string) {
    if (!this.peek(symbol)) return false;
    this.at++;
    return true;
  }

  private deeper(depth: number) {
    if (depth >= MAX_DEPTH) throw new Malformed();
    return depth + 1;
  }

  private sum(depth: number): Tree {
    let left = this.product(depth);
    for (;;) {
      const operator = this.take('+') ? '+' : this.take('-') ? '-' : null;
      if (!operator) return left;
      left = { type: 'binary', operator, left, right: this.product(depth) };
    }
  }

  private product(depth: number): Tree {
    let left = this.signed(depth);
    for (;;) {
      if (this.take('*')) left = { type: 'binary', operator: '*', left, right: this.signed(depth) };
      else if (this.take('/')) left = { type: 'binary', operator: '/', left, right: this.signed(depth) };
      else if (this.juxtaposed()) left = { type: 'binary', operator: '*', left, right: this.power(depth) };
      else return left;
    }
  }

  /** "2x", "(a)(b)" and "3(x+1)" multiply; "2 3" and "x 2" do not. */
  private juxtaposed() {
    const token = this.tokens[this.at];
    return token !== undefined && token.type !== 'number' && (token.type !== 'symbol' || token.text === '(');
  }

  private signed(depth: number): Tree {
    if (this.take('-')) return { type: 'negate', operand: this.signed(this.deeper(depth)) };
    if (this.take('+')) return this.signed(this.deeper(depth));
    return this.power(depth);
  }

  /** Powers group from the right and bind tighter than a sign in front. */
  private power(depth: number): Tree {
    const left = this.atom(depth);
    return this.take('^') ? { type: 'binary', operator: '^', left, right: this.signed(this.deeper(depth)) } : left;
  }

  private group(depth: number): Tree {
    if (!this.take('(')) throw new Malformed();
    const inner = this.sum(this.deeper(depth));
    if (!this.take(')')) throw new Malformed();
    return inner;
  }

  private atom(depth: number): Tree {
    const token = this.tokens[this.at++];
    if (!token) throw new Malformed();
    switch (token.type) {
      case 'number':
        return { type: 'number', text: token.text };
      case 'constant':
        return { type: 'constant', name: token.text };
      case 'name':
        return { type: 'variable', name: token.text };
      case 'call':
        return { type: 'call', name: token.text, operand: this.group(depth) };
      default:
        this.at--;
        return this.group(depth);
    }
  }
}

/** The written form with every multiplication spelled out, to compare how two entries are written. */
function written(tokens: Token[]) {
  const out: string[] = [];
  tokens.forEach((token, i) => {
    const before = tokens[i - 1];
    if (before && (before.type !== 'symbol' && before.type !== 'call' || before.text === ')') &&
      (token.type !== 'symbol' || token.text === '(')) out.push('*');
    out.push(token.text);
  });
  return out.join(' ');
}

export function parseExpression(input: unknown, names: Names): Expression | null {
  if (typeof input !== 'string' || input.length > MAX_LENGTH) return null;
  const tokens = tokenize(input, names);
  if (!tokens || tokens.length === 0) return null;
  try {
    const tree = new Parser(tokens).parse();
    const variables = [...new Set(tokens.flatMap((t) => (t.type === 'name' ? [t.text] : [])))].sort();
    return { tree, variables, form: written(tokens) };
  } catch (error) {
    if (error instanceof Malformed) return null;
    throw error;
  }
}

function apply(name: FunctionName, x: number): number {
  switch (name) {
    case 'sin': return Math.sin(x);
    case 'cos': return Math.cos(x);
    case 'tan': return Math.tan(x);
    case 'sqrt': return Math.sqrt(x);
    case 'abs': return Math.abs(x);
    case 'ln': return Math.log(x);
    case 'exp': return Math.exp(x);
  }
}

function operate(operator: Operator, a: number, b: number): number {
  switch (operator) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return b === 0 ? NaN : a / b;
    case '^': return Math.pow(a, b);
  }
}

/** The value of a tree, or NaN where it is undefined. */
export function evaluate(tree: Tree, values: Map<string, number>): number {
  let value: number;
  switch (tree.type) {
    case 'number': value = Number(tree.text); break;
    case 'constant': value = tree.name === 'pi' ? Math.PI : Math.E; break;
    case 'variable': value = values.get(tree.name) ?? NaN; break;
    case 'negate': value = -evaluate(tree.operand, values); break;
    case 'binary': value = operate(tree.operator, evaluate(tree.left, values), evaluate(tree.right, values)); break;
    case 'call': value = apply(tree.name, evaluate(tree.operand, values)); break;
  }
  return Number.isFinite(value) ? value : NaN;
}

const SAMPLES = [
  [0.731, 1.913, -1.377], [-0.582, 2.417, 0.864], [1.436, -0.693, 2.258], [-1.871, -2.339, 1.142],
  [2.793, 0.417, -2.611], [-2.546, 3.382, -0.449], [0.264, -1.618, 3.517], [3.871, 2.083, 1.629],
  [-3.619, 0.958, -3.204], [1.087, 4.633, 0.356], [-0.319, -3.774, 2.031], [5.237, -0.276, -0.918],
  [-5.114, 1.296, 4.402], [0.953, 0.587, 0.611], [7.169, -6.221, 1.384], [-6.843, -8.137, -4.726],
];
export const MIN_USABLE = 5;

const points = (variables: string[]) =>
  SAMPLES.map((sample) => new Map(variables.map((name, i) => [name, sample[i]])));

/** The expected expression and the points where it has a value. */
function sampled(expected: unknown) {
  const expression = parseExpression(expected, { letters: 'any' });
  if (!expression || expression.variables.length > MAX_VARIABLES) return null;
  const usable = points(expression.variables)
    .map((point) => ({ point, value: evaluate(expression.tree, point) }))
    .filter(({ value }) => !Number.isNaN(value));
  return { expression, usable };
}

export type ExpressionFault = 'syntax' | 'variables' | 'undefined';

export function expressionFault(expected: unknown): ExpressionFault | null {
  const expression = parseExpression(expected, { letters: 'any' });
  if (!expression) return 'syntax';
  if (expression.variables.length > MAX_VARIABLES) return 'variables';
  return sampled(expected)!.usable.length < MIN_USABLE ? 'undefined' : null;
}

export const variablesOf = (expected: unknown) => parseExpression(expected, { letters: 'any' })?.variables ?? [];

export const readAnswer = (input: unknown, expected: unknown) =>
  parseExpression(input, { letters: variablesOf(expected) });

const close = (given: number, expected: number) =>
  Math.abs(given - expected) <= 1e-6 * Math.max(Math.abs(given), Math.abs(expected)) + 1e-9;

/** Whether two expressions agree wherever the expected one has a value. */
export function sameValue(input: unknown, expected: unknown, rejected: string[] = []): boolean {
  const key = sampled(expected);
  if (!key || key.usable.length < MIN_USABLE) return false;
  const names = { letters: key.expression.variables };
  const answer = parseExpression(input, names);
  if (!answer) return false;
  if (rejected.some((entry) => parseExpression(entry, names)?.form === answer.form)) return false;
  return key.usable.every(({ point, value }) => close(evaluate(answer.tree, point), value));
}
