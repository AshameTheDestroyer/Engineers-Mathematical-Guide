/** Showcase vector, matrix, expression and generated-number answers for one module. */
const L = (en, ar) => ({ en, ar });
const bare = (...rows) => `\\begin{bmatrix} ${rows.map((row) => row.join(' & ')).join(' \\\\ ')} \\end{bmatrix}`;
const m = (...rows) => `$${bare(...rows)}$`;
const grid = (rows, columns, entries) => ({
  kind: rows === 1 ? 'vector' : 'matrix', rows, columns, entries: entries.map(String), tolerance: '0',
});
const exam = (seedKey, lesson, question, key, explanation) => ({
  seedKey, lesson, question, options: [], optionsAr: [], answer: [], ...key, explanation, XP: 2,
});

const A = bare([1, 2], [0, 3]);
const B = bare([2, 0], [1, 4]);
const AB = bare([4, 8], [3, 12]);
const G = m(['{{a}}', 2], [3, '{{b}}']);
const D = m([4, 3], [2, 5]);
const R = m([3, 1], [5, 2]);
const Rinv = m([2, -1], [-5, 3]);

module.exports = {
  practice: {
    'la-m2-l1': [
      {
        id: '3',
        ...grid(1, 2, [4, 7]),
        question: L('A linear map satisfies $T([1, 0]) = [2, 1]$ and $T([0, 1]) = [0, 5]$. Enter $T([2, 1])$.', 'تطبيق خطي يحقق $T([1, 0]) = [2, 1]$ و $T([0, 1]) = [0, 5]$. أدخل $T([2, 1])$.'),
        explanation: L('$T([2, 1]) = 2[2, 1] + [0, 5] = [4, 7]$.', '$T([2, 1]) = 2[2, 1] + [0, 5] = [4, 7]$.'),
      },
      {
        id: '4',
        kind: 'expression',
        expected: '5x',
        rejected: [],
        question: L('A linear map $T$ sends each number to a number, and $T(2) = 10$. Write $T(x)$ as an expression in $x$.', 'تطبيق خطي $T$ يرسل كل عدد إلى عدد، و $T(2) = 10$. اكتب $T(x)$ عبارةً بدلالة $x$.'),
        explanation: L('Since $T(1) = 5$, we get $T(x) = xT(1) = 5x$.', 'بما أن $T(1) = 5$ نحصل على $T(x) = xT(1) = 5x$.'),
      },
    ],
    'la-m2-l2': [
      {
        id: '3',
        ...grid(2, 2, [4, 8, 3, 12]),
        question: L(`Enter $AB$, where $A = ${A}$ and $B = ${B}$.`, `أدخل $AB$ حيث $A = ${A}$ و $B = ${B}$.`),
        explanation: L(`Each entry is a row of $A$ times a column of $B$, so $AB = ${AB}$.`, `كل مدخل هو جداء صف من $A$ في عمود من $B$، إذن $AB = ${AB}$.`),
      },
    ],
    'la-m2-l4': [
      {
        id: '3',
        kind: 'typed',
        parameters: [{ name: 'a', min: 3, max: 9 }, { name: 'b', min: 2, max: 6 }],
        expected: 'a*b - 6',
        tolerance: '0',
        question: L(`Find the determinant of ${G}.`, `أوجد محدد المصفوفة ${G}.`),
        explanation: L('The determinant is ${{a}} \\cdot {{b}} - 2 \\cdot 3$.', 'المحدد هو ${{a}} \\cdot {{b}} - 2 \\cdot 3$.'),
      },
    ],
  },
  banks: {
    'la-transformations-and-matrices': {
      quizLength: 4,
      shuffleChoices: true,
      links: ['la-m2-l1', 'la-m2-l2', 'la-m2-l3', 'la-m2-l4'],
      // Placed first so that a student's first attempt draws them.
      first: [
        exam('new-matrix', 'la-m2-l3',
          L(`Enter the inverse of ${R}.`, `أدخل معكوس المصفوفة ${R}.`),
          grid(2, 2, [2, -1, -5, 3]),
          L(`Its determinant is $3 \\cdot 2 - 1 \\cdot 5 = 1$, so its inverse is ${Rinv}.`, `محددها $3 \\cdot 2 - 1 \\cdot 5 = 1$، إذن معكوسها ${Rinv}.`)),
        exam('new-number', 'la-m2-l4',
          L(`What is the determinant of ${D}?`, `ما محدد المصفوفة ${D}؟`),
          { kind: 'typed', expected: '14', tolerance: '0' },
          L('The determinant is $4 \\cdot 5 - 3 \\cdot 2 = 14$.', 'المحدد هو $4 \\cdot 5 - 3 \\cdot 2 = 14$.')),
      ],
      extra: [],
    },
  },
};
