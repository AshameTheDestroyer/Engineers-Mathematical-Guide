/* Seeds the local MongoDB database with one published course and one admin account. */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { MongoClient, ObjectId } = require('mongodb');
const { Client: MinioClient } = require('minio');

const PUBLIC_DIR = path.resolve(__dirname, '../../frontend/public');
const DATA_DIR = path.join(PUBLIC_DIR, 'data');
const courseSeed = require('../seed/linear-algebra');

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
  return fs.existsSync(path.join(PUBLIC_DIR, source)) ? path.basename(source) : '';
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
  const dir = path.join(PUBLIC_DIR, 'images');
  const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
  const files = fs.readdirSync(dir).filter((file) => types[path.extname(file).toLowerCase()]);
  for (const file of files) {
    await minio.fPutObject(bucket, file, path.join(dir, file), {
      'Content-Type': types[path.extname(file).toLowerCase()],
    });
  }
  console.log(`images: ${files.length}`);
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
  // Same rule as src/utils/password-policy.ts.
  if (!adminPassword || adminPassword.length < 8 || adminPassword.length > 72) {
    throw new Error('Set ADMIN_PASSWORD in backend/.env to 8-72 characters before seeding.');
  }

  const host = process.env.DATABASE_HOST || '127.0.0.1';
  const port = process.env.DATABASE_PORT || 27017;
  const auth = process.env.DATABASE_USER
    ? `${encodeURIComponent(process.env.DATABASE_USER)}:${encodeURIComponent(process.env.DATABASE_PASSWORD || '')}@`
    : '';
  const client = new MongoClient(`mongodb://${auth}${host}:${port}`);
  await client.connect();
  const db = client.db('Mathware');
  await uploadImages();

  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(adminPassword, salt);
  const adminId = idFor('user', adminUsername);

  await db.collection('users').deleteMany({
    $or: [{ email: /@example\.com$/i }, { username: adminUsername }, { role: 'admin' }],
  });
  await db.collection('users').insertOne({
    _id: adminId,
    username: adminUsername,
    email: adminEmail,
    password: hash,
    salt,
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
    role: 'admin',
    specialization: null,
    awardedChapters: [],
  });
  console.log('users: 1 admin');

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
        practiceQuestion: lesson.practice.question,
        practiceOptions: lesson.practice.options,
        practiceOptionsAr: lesson.practice.optionsAr,
        practiceAnswer: lesson.practice.answer,
        practiceExplanation: lesson.practice.explanation,
      });
      return lessonId;
    });
    const questionIds = module.questions.map((question, questionIndex) => {
      const key = `${module.key}:${questionIndex}`;
      questions.push({
        _id: idFor('question', key),
        question: question.question,
        options: question.options,
        optionsAr: question.optionsAr,
        answer: question.answer.map((index) => question.options[index]),
        explanation: question.explanation,
        XP: question.XP,
        chapterId,
        courseId,
      });
      return ref('question', key);
    });
    chapters.push({
      _id: idFor('chapter', module.key),
      title: module.title,
      description: module.description,
      quizDuration: module.quizDuration,
      quizXP: module.quizXP,
      sortNumber: moduleIndex + 1,
      quizQuestions: questionIds,
      lessons: lessonIds,
      courseId,
    });
  });

  const tags = courseSeed.tags.map((tag) => ({
    _id: idFor('tag', tag),
    title: text(tag),
    counter: 1,
  }));
  const courseTags = courseSeed.tags.map((tag) => ({
    _id: idFor('course-tag', `${courseSeed.id}|${tag}`),
    courseId,
    tagId: ref('tag', tag),
  }));

  await replaceAll(db, 'courses', [
    {
      _id: idFor('course', courseSeed.id),
      title: courseSeed.title,
      description: courseSeed.description,
      detailedDescription: courseSeed.detailedDescription,
      image: upload(courseSeed.image),
      enrollmentCount: 0,
      ratingsCount: 0,
      ratingsSum: 0,
      ratingsTotalNumber: 0,
      averageRate: 0,
      prerequisites: [],
      postrequisites: [],
      chapters: chapters.map((chapter) => chapter._id.toHexString()),
      published: true,
    },
  ]);
  await replaceAll(db, 'chapters', chapters);
  await replaceAll(db, 'lessons', lessons);
  await replaceAll(db, 'questions', questions);
  await replaceAll(db, 'tags', tags);
  await replaceAll(db, 'courses-tags', courseTags);
  await replaceAll(db, 'users-enrolled-courses', []);
  await replaceAll(db, 'users-bookmarked-courses', []);
  await replaceAll(db, 'users-passed-courses', []);
  await replaceAll(db, 'followers', []);
  await replaceAll(db, 'last-month-activity', []);

  const equations = read('detailed_math_equations.dummy.json');
  await replaceAll(
    db,
    'math-equations',
    equations.map((equation) => ({
      _id: idFor('equation', equation.id),
      title: text(equation.title),
      equation: equation.equation,
      description: text(equation.description),
      discoverer: text(equation.discoverer),
      relatedCourses: (equation['related-courses'] || [])
        .filter((key) => key === courseSeed.id)
        .map((key) => ref('course', key)),
      level: equation.level,
    })),
  );

  const tracks = read('detailed_learning_tracks.dummy.json');
  await replaceAll(
    db,
    'learning-tracks',
    tracks.map((track) => ({
      _id: idFor('learning-track', track.id),
      title: text(track.title),
      description: text(track.description),
      detailedDescription: text(track['detailed-description']),
      image: upload(track.image),
      averageRate: 0,
      ratingsCount: 0,
      specializedCount: 0,
      tags: (track.tags || []).map(text),
      courses: (track.courses || [])
        .filter((key) => key === courseSeed.id)
        .map((key) => ref('course', key)),
    })),
  );

  const routes = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'localization/routes.json'), 'utf8'));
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
  console.log(`Seeded. Sign in as ${adminEmail} with the ADMIN_PASSWORD from backend/.env.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
