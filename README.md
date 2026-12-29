# 📚 Mathware - Engineers' Mathematical Guide

### 🚀 Welcome to Mathware: The Ultimate Math Companion for Engineers!
Are you an engineering student or professional looking to sharpen your math skills? Meet Mathware, the revolutionary app designed specifically to help engineers master the mathematical foundations they need to excel in their careers.

### Why Mathware?
Mathematics is the backbone of engineering, and Mathware is here to ensure you have the tools and knowledge to tackle even the most complex problems. Whether you're solving differential equations, mastering calculus, or working on advanced linear algebra, Mathware makes learning mathematics intuitive, efficient, and enjoyable.

### Who is Mathware Made for?
* <b>Engineering Students</b>: Strengthen your math foundation and ace your exams.
* <b>Professional Engineers</b>: Refresh your skills or dive deeper into advanced topics.
* <b>Lifelong Learners</b>: Anyone passionate about math and engineering will find value in Mathware’s comprehensive resources.

🌟 Because Mathematics is the Language of Innovation. 🌟

### Running locally

Start a local MongoDB server on `127.0.0.1:27017` and a local MinIO server, then run the backend and the frontend.

#### MinIO image storage

Mathware stores and serves its images from a local MinIO server. Download the `minio` binary for your system from the [MinIO releases](https://github.com/minio/minio/releases/tag/RELEASE.2025-09-07T16-13-09Z), or build it with Go:

```bash
go install github.com/minio/minio@RELEASE.2025-09-07T16-13-09Z
```

Then start the server:

```bash
MINIO_ROOT_USER=mathware MINIO_ROOT_PASSWORD=mathware-minio \
  minio server ./minio-data --address 127.0.0.1:9000 --console-address 127.0.0.1:9001
```

The `MINIO_*` values in `backend/.env` must match these credentials. `npm run seed` creates the `mathware-images` bucket and uploads the images from `backend/seed/images`. The MinIO console is at http://127.0.0.1:9001.

#### Backend and frontend

```bash
# Backend (http://localhost:5000, API docs at /api)
cd backend
npm install
cp .env.example .env   # set JWT_SECRET to a long random string
npm run seed           # loads the showcase catalog, Linear Algebra lessons, and an admin into MongoDB, and images into MinIO
npm run start:dev

# Frontend (http://localhost:5173/Engineers-Mathematical-Guide/)
cd frontend
npm install
cp .env.example .env
npm run dev
```

`npm run seed` creates one local admin from `ADMIN_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` in `backend/.env`. The default email is `admin@mathware.local`. Set `ADMIN_PASSWORD` yourself before seeding. Like every password in the app, it must be 8 to 72 characters long. Students create their own accounts. While `MAIL_HOST` is empty, password-reset links are printed in the backend log.

All seeded content lives in `backend/seed`: the Linear Algebra lessons in `linear-algebra.js` with extra practice in `more-practice.js` and `typed-practice.js`, an exam bank in `exam-bank.js`, and vector, matrix, expression and generated-number answers in `rich-answers.js`, and the earlier course catalog, equations, learning tracks, and pages in `data/`. The frontend holds none of it. Every seeded course and specialization is showcase content: its `showcaseNotice` tells students that it is sample material, and an admin can reword a course notice in the dashboard. Catalog courses other than Linear Algebra are listed as locked demos with no lessons. Running `npm run seed` again resets all course content, equations, learning tracks, and pages to those files, removes any courses added by hand, and resets the admin's password to `ADMIN_PASSWORD`. Other accounts are kept, along with their XP and their enrollment, progress, bookmarks, and ratings in the seeded courses.

#### After upgrading

After upgrading Mathware, run `npm run seed` again in `backend`. A database that was seeded earlier keeps its old content until then, so it lacks newly seeded material such as the showcase notice, newer practice problems, lesson links, the exam bank and the newer answer types. Reseeding keeps accounts, XP and progress in the seeded course, but it replaces all course content as described above, including courses and edits made by hand. It also clears draft edits, scheduled releases, counted exam attempts and statistics.

<hr />

# 📚 دَلِيلُ المُهَنْدِسِينَ فِي الرِّيَاضِيَّات - Mathware

### 🚀 مَرْحَبًا بِكَ فِي Mathware: رَفِيقُكَ المِثَالِي لِتَعَلُّمِ الرِّيَاضِيَّاتِ لِلْمُهَنْدِسِينَ!
هَل أنتَ طالبُ هَندسةٍ أو مُهندِسٌ مُحترفٌ وتَسعى لِتطويرِ مَهاراتِكَ في الرّياضيّات؟ تَعرَّفْ على Mathware، التّطبيقُ المُبتَكَرُ الّذي صُمِّمَ خِصِّيصاً لِمُساعدةِ المُهندِسينَ على إتقانِ الأُسُسِ الرّياضيّةِ الّتي يَحتاجونَها لِلتّفوُّقِ في حَياتِهم المِهنيّة.

### لِمَاذَا Mathware؟
الرّياضيّاتُ هِي أساسُ الهَندسةِ، وتَطبيقُ Mathware هُنا لِيَضمنَ لَك الحُصولَ على الأدواتِ والمَعرفةِ المَطلوبةِ لِمُواجهةِ أصعَبِ المَسائل. سَواءً كُنتَ تَحلُّ المُعادلاتِ التّفاضليّةِ، أو تَستَكشِفُ عالمَ التّفاضُلِ والتّكامُلِ، أو تَعملُ في الجَبرِ الخطّيِّ المُتقدّم، فَيَجعلُ Mathware تَعلُّمَ الرّياضيّاتِ أسهلَ وأكثرَ مُتعةً.

### لِمَنْ صُمِّمَ Mathware؟
* <b>طُلّابُ الهَندسة</b>: لِتَعزيزِ قاعِدتكَ الرّياضيّةِ وتَحقيقِ التّفوّقِ الأكاديميّ.
* <b>المُهندِسونَ المُحترفون</b>: لِتَجديدِ مَهاراتكَ أو الغَوصِ في مَواضيعَ مُتقدّمة.
* <b>عُشّاقُ التَّعلُّم</b>: أيُّ شَخصٍ يُحبُّ الرّياضيّاتِ والهَندسةَ سَيَجِدُ إفادةً في Mathware ومَصادرهِ الغنيّةِ بِالمَعلوماتِ.

🌟 لِأَنَّ ٱلرِّيَاضِيَّاتَ هِيَ لُغَةُ ٱلْإِبْتِكَارِ. 🌟
