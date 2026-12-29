/** A showcase exam bank for one module: each question is linked to the lesson that teaches it. */
const r = String.raw;
const L = (en, ar) => ({ en, ar });
const f = (...formulas) => formulas.map((formula) => `$${formula}$`);
const row = (a, b, c) => `[${a}\\ ${b} \\mid ${c}]`;

const q = (lesson, question, choices, answer, explanation) => ({
  lesson,
  question,
  options: choices.map((c) => (Array.isArray(c) ? c[0] : c)),
  optionsAr: choices.map((c) => (Array.isArray(c) ? c[1] : c)),
  answer: [answer],
  explanation,
  XP: 2,
});

module.exports = {
  'la-systems-and-solutions': {
    quizLength: 4,
    // Lessons of the questions already in the module, in order.
    links: ['la-m1-l1', 'la-m1-l2', 'la-m1-l3', 'la-m1-l4'],
    // Appended, so that attempts made before this bank keep the questions they asked.
    extra: [
      q('la-m1-l1',
        L('Solve $3x + 2y = 31$ together with $2x - 2y = 9$. Which value does $x$ have?', 'حلّ $3x + 2y = 31$ مع $2x - 2y = 9$. ما قيمة $x$؟'),
        f('5', '6', '8', '9'), 2,
        L('Adding the equations gives $5x = 40$, so $x = 8$. Then $y = 3.5$.', 'جمع المعادلتين يعطي $5x = 40$، إذن $x = 8$. وعندئذٍ $y = 3.5$.')),
      q('la-m1-l2',
        L('What shape does the equation $5x - 3y + 2z = 11$ describe in space?', 'ما الشكل الذي تصفه المعادلة $5x - 3y + 2z = 11$ في الفضاء؟'),
        [['A plane', 'مستوٍ'], ['A single point', 'نقطة واحدة'], ['Two crossing lines', 'مستقيمان متقاطعان'], ['A curve', 'منحنى']], 0,
        L('In three unknowns, each linear equation describes a plane.', 'في ثلاثة مجاهيل، كل معادلة خطية تصف مستويًا.')),
      q('la-m1-l3',
        L(`Subtract $3$ times the row $${row(1, 2, 5)}$ from the row $${row(3, 8, 24)}$. What is the new row?`, `اطرح $3$ أمثال الصف $${row(1, 2, 5)}$ من الصف $${row(3, 8, 24)}$. ما الصف الجديد؟`),
        f(row(2, 6, 19), row(0, 6, 19), row(0, 2, 14), row(0, 2, 9)), 3,
        L(r`Three times the first row is $${row(3, 6, 15)}$. Subtracting it leaves $${row(0, 2, 9)}$.`, r`ثلاثة أمثال الصف الأول هي $${row(3, 6, 15)}$. وبطرحها يبقى $${row(0, 2, 9)}$.`)),
      q('la-m1-l4',
        L('Which vector is in the span of $[4, 7]$?', 'أي متجه يقع ضمن مدى $[4, 7]$؟'),
        f('[7, 4]', '[12, 21]', '[8, 11]', '[12, 14]'), 1,
        L('$[12, 21] = 3[4, 7]$. None of the other vectors is a scalar multiple of $[4, 7]$.', '$[12, 21] = 3[4, 7]$. ولا يُعدّ أي من المتجهات الأخرى مضاعفًا عدديًا للمتجه $[4, 7]$.')),
    ],
  },
};
