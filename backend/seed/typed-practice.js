/** Showcase typed-answer problems: one graded exactly and one with a tolerance. */
const r = String.raw;
const L = (en, ar) => ({ en, ar });
const p = (question, expected, tolerance, explanation) => ({ id: '3', kind: 'typed', question, expected, tolerance, explanation });

module.exports = {
  'la-m1-l1': p(
    L('Solve $2x + y = 9$ together with $x - y = 4$ for $x$. Type the exact value.', 'حلّ $2x + y = 9$ مع $x - y = 4$ لإيجاد $x$. اكتب القيمة الدقيقة.'),
    '13/3',
    '0',
    L(r`Adding the equations gives $3x = 13$, so $x = \frac{13}{3}$.`, r`جمع المعادلتين يعطي $3x = 13$، إذن $x = \frac{13}{3}$.`),
  ),
  'la-m1-l3': p(
    L(r`The last row of a reduced augmented matrix is $[0\ 7 \mid 23]$. Find $y$, the second unknown, rounded to two decimal places.`, r`الصف الأخير في مصفوفة موسّعة مختزلة هو $[0\ 7 \mid 23]$. أوجد $y$، المجهول الثاني، مقرّبًا إلى منزلتين عشريتين.`),
    '3.29',
    '0.005',
    L(r`The row means $7y = 23$, so $y = \frac{23}{7} \approx 3.29$.`, r`الصف يعني $7y = 23$، إذن $y = \frac{23}{7} \approx 3.29$.`),
  ),
};
