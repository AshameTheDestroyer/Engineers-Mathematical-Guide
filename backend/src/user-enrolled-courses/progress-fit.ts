import { MongoRepository, ObjectLiteral } from 'typeorm';
import { collectionOf, objectIds } from 'src/utils/collections';

export type ModuleSize = { id: string; count: number; hasExam: boolean };
type Position = {
  chapterNum?: number;
  lessonNum?: number;
  exam?: { chapterId: string; lessonNum: number; result?: unknown } | null;
};

const isTaking = (position: Position, module: ModuleSize) =>
  module.hasExam && position.exam?.chapterId === module.id && !position.exam.result;

/**
 * Moves a stored position inside its module after the module's lessons changed.
 * Returns null when the position already fits. It never moves past an exam.
 */
export function fitProgress(
  position: Position,
  modules: ModuleSize[],
  lessonNum = position.lessonNum ?? 1,
) {
  const chapterNum = position.chapterNum ?? 1;
  const current = modules[chapterNum - 1];
  if (!current || current.count === 0) return null;
  const taking = isTaking(position, current);
  const fitted = taking ? current.count : Math.max(1, Math.min(lessonNum, current.count));
  if (fitted === (position.lessonNum ?? 1) && (!taking || position.exam!.lessonNum === fitted)) {
    return null;
  }
  const total = modules.reduce((sum, m) => sum + m.count, 0);
  const finished = modules.slice(0, chapterNum - 1).reduce((sum, m) => sum + m.count, 0) + fitted - 1;
  return {
    lessonNum: fitted,
    canDoExam: current.hasExam && fitted === current.count,
    progress: Math.round((finished / total) * 100),
  };
}

/** The values to store for a fitted position, including those of a running exam. */
export function storedFit(position: Position, modules: ModuleSize[], changes: { lessonNum: number }) {
  const current = modules[(position.chapterNum ?? 1) - 1];
  return isTaking(position, current)
    ? { ...changes, 'exam.lessonNum': changes.lessonNum }
    : changes;
}

/** Keeps each student on the same lesson, or on the exam, after lesson `removed` (from 1) went. */
export async function followRemovedLesson(
  repo: MongoRepository<ObjectLiteral>,
  chapterId: string,
  removed: number,
) {
  const courses = await collectionOf(repo, 'courses').find({ chapters: chapterId }).toArray();
  const enrollments = collectionOf(repo, 'users-enrolled-courses');
  for (const course of courses) {
    const order: string[] = course.chapters ?? [];
    const docs = await collectionOf(repo, 'chapters').find({ _id: { $in: objectIds(order) } }).toArray();
    const modules: ModuleSize[] = order.flatMap((id) => {
      const doc = docs.find((candidate) => candidate._id.toHexString() === id);
      if (!doc) return [];
      const hasExam = (doc.quizDuration ?? 0) > 0 && (doc.quizQuestions ?? []).length > 0;
      return [{ id, hasExam, count: (doc.lessons ?? []).length + (hasExam ? 1 : 0) }];
    });
    const chapterNum = modules.findIndex((m) => m.id === chapterId) + 1;
    if (chapterNum === 0) continue;
    for (const enrollment of await enrollments.find({ courseId: course._id.toHexString(), chapterNum }).toArray()) {
      const stored = enrollment.lessonNum ?? 1;
      const changes = fitProgress(enrollment as Position, modules, stored > removed ? stored - 1 : stored);
      if (changes) {
        await enrollments.updateOne(
          { _id: enrollment._id, chapterNum, lessonNum: stored },
          { $set: storedFit(enrollment as Position, modules, changes) },
        );
      }
    }
  }
}
