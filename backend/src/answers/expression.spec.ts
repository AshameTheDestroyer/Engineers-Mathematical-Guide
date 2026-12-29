import { readFileSync } from 'fs';
import { join } from 'path';
import { evaluate, expressionFault, MAX_DEPTH, MAX_LENGTH, parseExpression, sameValue, variablesOf } from './expression';

const value = (input: string, x = 3) => evaluate(parseExpression(input, { letters: ['x'] })!.tree, new Map([['x', x]]));

describe('expressions', () => {
  it.each([
    ['1+2*3', 7], ['(1+2)*3', 9], ['8/4/2', 1], ['2-1-1', 0], ['2^3^2', 512], ['-2^2', -4], ['(-2)^2', 4],
    ['-x^2', -9], ['2^-1', 0.5], ['2x', 6], ['3(x+1)', 12], ['(x)(2)', 6], ['-x', -3], ['1/2x', 1.5],
    ['2x^2', 18], ['٢x−١', 5], ['۳×x÷۳', 3], ['.5', 0.5], ['abs(-x)', 3], ['sqrt(9)', 3],
  ])('reads %s as %d', (input, expected) => expect(value(input)).toBeCloseTo(expected));

  it('uses radians and the natural logarithm', () => {
    expect(value('sin(pi/2)+cos(0)+tan(pi/4)+ln(e)+exp(0)')).toBeCloseTo(5);
  });

  it('takes up to three variables from the expected expression', () => {
    expect(variablesOf('y+2x*e')).toEqual(['x', 'y']);
    expect(expressionFault('a+b+c')).toBeNull();
    expect(expressionFault('a+b+c+d')).toBe('variables');
    expect(expressionFault('a+')).toBe('syntax');
    expect(parseExpression('y', { letters: ['x'] })).toBeNull();
  });

  it.each(['(x+1)^2', '1+2x+x^2', '(١+x)^٢', 'x*(x+2)+1'])('accepts %s', (input) => expect(sameValue(input, 'x^2+2x+1')).toBe(true));
  it.each(['x^2+1', 'x^2+2x+1.001', '4'])('marks %s wrong', (input) => expect(sameValue(input, 'x^2+2x+1')).toBe(false));

  it('compares only where the expected expression is defined', () => {
    expect(sameValue('exp(ln(x)/2)', 'sqrt(x)')).toBe(true);
    expect(sameValue('abs(x)^(1/2)', 'sqrt(x)')).toBe(true);
    expect(sameValue('sqrt(-x)', 'sqrt(x)')).toBe(false);
    expect(expressionFault('sqrt(-x^2)')).toBe('undefined');
    expect(expressionFault('1/0')).toBe('undefined');
    expect(expressionFault('ln(x-6)')).toBe('undefined');
  });

  it('refuses listed forms whatever their spaces and stars', () => {
    const check = (input: string) => sameValue(input, '6x+6', ['6(x+1)']);
    expect(check('6 * ( x + 1 )')).toBe(false);
    expect(check('٦(x+١)')).toBe(false);
    expect(check('6+6x')).toBe(true);
  });

  it.each([
    '', ' ', '2 3', '1.2.3', '(x', 'x)', 'x+', '*x', 'sin x', 'sin', 'x=1', 'x2', 'x!',
    'alert(1)', 'constructor', 'constructor.constructor("return process")()', 'process.exit()', '__proto__',
    '${x}', 'x;1', '`1`', 'Function("1")()', 'require("fs")', '[].map', 'x**2', '1e400', 'this', 'globalThis',
    '1'.repeat(MAX_LENGTH + 1), '('.repeat(MAX_DEPTH + 1) + 'x' + ')'.repeat(MAX_DEPTH + 1),
    '-'.repeat(60) + 'x', '2^'.repeat(60) + '2', 5, null, ['x'], { toString: 1 },
  ])('rejects %p', (input) => expect(parseExpression(input, { letters: ['x'] })).toBeNull());

  it('never runs text as code', () => {
    const source = readFileSync(join(__dirname, 'expression.ts'), 'utf8');
    expect(source).not.toMatch(/\beval\b|new Function|\bFunction\(|require\(|node:vm|setTimeout/);
  });
});
