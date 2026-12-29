import { ObjectId } from 'mongodb';

const same = (a: any, b: any) => (a instanceof ObjectId || b instanceof ObjectId ? String(a) === String(b) : a === b);
const read = (doc: any, path: string) => path.split('.').reduce((value, key) => value?.[key], doc);

function matches(doc: any, filter: any): boolean {
  return Object.entries<any>(filter).every(([path, want]) => {
    const have = read(doc, path);
    const is = (value: any) =>
      value === null ? have == null : Array.isArray(have) ? have.some((v) => same(v, value)) : same(have, value);
    if (want && typeof want === 'object' && !(want instanceof ObjectId)) {
      if ('$nin' in want) return !want.$nin.some(is) && (!want.$in || want.$in.some(is));
      if ('$in' in want) return want.$in.some(is);
      if ('$ne' in want) return !is(want.$ne);
      if ('$exists' in want) return (have !== undefined) === want.$exists;
    }
    return is(want);
  });
}

function apply(doc: any, update: any) {
  for (const [path, value] of Object.entries<any>(update.$set ?? {})) {
    const keys = path.split('.');
    const last = keys.pop()!;
    keys.reduce((target, key) => (target[key] ??= {}), doc)[last] = value;
  }
  for (const path of Object.keys(update.$unset ?? {})) delete doc[path];
  for (const [path, value] of Object.entries<any>(update.$inc ?? {})) doc[path] = (doc[path] ?? 0) + value;
  for (const [path, value] of Object.entries<any>(update.$pull ?? {})) {
    if (doc[path]) doc[path] = doc[path].filter((v: any) => !same(v, value));
  }
  for (const [path, value] of Object.entries<any>(update.$addToSet ?? {})) {
    doc[path] ??= [];
    if (!doc[path].includes(value)) doc[path].push(value);
  }
}

/** Just enough of MongoDB and TypeORM to run services in unit tests. */
export class MemoryDb {
  data: Record<string, any[]> = {};

  add(name: string, doc: any) {
    const _id = (doc._id ?? new ObjectId());
    const stored = Object.defineProperty({ _id, ...doc }, 'id', { value: _id, enumerable: true });
    (this.data[name] ??= []).push(stored);
    return stored;
  }

  repo(name: string): any {
    const all = (filter: any = {}) => (this.data[name] ?? []).filter((doc) => matches(doc, filter));
    const one = async (filter: any) => all(filter)[0] ?? null;
    const update = (docs: any[], changes: any) => {
      docs.forEach((doc) => apply(doc, changes));
      return { matchedCount: docs.length, modifiedCount: docs.length };
    };
    const collection = (other: string): any => this.repo(other);
    return {
      find: (filter: any) => {
        if (filter?.where) return Promise.resolve(all(filter.where));
        return { toArray: async () => all(filter).map((doc) => ({ ...doc })) };
      },
      findOne: async (filter: any) => { const doc = await one(filter?.where ?? filter); return doc && { ...doc }; },
      findOneBy: one,
      count: async (filter: any) => all(filter).length,
      updateOne: async (filter: any, changes: any) => update(all(filter).slice(0, 1), changes),
      replaceOne: async (filter: any, doc: any) => {
        const [old] = all(filter);
        if (!old) return { matchedCount: 0, modifiedCount: 0 };
        for (const key of Object.keys(old)) if (key !== '_id' && key !== 'id') delete old[key];
        const { _id, id, ...rest } = doc;
        Object.assign(old, rest);
        return { matchedCount: 1, modifiedCount: 1 };
      },
      updateMany: async (filter: any, changes: any) => update(all(filter), changes),
      deleteOne: async (filter: any) => {
        const [doc] = all(filter);
        this.data[name] = this.data[name].filter((other) => other !== doc);
        return { deletedCount: doc ? 1 : 0 };
      },
      deleteMany: async (filter: any) => {
        const gone = all(filter);
        this.data[name] = (this.data[name] ?? []).filter((other) => !gone.includes(other));
        return { deletedCount: gone.length };
      },
      insertOne: async (doc: any) => {
        if (doc._id !== undefined && all({ _id: doc._id }).length) throw Object.assign(new Error('duplicate'), { code: 11000 });
        return { insertedId: this.add(name, doc)._id };
      },
      save: async (doc: any) => this.add(name, doc),
      create: (doc: any) => doc,
      manager: {
        connection: { driver: { queryRunner: { databaseConnection: { db: () => ({ collection }) } } } },
      },
    };
  }
}

export const text = { en: 'Text', ar: 'نص' };
export const hex = (doc: any): string => doc._id.toHexString();

/** A published course of two modules, each with four lessons and one exam question. */
export function sampleCourse(db: MemoryDb, practice: object) {
  const course = db.add('courses', { title: text, description: text, published: true, chapters: [] });
  const courseId = hex(course);
  const chapters = [1, 2].map(() => {
    const chapter = db.add('chapters', { courseId, title: text, description: text, quizDuration: 20 });
    chapter.lessons = [1, 2, 3, 4].map((sortNumber) =>
      hex(db.add('lessons', { title: text, content: text, sortNumber, type: 'reading', ...practice })),
    );
    chapter.quizQuestions = [
      hex(db.add('questions', { question: text, options: ['a', 'b'], optionsAr: ['أ', 'ب'], answer: ['a'], explanation: text, XP: 2 })),
    ];
    course.chapters.push(hex(chapter));
    return chapter;
  });
  const enroll = (position: object) =>
    db.add('users-enrolled-courses', { userId: hex(db.add('users', { role: 'student' })), courseId, chapterNum: 1, lessonNum: 1, ...position });
  const courseService: any = { findOne: async () => course, withoutDrafts: async (value: any) => value };
  return { course, courseId, chapters, enroll, courseService };
}
