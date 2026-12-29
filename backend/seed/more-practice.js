/** A second showcase practice problem for each lesson. */
const r = String.raw;
const L = (en, ar) => ({ en, ar });
const m = (rows) => `$\\begin{bmatrix} ${rows.join(' \\\\ ')} \\end{bmatrix}$`.replace(/,/g, ' & ');
const f = (...formulas) => formulas.map((formula) => `$${formula}$`);

/** `choices` holds formulas shared by both languages, or [en, ar] pairs. */
const p = (question, choices, answer, explanation) => ({
  question,
  options: choices.map((c) => (Array.isArray(c) ? c[0] : c)),
  optionsAr: choices.map((c) => (Array.isArray(c) ? c[1] : c)),
  answer: [answer],
  explanation,
});

module.exports = {
  'la-m1-l1': p(
    L('Which of these is a linear equation?', 'أي من هذه المعادلات خطية؟'),
    f('x^2 + y = 4', 'xy = 6', '3x - 2y = 7'),
    2,
    L(r`In $3x - 2y = 7$ each unknown has power one, and there is no product of unknowns.`, r`في $3x - 2y = 7$ كل مجهول من الدرجة الأولى ولا يوجد ضرب بين المجاهيل.`),
  ),
  'la-m1-l2': p(
    L('The lines $y = x$ and $y = 4 - x$ cross at $(2, 2)$ only. How many solutions does the system have?', 'المستقيمان $y = x$ و $y = 4 - x$ يتقاطعان عند $(2, 2)$ فقط. كم حلًا للنظام؟'),
    [['No solution', 'لا يوجد حل'], ['Exactly one solution', 'حل واحد فقط'], ['Infinitely many solutions', 'حلول لا نهائية']],
    1,
    L('The single crossing point is the only point on both lines, so it is the one solution.', 'نقطة التقاطع الوحيدة هي النقطة الوحيدة على المستقيمين معًا، فهي الحل الوحيد.'),
  ),
  'la-m1-l3': p(
    L('After row reduction, the last row of an augmented matrix is ' + r`$[0\ 2 \mid 6]$` + '. What is $y$, the second unknown?', 'بعد اختزال الصفوف، الصف الأخير في مصفوفة موسّعة هو ' + r`$[0\ 2 \mid 6]$` + '. ما قيمة $y$، المجهول الثاني؟'),
    f('3', '4', '12'),
    0,
    L('The row means $2y = 6$, so $y = 3$.', 'الصف يعني $2y = 6$، إذن $y = 3$.'),
  ),
  'la-m1-l4': p(
    L('Is $[2, 6]$ in the span of $[1, 3]$?', 'هل $[2, 6]$ ضمن مدى $[1, 3]$؟'),
    [['Yes, because $[2, 6] = 2[1, 3]$', 'نعم، لأن $[2, 6] = 2[1, 3]$'], ['No, because the vectors differ', 'لا، لأن المتجهين مختلفان'], ['No, because one vector has no span', 'لا، لأن المتجه الواحد ليس له مدى']],
    0,
    L('The span of one vector holds all its scalar multiples.', 'مدى المتجه الواحد يضم جميع مضاعفاته العددية.'),
  ),
  'la-m2-l1': p(
    L('A linear map satisfies $T([1, 0]) = [3, 1]$. What is $T([2, 0])$?', 'تطبيق خطي يحقق $T([1, 0]) = [3, 1]$. ما ناتج $T([2, 0])$؟'),
    f('[3, 1]', '[4, 2]', '[6, 2]'),
    2,
    L('Linearity gives $T(2u) = 2T(u)$, so $T([2, 0]) = 2[3, 1] = [6, 2]$.', 'الخطية تعطي $T(2u) = 2T(u)$، إذن $T([2, 0]) = 2[3, 1] = [6, 2]$.'),
  ),
  'la-m2-l2': p(
    L(r`$A$ is $2 \times 3$ and $B$ is $3 \times 4$. What is the size of $AB$?`, r`المصفوفة $A$ من الحجم $2 \times 3$ و $B$ من الحجم $3 \times 4$. ما حجم $AB$؟`),
    f(r`3 \times 3`, r`2 \times 4`, r`4 \times 2`),
    1,
    L(r`The product has the rows of $A$ and the columns of $B$: $2 \times 4$.`, r`للناتج عدد صفوف $A$ وعدد أعمدة $B$: $2 \times 4$.`),
  ),
  'la-m2-l3': p(
    L('Which matrix is the inverse of ' + m(['1,2', '0,1']) + '?', 'أي مصفوفة هي معكوس ' + m(['1,2', '0,1']) + '؟'),
    [m(['1,-2', '0,1']), m(['-1,-2', '0,-1']), m(['1,0', '-2,1'])],
    0,
    L('Here $ad - bc = 1$. Swapping $a$ and $d$ and changing the signs of $b$ and $c$ gives ' + m(['1,-2', '0,1']) + '.', 'هنا $ad - bc = 1$. بتبديل $a$ و $d$ وتغيير إشارتي $b$ و $c$ نحصل على ' + m(['1,-2', '0,1']) + '.'),
  ),
  'la-m2-l4': p(
    L(r`If $\det A = 3$ and $\det B = 5$, what is $\det(AB)$?`, r`إذا كان $\det A = 3$ و $\det B = 5$، فما قيمة $\det(AB)$؟`),
    f('8', '2', '15'),
    2,
    L(r`By the product rule $\det(AB) = 3 \cdot 5 = 15$.`, r`حسب قاعدة الجداء $\det(AB) = 3 \cdot 5 = 15$.`),
  ),
  'la-m3-l1': p(
    L('A subspace contains $[2, 5]$. Which vector must it also contain?', 'فضاء جزئي يحتوي $[2, 5]$. أي متجه لا بد أن يحتويه أيضًا؟'),
    f('[5, 2]', '[4, 10]', '[2, 6]'),
    1,
    L('A subspace is closed under scalar multiplication, and $[4, 10] = 2[2, 5]$.', 'الفضاء الجزئي مغلق تحت الضرب بعدد، و $[4, 10] = 2[2, 5]$.'),
  ),
  'la-m3-l2': p(
    L('Which vector lies in the null space of ' + m(['1,1', '0,0']) + '?', 'أي متجه يقع في فضاء نواة ' + m(['1,1', '0,0']) + '؟'),
    f('[1, -1]', '[1, 1]', '[2, 0]'),
    0,
    L(r`Multiplying by $A$ gives $[1 - 1, 0] = [0, 0]$.`, r`الضرب في $A$ يعطي $[1 - 1, 0] = [0, 0]$.`),
  ),
  'la-m3-l3': p(
    L(r`How many vectors are in a basis of $\mathbb{R}^5$?`, r`كم متجهًا في قاعدة الفضاء $\mathbb{R}^5$؟`),
    f('1', '10', '5'),
    2,
    L(r`$\dim \mathbb{R}^5 = 5$, and every basis has that many vectors.`, r`$\dim \mathbb{R}^5 = 5$، وكل قاعدة تضم هذا العدد من المتجهات.`),
  ),
  'la-m3-l4': p(
    L(r`A $6 \times 7$ matrix has a null space of dimension $3$. What is its rank?`, r`مصفوفة $6 \times 7$ بعد فضاء نواتها $3$. ما رتبتها؟`),
    f('4', '3', '10'),
    0,
    L(r`$\mathrm{rank}(A) + 3 = 7$, so the rank is $4$. The sum equals the number of columns.`, r`$\mathrm{rank}(A) + 3 = 7$، إذن الرتبة $4$. المجموع يساوي عدد الأعمدة.`),
  ),
  'la-m4-l1': p(
    L('If $v = [1, 2]$ is an eigenvector of $A$ and $Av = [-3, -6]$, what is its eigenvalue?', 'إذا كان $v = [1, 2]$ متجهًا ذاتيًا للمصفوفة $A$ وكان $Av = [-3, -6]$، فما قيمته الذاتية؟'),
    f('3', '-3', '-6'),
    1,
    L(r`$[-3, -6] = -3[1, 2]$, so $\lambda = -3$.`, r`$[-3, -6] = -3[1, 2]$، إذن $\lambda = -3$.`),
  ),
  'la-m4-l2': p(
    L('In $A = PDP^{-1}$, what does the diagonal of $D$ hold?', 'في $A = PDP^{-1}$، ماذا يحوي قطر $D$؟'),
    [['The rows of $A$', 'صفوف $A$'], ['The columns of $P$', 'أعمدة $P$'], ['The eigenvalues of $A$', 'القيم الذاتية لـ $A$']],
    2,
    L('$D$ holds the eigenvalues, in the same order as their eigenvectors in $P$.', 'تحوي $D$ القيم الذاتية بالترتيب نفسه لمتجهاتها الذاتية في $P$.'),
  ),
  'la-m4-l3': p(
    L('Which vector is orthogonal to $[1, 2]$?', 'أي متجه عمودي على $[1, 2]$؟'),
    f('[2, -1]', '[1, 2]', '[2, 1]'),
    0,
    L(r`The dot product is $1\cdot 2 + 2\cdot(-1) = 0$.`, r`الجداء السلمي هو $1\cdot 2 + 2\cdot(-1) = 0$.`),
  ),
  'la-m4-l4': p(
    L(r`What does a least-squares solution of $Ax = b$ make as small as possible?`, r`ما الذي يجعله حل المربعات الصغرى للمعادلة $Ax = b$ أصغر ما يمكن؟`),
    [['The length of $b$', 'طول $b$'], [r`The length of the error $Ax - b$`, r`طول الخطأ $Ax - b$`], ['The number of rows of $A$', 'عدد صفوف $A$']],
    1,
    L(r`Least squares minimizes $\|Ax - b\|$.`, r`المربعات الصغرى تصغّر $\|Ax - b\|$ إلى أدنى حد.`),
  ),
};
