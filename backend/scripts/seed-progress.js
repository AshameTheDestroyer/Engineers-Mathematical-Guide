/** Changes that bring kept progress back inside the reseeded modules, or null when it fits. */
function reseededProgress(enrollment, chapters) {
  const sizes = chapters.map((chapter) => chapter.lessons.length + 1);
  const chapterNum = enrollment.chapterNum ?? 1;
  const size = sizes[chapterNum - 1];
  const stored = enrollment.lessonNum ?? 1;
  if (!size || stored <= size) return null;
  const total = sizes.reduce((sum, n) => sum + n, 0);
  const finished = sizes.slice(0, chapterNum - 1).reduce((sum, n) => sum + n, 0) + size - 1;
  const changes = { lessonNum: size, canDoExam: true, progress: Math.round((finished / total) * 100) };
  const exam = enrollment.exam;
  if (exam && !exam.result && exam.chapterId === chapters[chapterNum - 1]._id.toHexString()) {
    changes['exam.lessonNum'] = size;
  }
  return changes;
}

module.exports = { reseededProgress };
