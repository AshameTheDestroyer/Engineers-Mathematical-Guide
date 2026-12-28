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

Start a local MongoDB server on `127.0.0.1:27017`, then run the backend and the frontend.

```bash
# Backend (http://localhost:5000, API docs at /api)
cd backend
npm install
cp .env.example .env   # set JWT_SECRET to a long random string
npm run seed           # loads frontend/public/data into MongoDB
npm run start:dev

# Frontend (http://localhost:5173/Engineers-Mathematical-Guide/)
cd frontend
npm install
cp .env.example .env
npm run dev
```

Seeded accounts use the addresses `user1@example.com` and up, with the password from `SEED_PASSWORD`. `user1@example.com` is the admin account. While `MAIL_HOST` is empty, password-reset links are printed in the backend log.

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
