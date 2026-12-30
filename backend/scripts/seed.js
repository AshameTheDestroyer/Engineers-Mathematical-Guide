/* Seeds the local MongoDB database with the earlier showcase catalog and one admin
   account, keeping existing accounts and their progress in Linear Algebra. */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { MongoClient, ObjectId } = require('mongodb');
const { Client: MinioClient } = require('minio');

const SEED_DIR = path.resolve(__dirname, '../seed');
const DATA_DIR = path.join(SEED_DIR, 'data');
const courseSeed = require('../seed/linear-algebra');
const { reseededProgress } = require('./seed-progress');
const { showcaseFields } = require('./seed-course');

const read = (file) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
const glossary = require('./arabic-glossary.json');
const arabic = (en) => glossary[(en ?? '').trim().toLowerCase()] ?? '';
const text = (en) => ({ en: en ?? '', ar: arabic(en) });

function idFor(kind, key) {
  const input = `${kind}:${key}`;
  let hex = '';
  for (let seed = 1; seed <= 3; seed++) {
    let hash = (0x811c9dc5 ^ Math.imul(seed, 0x9e3779b1)) >>> 0;
    for (let i = 0; i < input.length; i++) {
      hash = Math.imul(hash ^ input.charCodeAt(i), 0x01000193) >>> 0;
    }
    hex += hash.toString(16).padStart(8, '0');
  }
  return new ObjectId(hex);
}
const ref = (kind, key) => idFor(kind, key).toHexString();

function upload(source) {
  if (!source) return '';
  return fs.existsSync(path.join(SEED_DIR, source)) ? path.basename(source) : '';
}

async function uploadImages() {
  const minio = new MinioClient({
    endPoint: process.env.MINIO_ENDPOINT || '127.0.0.1',
    port: Number(process.env.MINIO_PORT || 9000),
    useSSL: process.env.MINIO_USE_SSL === 'true',
    accessKey: process.env.MINIO_ACCESS_KEY || 'mathware',
    secretKey: process.env.MINIO_SECRET_KEY || 'mathware-minio',
  });
  const bucket = process.env.MINIO_BUCKET || 'mathware-images';
  if (!(await minio.bucketExists(bucket))) await minio.makeBucket(bucket);
  const dir = path.join(SEED_DIR, 'images');
  const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
  const files = fs.readdirSync(dir).filter((file) => types[path.extname(file).toLowerCase()]);
  for (const file of files) {
    await minio.fPutObject(bucket, file, path.join(dir, file), {
      'Content-Type': types[path.extname(file).toLowerCase()],
    });
  }
  console.log(`images: ${files.length}`);
}

/** The fields of copyQuestion() in src/question/exam-copy.ts. */
function legacyCopy(doc) {
  const both = (value) => (typeof value === 'string' ? value : { en: value?.en ?? '', ar: value?.ar ?? '' });
  const key = {};
  if (doc.kind && doc.kind !== 'choice') {
    for (const field of ['kind', 'expected', 'tolerance', 'rows', 'columns', 'entries', 'rejected']) if (doc[field] != null) key[field] = doc[field];
  }
  return {
    ...key, id: doc._id.toHexString(), question: both(doc.question), options: doc.options ?? [], optionsAr: doc.optionsAr ?? [],
    answer: doc.answer ?? [], explanation: both(doc.explanation), XP: doc.XP ?? 0, lessonId: doc.lessonId ?? null,
  };
}

async function replaceAll(db, name, items) {
  await db.collection(name).deleteMany({});
  if (items.length === 0) {
    console.log(`${name}: 0`);
    return;
  }
  await db.collection(name).insertMany(items);
  console.log(`${name}: ${items.length}`);
}

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@mathware.local').trim();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim();

  const host = process.env.DATABASE_HOST || '127.0.0.1';
  const port = process.env.DATABASE_PORT || 27017;
  const auth = process.env.DATABASE_USER
    ? `${encodeURIComponent(process.env.DATABASE_USER)}:${encodeURIComponent(process.env.DATABASE_PASSWORD || '')}@`
    : '';
  const authQuery = process.env.DATABASE_USER ? '/?authSource=admin' : '';
  const client = new MongoClient(`mongodb://${auth}${host}:${port}${authQuery}`);
  await client.connect();
  const db = client.db('Mathware');

  const users = db.collection('users');
  const existing = await users.find({}, { projection: { username: 1, email: 1, role: 1 } }).toArray();
  const isConfigured = (user) => user.email === adminEmail || user.username === adminUsername;

  // Sample accounts from the earlier seed carry a derived id and an example.com address.
  const samples = existing.filter(
    (user) =>
      user.email !== adminEmail &&
      /@example\.com$/i.test(user.email ?? '') &&
      idFor('user', user.username ?? '').equals(user._id),
  );
  const kept = existing.filter((user) => !samples.includes(user));
  const matches = kept.filter(isConfigured);
  if (matches.length > 1 || matches.some((user) => user.role !== 'admin')) {
    throw new Error(
      `ADMIN_EMAIL or ADMIN_USERNAME is already used by another account (${matches
        .map((user) => user.username)
        .join(', ')}). Choose another one in backend/.env.`,
    );
  }

  // An existing admin keeps the password already stored. A new admin still needs one.
  const passwordReady = Boolean(adminPassword && adminPassword.length >= 8 && adminPassword.length <= 72);
  if (matches.length === 0 && !passwordReady) {
    await client.close();
    throw new Error('Set ADMIN_PASSWORD in backend/.env to 8-72 characters before seeding.');
  }

  await uploadImages();
  if (samples.length) await users.deleteMany({ _id: { $in: samples.map((user) => user._id) } });

  const keptExistingAdmin = matches.length === 1;
  if (keptExistingAdmin) {
    console.log(`users: existing admin ${adminEmail} left unchanged, ${await users.countDocuments()} account(s) in total`);
  } else {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(adminPassword, salt);
    const credentials = { username: adminUsername, email: adminEmail, password: hash, salt, role: 'admin' };
    await users.insertOne({
    ...credentials,
    _id: kept.some((user) => user._id.equals(idFor('user', adminUsername)))
      ? new ObjectId()
      : idFor('user', adminUsername),
      phoneNumber: '',
      name: { en: 'Admin', ar: 'المشرف' },
      surname: { en: '', ar: '' },
      bio: { en: '', ar: '' },
      country: '',
      city: '',
      profileImage: '',
      coverImage: '',
      XP: 0,
      streak: 0,
      followersCount: 0,
      followeeCount: 0,
      lastSeen: new Date(),
      type: 'male',
      specialization: null,
      awardedChapters: [],
    });
    console.log(`users: admin ${adminEmail} is ready, ${await users.countDocuments()} account(s) in total`);
  }

  const catalog = read('courses.json').map((course) =>
    course.id === courseSeed.id
      ? {
          ...course,
          title: courseSeed.title,
          description: courseSeed.description,
          detailedDescription: courseSeed.detailedDescription,
          showcaseNotice: courseSeed.showcaseNotice,
          image: courseSeed.image,
          tags: courseSeed.tags,
        }
      : course,
  );
  const courseKeys = new Set(catalog.map((course) => course.id));
  const courseRefs = (keys) => (keys || []).filter((key) => courseKeys.has(key)).map((key) => ref('course', key));

  const courseId = ref('course', courseSeed.id);
  const chapters = [];
  const lessons = [];
  const questions = [];

  courseSeed.modules.forEach((module, moduleIndex) => {
    const chapterId = ref('chapter', module.key);
    const lessonIds = module.lessons.map((lesson, lessonIndex) => {
      const lessonId = ref('lesson', lesson.key);
      lessons.push({
        _id: idFor('lesson', lesson.key),
        title: lesson.title,
        content: lesson.content,
        video: '',
        sortNumber: lessonIndex + 1,
        duration: lesson.duration,
        type: 'reading',
        XP: 0,
        practice: lesson.practice,
      });
      return lessonId;
    });
    const questionIds = module.questions.map((question, questionIndex) => {
      const key = `${module.key}:${question.seedKey ?? questionIndex}`;
      const { kind, expected, tolerance, rows, columns, entries } = question;
      questions.push({
        _id: idFor('question', key),
        question: question.question,
        ...(kind ? Object.fromEntries(Object.entries({ kind, expected, tolerance, rows, columns, entries }).filter(([, v]) => v !== undefined)) : {}),
        options: question.options,
        optionsAr: question.optionsAr,
        answer: question.answer.map((index) => question.options[index]),
        explanation: question.explanation,
        XP: question.XP,
        chapterId,
        courseId,
        ...(question.lesson ? { lessonId: ref('lesson', question.lesson) } : {}),
      });
      return ref('question', key);
    });
    chapters.push({
      _id: idFor('chapter', module.key),
      title: module.title,
      description: module.description,
      quizDuration: module.quizDuration,
      quizXP: module.quizXP,
      ...(module.quizLength ? { quizLength: module.quizLength } : {}),
      ...(module.shuffleChoices ? { shuffleChoices: true } : {}),
      sortNumber: moduleIndex + 1,
      quizQuestions: questionIds,
      lessons: lessonIds,
      courseId,
    });
  });

  const tagCounts = new Map();
  const courseTags = [];
  for (const course of catalog) {
    for (const tag of course.tags || []) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      courseTags.push({
        _id: idFor('course-tag', `${course.id}|${tag}`),
        courseId: ref('course', course.id),
        tagId: ref('tag', tag),
      });
    }
  }
  const tags = [...tagCounts].map(([tag, counter]) => ({
    _id: idFor('tag', tag),
    title: text(tag),
    counter,
  }));

  const userIds = (await users.find({}, { projection: { _id: 1 } }).toArray()).map((user) => user._id.toHexString());
  const chapterIds = chapters.map((chapter) => chapter._id.toHexString());
  const previous = await db.collection('courses').findOne({ _id: idFor('course', courseSeed.id) });
  const previousIds = previous?.chapters ?? [];
  // Progress belongs to these modules, in whatever order; without any of them it came from other content.
  const sameModules = previousIds.some((id) => chapterIds.includes(id));
  const prune = async (name, filter) => {
    await db.collection(name).deleteMany({ $nor: [filter] });
    return db.collection(name).find({}).toArray();
  };
  const seededIds = catalog.map((course) => ref('course', course.id));
  const onSeeded = { userId: { $in: userIds }, courseId: { $in: seededIds } };
  const onCourse = { userId: { $in: userIds }, courseId };
  const progress = sameModules ? onCourse : { _id: { $in: [] } };
  const enrollments = await prune('users-enrolled-courses', progress);
  await prune('users-passed-courses', progress);
  await prune('users-bookmarked-courses', onSeeded);
  const ratings = await prune('course-ratings', onSeeded);
  await prune('last-month-activity', { userId: { $in: userIds } });
  const follows = await prune('followers', { follower: { $in: userIds }, followee: { $in: userIds } });
  for (const id of userIds) {
    await users.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          followersCount: follows.filter((follow) => follow.followee === id).length,
          followeeCount: follows.filter((follow) => follow.follower === id).length,
        },
      },
    );
  }
  const legacy = new Map();
  const keptCopy = async (chapterId) => {
    if (!legacy.has(chapterId)) {
      const old = await db.collection('chapters').findOne({ _id: new ObjectId(chapterId) });
      const next = chapters.find((chapter) => chapter._id.toHexString() === chapterId);
      const bank = old?.quizQuestions ?? [];
      let copies = null;
      if (next && bank.some((id, i) => next.quizQuestions[i] !== id)) {
        const docs = await db.collection('questions').find({ _id: { $in: bank.map((id) => new ObjectId(id)) } }).toArray();
        copies = bank.flatMap((id) => docs.filter((doc) => doc._id.toHexString() === id)).map(legacyCopy);
      }
      legacy.set(chapterId, copies);
    }
    return legacy.get(chapterId);
  };
  for (const enrollment of enrollments) {
    // Hand-added modules and lessons are gone and the seeded order is back.
    const changes = reseededProgress(enrollment, chapters, previousIds);
    // Attempts from before copies were stored keep the questions they asked.
    const attempts = [['exam', enrollment.exam], ...Object.entries(enrollment.examReviews ?? {}).map(([id, review]) => [`examReviews.${id}`, review])];
    for (const [where, attempt] of attempts) {
      if (!attempt?.chapterId || attempt.questions || (where === 'exam' && changes.exam === null)) continue;
      if (!chapterIds.includes(attempt.chapterId)) continue;
      const copies = (await keptCopy(attempt.chapterId))?.slice(0, (attempt.answers ?? []).length);
      if (copies?.length) changes[`${where}.questions`] = copies;
    }
    await db.collection('users-enrolled-courses').updateOne({ _id: enrollment._id }, { $set: changes });
  }
  console.log(`users-enrolled-courses: ${enrollments.length} kept`);

  // Draft edits, schedules, counted retakes and statistics belong to the content being replaced.
  for (const name of ['releases', 'module-edits', 'exam-attempts', 'question-stats']) await replaceAll(db, name, []);

  await replaceAll(
    db,
    'courses',
    catalog.map((course) => {
      const id = ref('course', course.id);
      const courseRatings = ratings.filter((rating) => rating.courseId === id);
      const ratingsSum = courseRatings.reduce((sum, rating) => sum + (rating.rating ?? 0), 0);
      return {
        _id: idFor('course', course.id),
        title: course.title,
        description: course.description,
        detailedDescription: course.detailedDescription,
        ...showcaseFields(course),
        image: upload(course.image),
        enrollmentCount: course.id === courseSeed.id ? enrollments.length : 0,
        ratingsCount: courseRatings.length,
        ratingsSum,
        ratingsTotalNumber: courseRatings.length,
        averageRate: courseRatings.length ? ratingsSum / courseRatings.length : 0,
        prerequisites: courseRefs(course.prerequisites),
        postrequisites: courseRefs(course.postrequisites),
        chapters: course.id === courseSeed.id ? chapters.map((chapter) => chapter._id.toHexString()) : [],
        published: true,
      };
    }),
  );
  await replaceAll(db, 'chapters', chapters);
  await replaceAll(db, 'lessons', lessons);
  await replaceAll(db, 'questions', questions);
  await replaceAll(db, 'tags', tags);
  await replaceAll(db, 'courses-tags', courseTags);

  const equations = read('math-equations.json');
  await replaceAll(
    db,
    'math-equations',
    equations.map((equation) => ({
      _id: idFor('equation', equation.id),
      title: text(equation.title),
      equation: equation.equation,
      description: text(equation.description),
      discoverer: text(equation.discoverer),
      relatedCourses: courseRefs(equation['related-courses']),
      level: equation.level,
    })),
  );

  const tracks = read('learning-tracks.json');
  const trackIds = tracks.map((track) => ref('learning-track', track.id));
  await users.updateMany(
    { specialization: { $nin: [null, '', ...trackIds] } },
    { $set: { specialization: null } },
  );
  const specialists = (await users.find({ specialization: { $in: trackIds } }).toArray()).map(
    (user) => user.specialization,
  );
  const trackNotice = showcaseFields({
    id: 'learning-track',
    showcaseNotice: courseSeed.showcaseNotice,
  });
  await replaceAll(
    db,
    'learning-tracks',
    tracks.map((track) => ({
      _id: idFor('learning-track', track.id),
      title: text(track.title),
      description: text(track.description),
      detailedDescription: text(track['detailed-description']),
      ...trackNotice,
      image: upload(track.image),
      averageRate: 0,
      ratingsCount: 0,
      specializedCount: specialists.filter((id) => id === ref('learning-track', track.id)).length,
      tags: (track.tags || []).map(text),
      courses: courseRefs(track.courses),
    })),
  );

  const routes = read('pages.json');
  await replaceAll(
    db,
    'pages',
    ['about', 'contact-us', 'help', 'references'].map((slug) => ({
      _id: idFor('page', slug),
      slug,
      content: { en: routes[slug].en, ar: routes[slug].ar },
    })),
  );

  await client.close();
  console.log(
    keptExistingAdmin
      ? `Seeded. Existing admin ${adminEmail} keeps its current password.`
      : `Seeded. Sign in as ${adminEmail} with the ADMIN_PASSWORD from backend/.env.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
