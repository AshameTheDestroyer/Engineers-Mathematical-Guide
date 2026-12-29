import { nameInMessage } from 'src/refusals/titles';
import { ConflictException } from '@nestjs/common';
import { MongoRepository, ObjectLiteral } from 'typeorm';
import { collectionOf, objectIds } from 'src/utils/collections';

/** Private working copies of live modules, one per module. */
export const EDITS = 'module-edits';

export const moduleName = (title: any) => nameInMessage(title, '…');

/** Refuses direct changes to modules whose draft edits are open. */
export async function assertNoEdits(repo: MongoRepository<ObjectLiteral>, chapterIds: string[]) {
  if (chapterIds.length === 0) return;
  const edits = await collectionOf(repo, EDITS).findOne({ chapterId: { $in: chapterIds } });
  if (!edits) return;
  const chapter = await collectionOf(repo, 'chapters').findOne({ _id: { $in: objectIds([edits.chapterId]) } });
  const message = `Module "${moduleName(chapter?.title ?? edits.module?.title)}" has draft edits. Make changes in those draft edits, or apply or discard them first.`;
  throw new ConflictException({ statusCode: 409, code: 'draft-edits-open', chapterId: edits.chapterId, message });
}

export async function assertContentFree(repo: MongoRepository<ObjectLiteral>, field: 'lessons' | 'quizQuestions', id: string) {
  const chapters = await collectionOf(repo, 'chapters').find({ [field]: id }).toArray();
  await assertNoEdits(repo, chapters.map((c) => c._id.toHexString()));
}
