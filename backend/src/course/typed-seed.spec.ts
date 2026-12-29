import { parseNumber, parseTolerance, Rational, withinTolerance } from 'src/lesson/numeric-answer';
import { lessonProblems } from './publish-gate';
const { modules } = require('../../seed/linear-algebra');
const typed = require('../../seed/typed-practice');

describe('seeded typed practice', () => {
  it('adds one exact and one tolerant problem to the first module', () => {
    const holders = modules.flatMap((m: any, i: number) => m.lessons.filter((l: any) => l.practice.some((p: any) => p.kind === 'typed')).map((l: any) => [i, l]));
    expect(holders.map(([i]: any) => i).filter((i: number) => i !== 1)).toEqual([0, 0]);
    for (const [, lesson] of holders.filter(([i]: any) => i === 0)) {
      expect(lesson.practice).toHaveLength(3);
      expect(lessonProblems(lesson)).toEqual([]);
    }
    expect(Object.values<any>(typed).map((p) => p.tolerance === '0')).toEqual([true, false]);
  });

  it('accepts the exact value behind the rounded answer', () => {
    const [exact, rounded] = Object.values<any>(typed);
    const fits = (p: any, given: string) => withinTolerance(parseNumber(given) as Rational, parseNumber(p.expected) as Rational, parseTolerance(p.tolerance)!);
    expect(fits(exact, '26/6')).toBe(true);
    expect(fits(exact, '4.33')).toBe(false);
    expect(fits(rounded, '23/7')).toBe(true);
  });
});
