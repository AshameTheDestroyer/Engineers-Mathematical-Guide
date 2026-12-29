import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import * as ts from 'typescript';
import { BadRequestException, ForbiddenException, INestApplication, Controller, Module, Post } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { courseTextProblems, courseProblems, retakeFaults } from 'src/course/publish-gate';
import { BarrierInterceptor, alone } from 'src/utils/barrier';
import { ModuleEditsService } from 'src/module-edits/module-edits.service';
import { ReleasesService } from 'src/releases/releases.service';
import { courseFixture } from '../../test/course-fixture';
import { inArabic, MESSAGES, NEEDS, refusalsInArabic } from './arabic';
import { REFUSAL_HEADER, RefusalFilter, TitlesInterceptor } from './refusal-language';
import { nameInMessage, rememberTitles, Titles } from './titles';

const SRC = join(__dirname, '..');
const AUTHORING = ['course', 'chapter', 'lesson', 'question', 'answers', 'module-edits', 'releases', 'statistics', 'base', 'courses-tags', 'images', 'utils/local-string.ts', 'utils/object-id.ts', 'utils/collections.ts', 'utils/password-policy.ts', 'config/multer.config.ts'];
/** Sentences in those folders that are not refusals. */
const NOT_REFUSALS = /^(only once the module has questions|from 1 to 3|Lower questions per attempt|Image not found)$/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

/** Every literal in a file that reads like a sentence, with its holes marked. */
function sentences(path: string) {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isLiteralTypeNode(node)) return;
    if (ts.isPropertyAssignment(node) && ['summary', 'description', 'example'].includes(node.name.getText())) return;
    if (ts.isCallExpression(node) && /^(Logger|console)\./.test(node.expression.getText())) return;
    let text: string | undefined;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) text = node.text;
    if (ts.isTemplateExpression(node)) {
      text = node.head.text + node.templateSpans.map((span) => {
        const hole = span.expression.getText();
        if (hole === 'where') return 'Module "X"' + span.literal.text;
        if (hole.includes('nameOf') || hole === 'name' || hole.includes('moduleName')) return 'X' + span.literal.text;
        if (hole.includes('join') || hole === 'fault') return 'a correct choice' + span.literal.text;
        if (hole === 'field') return 'title' + span.literal.text;
        if (hole === 'range') return 'from 1 to 3' + span.literal.text;
        return '3' + span.literal.text;
      }).join('');
    }
    if (text && /^[A-Za-z0-9]/.test(text) && text.split(' ').length >= 3 && !NOT_REFUSALS.test(text)) found.push(text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true));
  return found;
}

const sample = (pattern: string) => pattern.replace(/\{#\}/g, '3').replace(/\{[ML]\}/g, 'X').replace('{F}', 'a correct choice');

describe('Arabic refusals', () => {
  it('cover every authoring refusal in the source', () => {
    const all = AUTHORING.flatMap((dir) => (dir.endsWith('.ts') ? [join(SRC, dir)] : sources(join(SRC, dir)))).flatMap(sentences);
    expect(all.length).toBeGreaterThan(80);
    const missing = all.filter((text) => !inArabic(text) && !inArabic(`This generated problem needs ${text}.`));
    expect(missing).toEqual([]);
  });

  it.each([...MESSAGES, ...NEEDS])('word %s in Arabic', (english, arabic) => {
    expect(arabic).toMatch(/[\u0600-\u06ff]{3}/);
    expect(arabic.replace('JPG وPNG', '')).not.toMatch(/[A-Za-z]{2}/);
    expect(arabic.match(/\{[#MLF]\}/g)?.sort()).toEqual(english.match(/\{[#MLF]\}/g)?.sort());
    const text = sample(english);
    expect(inArabic(text) ?? inArabic(`This generated problem needs ${text}.`)).toBeDefined();
  });

  it('translate what the publish rules produce, with Arabic titles', async () => {
    const f = courseFixture();
    const chapter = f.chapter(f.a);
    const lesson = f.db.data.lessons[0];
    const question = f.db.data.questions[0];
    Object.assign(chapter, { description: { en: 'x', ar: '' }, quizDuration: 0, quizLength: 9, attemptLimit: 0, retakeWait: 0 });
    Object.assign(lesson, {
      content: { en: '', ar: '' },
      practice: [
        { id: '1', options: ['a'], optionsAr: [], answer: [] },
        { id: '2', kind: 'typed', expected: 'x', tolerance: '-1' },
        { id: '3', kind: 'matrix' },
        { id: '4', kind: 'expression', expected: 'x', rejected: ['x', '('] },
        { id: '5', kind: 'typed', expected: '1/a', parameters: [{ name: 'a', min: 0, max: 2 }] },
      ],
    });
    Object.assign(question, { options: ['a'], XP: 0 });
    f.chapter(f.b).quizQuestions = [];
    f.chapter(f.b).quizLength = -1.5;
    f.chapter(f.c).lessons = [];
    const titles: Titles = new Map();
    const problems = await rememberTitles(titles, () => courseProblems(f.db.repo('courses'), [...f.course.chapters, 'a'.repeat(24)]));
    problems.push(...courseTextProblems({ detailedDescription: { en: 'x' }, showcase: true }), ...retakeFaults({ attemptLimit: 0 }));
    expect(problems.length).toBeGreaterThan(15);
    for (const problem of problems) expect([problem, inArabic(problem, titles)]).toEqual([problem, expect.any(String)]);
    expect(inArabic(problems[0], titles)).toContain('«نص»');
    expect(refusalsInArabic(problems, 400, titles).join(' ')).not.toContain('Text');
  });

  it('show failed scheduled releases in Arabic', async () => {
    const f = courseFixture();
    const edits = new ModuleEditsService(f.db.repo('chapters'));
    const releases = new ReleasesService(f.db.repo('chapters'), f.chapters, edits);
    await edits.start(f.a);
    await releases.schedule(f.a, new Date(Date.now() + 60_000).toISOString());
    await edits.updateModule(f.a, { quizDuration: 0 });
    await releases.releaseDue(new Date(Date.now() + 120_000));
    expect((await releases.list(f.courseId, true))[0].reasons[1]).toContain('«نص»');
    expect((await releases.list(f.courseId))[0].reasons[1]).toContain('"Text"');
  });

  it('fall back to the kind of error', () => {
    expect(refusalsInArabic(['a must be a string', 'b should not be empty'], 400)).toHaveLength(1);
    const kinds = [400, 401, 403, 404, 409, 413, 500].map((s) => refusalsInArabic('Something', s)[0]);
    expect(new Set(kinds).size).toBe(kinds.length);
  });

  describe('over HTTP', () => {
    @Controller('chapters')
    class Refusing {
      @Post('one')
      async one() {
        await new Promise((r) => setTimeout(r, 5));
        return alone(async () => {
          throw new BadRequestException([`Module "${nameInMessage({ en: 'Vectors', ar: 'المتجهات' }, '1')}" needs at least one lesson.`]);
        });
      }
      @Post('two')
      two() { throw new ForbiddenException(); }
    }
    @Module({ controllers: [Refusing] })
    class App {}
    let app: INestApplication;
    beforeAll(async () => {
      app = await NestFactory.create(App, { logger: false });
      app.useGlobalInterceptors(new TitlesInterceptor(), new BarrierInterceptor());
      app.useGlobalFilters(new RefusalFilter(app.getHttpAdapter()));
      await app.listen(0);
    });
    afterAll(() => app.close());
    const ask = async (path: string, arabic = true) => {
      const response = await fetch(`${await app.getUrl()}/chapters/${path}`, { method: 'POST', headers: arabic ? { [REFUSAL_HEADER]: 'ar' } : {} });
      return (await response.json()).message;
    };

    it('answer in the requested language', async () => {
      expect(await ask('one')).toEqual(['تحتاج الوحدة «المتجهات» إلى درس واحد على الأقل.']);
      expect(await ask('one', false)).toEqual(['Module "Vectors" needs at least one lesson.']);
      expect(await ask('two')).toEqual(['ليست لديك صلاحية لتنفيذ هذا الإجراء.']);
    });
  });
});
