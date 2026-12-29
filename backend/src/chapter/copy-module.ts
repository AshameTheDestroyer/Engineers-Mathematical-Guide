import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { withBothLanguages } from 'src/utils/localize';
import { MongoRepository, ObjectLiteral } from 'typeorm';
import { practiceProblems, withProblemIds } from 'src/lesson/lesson-public';
import { changeModules } from 'src/user-enrolled-courses/progress-fit';
import { alone } from 'src/utils/barrier';
import { collectionOf } from 'src/utils/collections';
import { isObjectId, toObjectId } from 'src/utils/object-id';

type Doc = Record<string, any>;
const marked = (value: unknown, mark: string) => (typeof value === 'string' && value.trim() ? `${value.trim()} ${mark}` : '');
const cloned = ({ _id, id, ...rest }: Doc): Doc => JSON.parse(JSON.stringify(withBothLanguages(rest)));

/** Puts an independent copy of the stored module at the end of a course. */
export async function copyModule(repo: MongoRepository<ObjectLiteral>, id: string, target?: unknown): Promise<string> {
  const at = (name: string): any => collectionOf(repo, name);
  const source = toObjectId(id);
  // Nothing changes the source or publishes the target meanwhile.
  return alone(async () => {
    const chapter = await at('chapters').findOne({ _id: source });
    if (!chapter) throw new NotFoundException('There is No Document');
    const wanted = target === undefined || target === null || target === '' ? chapter.courseId : target;
    const course = typeof wanted === 'string' && isObjectId(wanted) ? await at('courses').findOne({ _id: new ObjectId(wanted) }) : null;
    if (!course) throw new BadRequestException('Choose an existing course for the copy of this module');
    const courseId: string = course._id.toHexString();
    const copyId = new ObjectId();
    const chapterId = copyId.toHexString();

    const made = new Map<string, string>();
    const written: Record<string, ObjectId[]> = { lessons: [], questions: [], chapters: [] };
    const ordered = async (name: string, ids: unknown): Promise<[string, Doc][]> => {
      const list = (Array.isArray(ids) ? ids : []).filter((x) => typeof x === 'string' && isObjectId(x));
      const docs: Doc[] = await at(name).find({ _id: { $in: list.map((x) => new ObjectId(x)) } }).toArray();
      const byId = new Map(docs.map((d) => [d._id.toHexString() as string, d]));
      return list.filter((x) => byId.has(x)).map((x) => [x, cloned(byId.get(x)!)]);
    };
    const insert = async (name: string, _id: ObjectId, doc: Doc) => {
      written[name].push(_id);
      await at(name).insertOne({ _id, ...doc });
      return _id.toHexString();
    };

    try {
      const lessons: string[] = [];
      for (const [old, doc] of await ordered('lessons', chapter.lessons)) {
        const { practiceQuestion, practiceOptions, practiceOptionsAr, practiceAnswer, practiceExplanation, ...lesson } = doc;
        const practice = withProblemIds(practiceProblems(doc).map(({ id: _old, ...problem }) => problem));
        const fresh = await insert('lessons', new ObjectId(), { ...lesson, practice, sortNumber: lessons.length + 1 });
        made.set(old, fresh);
        lessons.push(fresh);
      }
      const quizQuestions: string[] = [];
      for (const [, doc] of await ordered('questions', chapter.quizQuestions)) {
        quizQuestions.push(await insert('questions', new ObjectId(), { ...doc, chapterId, courseId, lessonId: made.get(doc.lessonId) ?? null }));
      }
      const { draft, ...module } = cloned(chapter);
      const title = typeof module.title === 'string' ? { en: module.title, ar: '' } : (module.title ?? {});
      await insert('chapters', copyId, {
        ...module,
        title: { en: marked(title.en, '(copy)'), ar: marked(title.ar, '(نسخة)') },
        lessons, quizQuestions, courseId,
        sortNumber: (course.chapters ?? []).length + 1,
        ...(course.published === true ? { draft: true } : {}),
      });
      await changeModules(repo, courseId, () => at('courses').updateOne({ _id: course._id }, { $addToSet: { chapters: chapterId } }));
    } catch (error) {
      // A copy that already joined the course stays whole.
      if (!(await at('courses').findOne({ _id: course._id, chapters: chapterId }))) {
        for (const [name, ids] of Object.entries(written)) await at(name).deleteMany({ _id: { $in: ids } });
      }
      throw error;
    }
    return chapterId;
  });
}
