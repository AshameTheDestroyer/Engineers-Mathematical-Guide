import { MemoryDb, sampleCourse, text } from '../../test/memory-db';
import { CourseService } from './course.service';
const seed = require('../../seed/linear-algebra');
const { showcaseFields } = require('../../scripts/seed-course');

function setup(showcase = true) {
  const db = new MemoryDb();
  const sample = sampleCourse(db, {
    practice: [{ id: '1', question: text, options: ['a', 'b'], optionsAr: ['أ', 'ب'], answer: [0], explanation: text }],
  });
  if (showcase) Object.assign(sample.course, showcaseFields(seed));
  return { ...sample, id: sample.courseId, service: new CourseService(db.repo('courses'), {} as any) };
}

describe('showcase notice', () => {
  it('is seeded in both languages', () => {
    const fields = showcaseFields(seed);
    expect(fields.showcase).toBe(true);
    expect(fields.showcaseNotice.en).toMatch(/sample content.*not real course material/i);
    expect(fields.showcaseNotice.ar).toMatch(/[؀-ۿ]/);
  });

  it('must be present for a course to be seeded', () => {
    expect(() => showcaseFields({ id: 'x' })).toThrow('showcaseNotice');
    expect(() => showcaseFields({ id: 'x', showcaseNotice: { en: 'Sample', ar: ' ' } })).toThrow('showcaseNotice');
  });

  it.each([
    ['English', { en: '', ar: 'نص' }],
    ['Arabic', { en: 'Text', ar: '  ' }],
    ['English', null],
  ])('refuses an empty %s notice on a published showcase course', async (language, showcaseNotice) => {
    const { service, course, id } = setup();
    const refusal = { response: { message: expect.arrayContaining([expect.stringContaining(`${language} showcase notice`)]) } };
    await expect(service.update(id, { showcaseNotice } as any)).rejects.toMatchObject(refusal);
    course.published = false;
    await service.update(id, { showcaseNotice } as any);
    await expect(service.update(id, { published: true })).rejects.toMatchObject(refusal);
    await service.update(id, { published: true, showcaseNotice: text });
    expect(course.showcaseNotice).toEqual(text);
  });

  it('is not used by courses an admin creates', async () => {
    const { service, course, id } = setup(false);
    expect(await service.isOffered(course)).toBe(true);
    await service.update(id, { showcase: true, showcaseNotice: text, published: true });
    expect(course.showcase).toBeUndefined();
    expect(course.showcaseNotice).toBeUndefined();
    const created = await service.create({ title: text, description: text, showcase: true });
    expect(created.showcase).toBeUndefined();
  });
});
