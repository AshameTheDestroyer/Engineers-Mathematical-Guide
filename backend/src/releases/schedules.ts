import { MongoRepository, ObjectLiteral } from 'typeorm';
import { collectionOf } from 'src/utils/collections';

/** Planned releases of draft modules and draft edits, one per module. */
export const RELEASES = 'releases';

export const dropSchedules = (repo: MongoRepository<ObjectLiteral>, filter: { chapterId?: string; courseId?: string }) =>
  collectionOf(repo, RELEASES).deleteMany(filter);
