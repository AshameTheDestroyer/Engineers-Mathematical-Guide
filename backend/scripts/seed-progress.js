/**
 * Moves kept progress onto the reseeded modules. `previous` is the course's module order
 * before reseeding; progress stored without module ids is read against it.
 * Same rules as settle() in src/user-enrolled-courses/progress-fit.ts.
 */
function reseededProgress(enrollment, chapters, previous = chapters.map((chapter) => chapter._id.toHexString())) {
  const ids = chapters.map((chapter) => chapter._id.toHexString());
  const sizes = chapters.map((chapter) => chapter.lessons.length + 1);
  const old = Math.max(1, enrollment.chapterNum ?? 1);
  const stored = enrollment.lessonNum ?? 1;
  const known = Array.isArray(enrollment.completedChapters);
  const before = known ? enrollment.completedChapters : previous.slice(0, old - 1);
  const held = known ? enrollment.currentChapter : previous[old - 1];
  const completedChapters = ids.filter((id) => before.includes(id));
  const exam = enrollment.exam && !enrollment.exam.result ? enrollment.exam : null;

  let index = completedChapters.includes(held) ? -1 : ids.indexOf(held);
  const taking = index >= 0 && exam?.chapterId === held;
  let lessonNum = 1;
  if (index >= 0 && (taking || stored > 1)) lessonNum = taking ? sizes[index] : Math.min(stored, sizes[index]);
  else index = ids.findIndex((id) => !completedChapters.includes(id));

  const total = sizes.reduce((sum, n) => sum + n, 0);
  const finished = sizes.reduce((sum, n, i) => sum + (completedChapters.includes(ids[i]) ? n : 0), 0) + lessonNum - 1;
  const changes = {
    chapterNum: (index < 0 ? ids.length : index) + 1,
    lessonNum,
    completedChapters,
    currentChapter: ids[index] ?? null,
    canDoExam: index >= 0 && lessonNum === sizes[index],
    progress: Math.round((finished / total) * 100),
  };
  if (taking) changes['exam.lessonNum'] = lessonNum;
  else if (exam && !ids.includes(exam.chapterId)) changes.exam = null;
  return changes;
}

module.exports = { reseededProgress };
