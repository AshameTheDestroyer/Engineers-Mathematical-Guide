/* Seeds the local MongoDB database from frontend/public/data. */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { MongoClient, ObjectId } = require('mongodb');
const { Client: MinioClient } = require('minio');

const PUBLIC_DIR = path.resolve(__dirname, '../../frontend/public');
const DATA_DIR = path.join(PUBLIC_DIR, 'data');

const read = (file) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
// Arabic terms taken from the repository's existing bilingual copy.
const glossary = require('./arabic-glossary.json');
const arabic = (en) => glossary[(en ?? '').trim().toLowerCase()] ?? '';
const text = (en) => ({ en: en ?? '', ar: arabic(en) });

// A formula with no words reads the same in both languages.
const isFormula = (value) =>
  !/[A-Za-z]/.test(value.replace(/\$[^$]*\$/g, '')) && !/\\text\{/.test(value);
const optionAr = (option) => arabic(option) || (isFormula(option) ? option : '');

// Deterministic ids keep links stable across reseeds. The frontend mirrors this
// in src/services/Backend.ts so older slug links still resolve.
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

async function main() {
  const host = process.env.DATABASE_HOST || '127.0.0.1';
  const port = process.env.DATABASE_PORT || 27017;
  const auth = process.env.DATABASE_USER
    ? `${encodeURIComponent(process.env.DATABASE_USER)}:${encodeURIComponent(process.env.DATABASE_PASSWORD || '')}@`
    : '';
  const client = new MongoClient(`mongodb://${auth}${host}:${port}`);
  await client.connect();
  const db = client.db('Mathware');
  await uploadImages();

  const courses = read('detailed_courses.dummy.json');
  const modules = new Map(read('modules.dummy.json').map((m) => [m.id, m]));
  const users = read('detailed_users.dummy.json');
  const enrollments = read('enrollments.dummy.json');
  const equations = read('detailed_math_equations.dummy.json');
  const tracks = read('detailed_learning_tracks.dummy.json');
  const trackKeys = new Set(tracks.map((t) => t.id));

  const courseKeys = new Set(courses.map((c) => c.id));
  const userKeys = new Set(users.map((u) => u.username));
  const courseRefs = (keys) => (keys || []).filter((k) => courseKeys.has(k)).map((k) => ref('course', k));

  const docs = {
    users: [],
    courses: [],
    chapters: [],
    lessons: [],
    questions: [],
    tags: [],
    'courses-tags': [],
    'math-equations': [],
    'learning-tracks': [],
    followers: [],
    'users-enrolled-courses': [],
    'users-bookmarked-courses': [],
    'users-passed-courses': [],
    'last-month-activity': [],
    pages: [],
  };

  const password = process.env.SEED_PASSWORD || 'mathware123';
  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(password, salt);

  const follows = new Set();
  for (const user of users) {
    for (const other of user.followees || []) if (userKeys.has(other)) follows.add(`${user.username}|${other}`);
    for (const other of user.followers || []) if (userKeys.has(other)) follows.add(`${other}|${user.username}`);
  }
  const followPairs = [...follows].map((pair) => pair.split('|'));
  for (const [follower, followee] of followPairs) {
    docs.followers.push({
      _id: idFor('follow', `${follower}|${followee}`),
      follower: ref('user', follower),
      followee: ref('user', followee),
    });
  }

  for (const user of users) {
    docs.users.push({
      _id: idFor('user', user.username),
      username: user.username,
      email: user.email,
      password: hash,
      salt,
      phoneNumber: user['phone-number'],
      name: text(user.name),
      surname: text(user.surname),
      bio: text(user.biography),
      country: user.country,
      city: user.city || '',
      profileImage: upload(user.avatar),
      coverImage: upload(user.banner),
      XP: user.xp || 0,
      streak: user['day-streak'] || 0,
      followersCount: followPairs.filter(([, to]) => to === user.username).length,
      followeeCount: followPairs.filter(([from]) => from === user.username).length,
      lastSeen: new Date(),
      type: user.gender,
      role: user.role === 'admin' ? 'admin' : 'user',
      specialization: trackKeys.has(user.specialization)
        ? ref('learning-track', user.specialization)
        : null,
    });
  }

  for (const user of users) {
    if (user['day-streak'] > 0) {
      docs['last-month-activity'].push({
        _id: idFor('activity', user.username),
        userId: ref('user', user.username),
        XP: 0,
        date: new Date(),
      });
    }
  }

  const tagCounts = new Map();
  const passed = new Map();
  const chapterCounts = new Map();

  for (const course of courses) {
    const courseId = ref('course', course.id);
    const lessonFile = `lessons/${course.id.replace(/-/g, '_')}_lessons.dummy.json`;
    const lessons = fs.existsSync(path.join(DATA_DIR, lessonFile)) ? read(lessonFile) : [];
    const chapterIds = [];

    course.modules.forEach((moduleKey, index) => {
      const module = modules.get(moduleKey);
      if (!module) return;
      const chapterId = ref('chapter', moduleKey);
      chapterIds.push(chapterId);
      const moduleLessons = lessons.filter((l) => l.id.replace(/-\d+$/, '') === moduleKey);
      const exam = moduleLessons.find((l) => l.type === 'examination');
      const lessonIds = [];

      moduleLessons
        .filter((l) => l.type !== 'examination')
        .forEach((lesson, i) => {
          const readingFile = path.join(DATA_DIR, 'lessons/reading', `${lesson.id}.json`);
          const content = fs.existsSync(readingFile)
            ? JSON.stringify(JSON.parse(fs.readFileSync(readingFile, 'utf8')))
            : '';
          lessonIds.push(ref('lesson', lesson.id));
          docs.lessons.push({
            _id: idFor('lesson', lesson.id),
            title: text(lesson.title),
            content: text(content),
            video: lesson.url || '',
            sortNumber: i + 1,
            duration: lesson.duration ?? lesson['estimated-reading-time'] ?? 0,
            type: lesson.type,
            XP: 0,
          });
        });

      const questionIds = (exam?.questions || []).map((q, i) => {
        const key = `${moduleKey}:${i}`;
        const answers = q.type === 'select' ? q.answers : [q.answer];
        docs.questions.push({
          _id: idFor('question', key),
          question: text(q.title),
          options: q.options,
          optionsAr: q.options.map(optionAr),
          answer: answers.map((a) => q.options[a]),
          XP: q.points,
          chapterId,
          courseId,
        });
        return ref('question', key);
      });

      docs.chapters.push({
        _id: idFor('chapter', moduleKey),
        title: text(module.title),
        description: text(module.description),
        quizDuration: exam?.time ?? 0,
        quizXP: exam ? course['exam-xp'] : 0,
        sortNumber: index + 1,
        quizQuestions: questionIds,
        lessons: lessonIds,
        courseId,
      });
      chapterCounts.set(moduleKey, lessonIds.length + (exam ? 1 : 0));
    });

    docs.courses.push({
      _id: idFor('course', course.id),
      title: text(course.title),
      description: text(course.description),
      detailedDescription: text(course['detailed-description']),
      image: upload(course.image),
      enrollmentCount: course['enrollment-count'],
      ratingsCount: course['rating-count'],
      ratingsSum: course.rating * course['rating-count'],
      ratingsTotalNumber: course['rating-count'],
      averageRate: course.rating,
      prerequisites: courseRefs(course.prerequisites),
      postrequisites: courseRefs(course.postrequisites),
      chapters: chapterIds,
    });

    for (const tag of course.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      docs['courses-tags'].push({
        _id: idFor('course-tag', `${course.id}|${tag}`),
        courseId,
        tagId: ref('tag', tag),
      });
    }

    for (const student of course['top-10-students'] || []) {
      if (userKeys.has(student.username)) passed.set(`${student.username}|${course.id}`, student.grade);
    }
  }

  for (const [tag, counter] of tagCounts) {
    docs.tags.push({ _id: idFor('tag', tag), title: text(tag), counter });
  }

  for (const user of users) {
    for (const key of user['finished-courses'] || []) {
      if (courseKeys.has(key) && !passed.has(`${user.username}|${key}`)) passed.set(`${user.username}|${key}`, 80);
    }
    for (const key of user['bookmarked-courses'] || []) {
      if (!courseKeys.has(key)) continue;
      docs['users-bookmarked-courses'].push({
        _id: idFor('bookmark', `${user.username}|${key}`),
        userId: ref('user', user.username),
        courseId: ref('course', key),
      });
    }

    const enrolled = new Set(user['enrolled-courses'] || []);
    for (const e of enrollments) if (e.username === user.username) enrolled.add(e.course);
    for (const key of enrolled) {
      if (!courseKeys.has(key)) continue;
      const sample = enrollments.find((e) => e.username === user.username && e.course === key);
      const course = courses.find((c) => c.id === key);
      let chapterNum = 1;
      let lessonNum = 1;
      let finished = 0;
      if (sample) {
        const last = sample.progress[sample.progress.length - 1];
        chapterNum = Math.max(1, course.modules.indexOf(last.module) + 1);
        lessonNum = last['finished-lessons'] + 1;
        finished = sample.progress.reduce((sum, p) => sum + p['finished-lessons'], 0);
      }
      const total = course.modules.reduce((sum, m) => sum + (chapterCounts.get(m) || 0), 0);
      const current = chapterCounts.get(course.modules[chapterNum - 1]) || 0;
      docs['users-enrolled-courses'].push({
        _id: idFor('enrollment', `${user.username}|${key}`),
        userId: ref('user', user.username),
        courseId: ref('course', key),
        chapterNum,
        lessonNum,
        canDoExam: current > 0 && lessonNum === current,
        progress: total ? Math.round((finished / total) * 100) : 0,
        lastStudied: new Date(),
        grades: Object.fromEntries(
          (sample?.progress || []).filter((p) => p.grade != null).map((p) => [ref('chapter', p.module), p.grade]),
        ),
      });
    }
  }

  for (const user of docs.users) {
    user.awardedChapters = docs['users-enrolled-courses']
      .filter((e) => e.userId === user._id.toHexString())
      .flatMap((e) => Object.keys(e.grades));
  }

  docs['last-month-activity'].forEach((activity, i) => {
    const user = docs.users.find((u) => u._id.toHexString() === activity.userId);
    const chapterKey = user.awardedChapters.at(-1);
    const chapter = chapterKey && docs.chapters.find((c) => c._id.toHexString() === chapterKey);
    if (chapter) {
      activity.chapterId = chapterKey;
      activity.XP = chapter.quizXP;
    }
    activity.date = new Date(Date.now() - i * 37 * 60 * 1000);
  });

  for (const [key, grade] of passed) {
    const [username, courseKey] = key.split('|');
    docs['users-passed-courses'].push({
      _id: idFor('passed', key),
      userId: ref('user', username),
      courseId: ref('course', courseKey),
      grade,
      gradedDate: new Date(),
      certificateLink: '',
    });
  }

  for (const equation of equations) {
    docs['math-equations'].push({
      _id: idFor('equation', equation.id),
      title: text(equation.title),
      equation: equation.equation,
      description: text(equation.description),
      discoverer: text(equation.discoverer),
      relatedCourses: courseRefs(equation['related-courses']),
      level: equation.level,
    });
  }

  for (const track of tracks) {
    docs['learning-tracks'].push({
      _id: idFor('learning-track', track.id),
      title: text(track.title),
      description: text(track.description),
      detailedDescription: text(track['detailed-description']),
      image: upload(track.image),
      averageRate: track.rating || 0,
      ratingsCount: track['rating-count'] || 0,
      specializedCount: track['specialized-count'] || 0,
      tags: (track.tags || []).map(text),
      courses: courseRefs(track.courses),
    });
  }

  const routes = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'localization/routes.json'), 'utf8'));
  for (const slug of ['about', 'contact-us', 'help', 'references']) {
    docs.pages.push({ _id: idFor('page', slug), slug, content: { en: routes[slug].en, ar: routes[slug].ar } });
  }
  await db.collection('pages').deleteMany({});

  for (const [collection, items] of Object.entries(docs)) {
    if (items.length === 0) continue;
    await db.collection(collection).bulkWrite(
      items.map((doc) => ({
        replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true },
      })),
    );
    console.log(`${collection}: ${items.length}`);
  }

  await client.close();
  console.log(`Seeded. Sample accounts sign in with their example.com email and password "${password}".`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
