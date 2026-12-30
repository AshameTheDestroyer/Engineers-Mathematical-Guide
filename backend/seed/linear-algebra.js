/** Published Linear Algebra course: English and Arabic teaching text, practice, and checked exams. */
const morePractice = require('./more-practice');
const typedPractice = require('./typed-practice');
const rich = require('./rich-answers');
const examBanks = { ...require('./exam-bank'), ...rich.banks };

const L = (en, ar) => ({ en, ar });

function lesson(key, title, content, practice) {
  return {
    key,
    title,
    content,
    duration: 420,
    // Id '1' keeps credit for students who solved this problem before there were two.
    practice: [{ id: '1', ...practice }, { id: '2', ...morePractice[key] }, ...(typedPractice[key] ? [typedPractice[key]] : []), ...(rich.practice[key] ?? [])],
  };
}

function q(question, options, optionsAr, answer, explanation) {
  return { question, options, optionsAr, answer, explanation, XP: 2 };
}

const modules = [
  {
    key: 'la-systems-and-solutions',
    title: L('Systems and Solutions', 'الأنظمة والحلول'),
    description: L(
      'Linear equations, geometry of solution sets, row reduction, span, and independence.',
      'المعادلات الخطية، وهندسة مجموعات الحلول، واختزال الصفوف، والمدى، والاستقلال.',
    ),
    quizDuration: 25,
    quizXP: 20,
    lessons: [
      lesson(
        'la-m1-l1',
        L('What a linear system is', 'ما هو النظام الخطي؟'),
        L(
          `## A linear equation
A **linear equation** in the unknowns $x$ and $y$ has the form $ax + by = c$. Each unknown appears only to the first power, and unknowns are not multiplied together.

## A linear system
A **linear system** is a set of linear equations that must hold at the same time. A **solution** is a list of values that satisfies every equation.

### Worked example
Solve
$$
2x + y = 5,\\qquad x - y = 1.
$$
Add the equations: $3x = 6$, so $x = 2$. Then $2 - y = 1$, so $y = 1$. The pair $(2, 1)$ satisfies both equations, so it is the solution.

## Three possible outcomes
A linear system has either **no solution**, **exactly one solution**, or **infinitely many solutions**. The next lessons show how to tell which case you have.`,
          `## المعادلة الخطية
**المعادلة الخطية** في المجهولين $x$ و $y$ تكون على الشكل $ax + by = c$. يظهر كل مجهول بأس واحد فقط، ولا تُضرب المجاهيل بعضها ببعض.

## النظام الخطي
**النظام الخطي** مجموعة معادلات خطية يجب أن تتحقق معًا. **الحل** قائمة قيم تحقق كل معادلة.

### مثال محلول
حل
$$
2x + y = 5,\\qquad x - y = 1.
$$
اجمع المعادلتين: $3x = 6$ إذن $x = 2$. ثم $2 - y = 1$ إذن $y = 1$. الزوج $(2, 1)$ يحقق المعادلتين، فهو الحل.

## ثلاث نتائج ممكنة
للنظام الخطي إما **لا حل**، أو **حل واحد فقط**، أو **حلول لا نهائية**. الدروس التالية تبيّن كيف تميّز كل حالة.`,
        ),
        {
          question: L(
            'Which pair solves both $x + y = 3$ and $x - y = 1$?',
            'أي زوج يحل المعادلتين $x + y = 3$ و $x - y = 1$ معًا؟',
          ),
          options: ['$(1, 2)$', '$(2, 1)$', '$(3, 0)$', '$(0, 3)$'],
          optionsAr: ['$(1, 2)$', '$(2, 1)$', '$(3, 0)$', '$(0, 3)$'],
          answer: [1],
          explanation: L(
            'Adding the equations gives $2x = 4$, so $x = 2$ and $y = 1$. The other pairs fail at least one equation.',
            'جمع المعادلتين يعطي $2x = 4$، إذن $x = 2$ و $y = 1$. الأزواج الأخرى لا تحقق واحدة من المعادلتين على الأقل.',
          ),
        },
      ),
      lesson(
        'la-m1-l2',
        L('Geometry of solution sets', 'هندسة مجموعات الحلول'),
        L(
          `## Lines in the plane
In two unknowns, each equation $ax + by = c$ is a **line**. A solution of the system is a point that lies on every line.

## Three pictures
- Two lines that cross at one point: **one solution**.
- Two distinct parallel lines: **no solution**.
- Two copies of the same line: **infinitely many solutions**.

### Worked example
The equations $x + y = 2$ and $x + y = 4$ describe parallel lines. No point can lie on both, so the system has no solution.

## Planes in space
In three unknowns, each equation is a **plane**. The same three outcomes appear: the planes may meet at a point, miss each other, or share a line or a plane of solutions.`,
          `## المستقيمات في المستوي
في مجهولين، كل معادلة $ax + by = c$ تمثّل **مستقيمًا**. حل النظام نقطة تقع على كل المستقيمات.

## ثلاث صور
- مستقيمان يتقاطعان في نقطة واحدة: **حل واحد**.
- مستقيمان متوازيان مختلفان: **لا حل**.
- نسختان من المستقيم نفسه: **حلول لا نهائية**.

### مثال محلول
المعادلتان $x + y = 2$ و $x + y = 4$ تصفان مستقيمين متوازيين. لا توجد نقطة على كليهما، فالنظام بلا حل.

## المستويات في الفضاء
في ثلاثة مجاهيل، كل معادلة تمثّل **مستويًا**. تظهر النتائج الثلاث نفسها: قد تلتقي المستويات في نقطة، أو لا تلتقي، أو تشترك في مستقيم أو مستوٍ من الحلول.`,
        ),
        {
          question: L(
            'The lines $x + y = 2$ and $2x + 2y = 4$ are the same line. How many solutions does the system have?',
            'المستقيمان $x + y = 2$ و $2x + 2y = 4$ هما المستقيم نفسه. كم حلًا للنظام؟',
          ),
          options: [
            'No solution',
            'Exactly one solution',
            'Infinitely many solutions',
            'Exactly two solutions',
          ],
          optionsAr: [
            'لا يوجد حل',
            'حل واحد فقط',
            'حلول لا نهائية',
            'حلّان فقط',
          ],
          answer: [2],
          explanation: L(
            'The second equation is twice the first, so every point on the line is a solution. A linear system never has exactly two solutions.',
            'المعادلة الثانية ضعف الأولى، فكل نقطة على المستقيم حل. النظام الخطي لا يملك حلّين فقط أبدًا.',
          ),
        },
      ),
      lesson(
        'la-m1-l3',
        L('Matrices and row reduction', 'المصفوفات واختزال الصفوف'),
        L(
          `## Matrix form
The system $Ax = b$ stores the coefficients in a matrix $A$ and the right-hand side in a vector $b$. The **augmented matrix** is $[A \\mid b]$.

## Allowed row operations
- Swap two rows.
- Multiply a row by a nonzero number.
- Add a multiple of one row to another row.

These operations do not change the solution set.

### Worked example
For $x + y = 3$ and $2x - y = 0$, the augmented matrix is
$$
\\begin{bmatrix} 1 & 1 & 3 \\\\ 2 & -1 & 0 \\end{bmatrix}.
$$
Subtract twice row 1 from row 2 to get a pivot in the second column, then back-substitute. The solution is $x = 1$, $y = 2$.

## Reading the reduced form
A row $[0\\ 0 \\mid 1]$ means **no solution**. A free variable with no contradictory row means **infinitely many solutions**. A pivot in every unknown column, with no contradictory row, means **one solution**.`,
          `## الشكل المصفوفي
النظام $Ax = b$ يضع المعاملات في مصفوفة $A$ والطرف الأيمن في متجه $b$. **المصفوفة الموسّعة** هي $[A \\mid b]$.

## عمليات الصف المسموحة
- تبديل صفين.
- ضرب صف بعدد غير صفري.
- إضافة مضاعف صف إلى صف آخر.

هذه العمليات لا تغيّر مجموعة الحلول.

### مثال محلول
للنظام $x + y = 3$ و $2x - y = 0$، المصفوفة الموسّعة
$$
\\begin{bmatrix} 1 & 1 & 3 \\\\ 2 & -1 & 0 \\end{bmatrix}.
$$
اطرح ضعف الصف الأول من الصف الثاني لتحصل على محور في العمود الثاني، ثم عوّض عكسيًا. الحل $x = 1$ و $y = 2$.

## قراءة الشكل المختزل
صف $[0\\ 0 \\mid 1]$ يعني **لا حل**. مجهول حر بلا صف متناقض يعني **حلولًا لا نهائية**. محور في كل عمود مجهول بلا صف متناقض يعني **حلًا واحدًا**.`,
        ),
        {
          question: L(
            'A reduced augmented matrix contains the row $[0\\ 0 \\mid 1]$. What does that say about the system?',
            'تحتوي مصفوفة موسّعة مختزلة على الصف $[0\\ 0 \\mid 1]$. ماذا يعني ذلك للنظام؟',
          ),
          options: [
            'There is exactly one solution',
            'There is no solution',
            'There are infinitely many solutions',
            'The matrix still needs another row swap',
          ],
          optionsAr: [
            'يوجد حل واحد فقط',
            'لا يوجد حل',
            'توجد حلول لا نهائية',
            'ما زالت المصفوفة تحتاج تبديل صف آخر',
          ],
          answer: [1],
          explanation: L(
            'The row says $0 = 1$, which is impossible. The system is inconsistent.',
            'الصف يقول $0 = 1$ وهذا مستحيل. النظام غير متسق.',
          ),
        },
      ),
      lesson(
        'la-m1-l4',
        L('Span and linear independence', 'المدى والاستقلال الخطي'),
        L(
          `## Span
The **span** of vectors $v_1,\\ldots,v_k$ is the set of all linear combinations $c_1 v_1 + \\cdots + c_k v_k$. Asking whether $b$ is in that span is the same as asking whether $Ax = b$ has a solution, where the columns of $A$ are those vectors.

## Independence
The vectors are **linearly independent** when the only solution of $Ax = 0$ is $x = 0$. They are **dependent** when some nonzero combination gives the zero vector.

### Worked example
The vectors $[1, 0]$ and $[0, 1]$ are independent: $c_1[1,0] + c_2[0,1] = [0,0]$ forces $c_1 = c_2 = 0$. The vectors $[1, 2]$ and $[2, 4]$ are dependent, because $2[1,2] - [2,4] = [0,0]$.

## A useful count
In $\\mathbb{R}^n$, more than $n$ vectors are always dependent. Two vectors in $\\mathbb{R}^2$ are independent when neither is a scalar multiple of the other.`,
          `## المدى
**مدى** المتجهات $v_1,\\ldots,v_k$ مجموعة كل التركيبات الخطية $c_1 v_1 + \\cdots + c_k v_k$. السؤال هل $b$ في هذا المدى هو نفسه السؤال هل $Ax = b$ له حل، حيث أعمدة $A$ هي تلك المتجهات.

## الاستقلال
المتجهات **مستقلة خطيًا** عندما يكون الحل الوحيد لـ $Ax = 0$ هو $x = 0$. وهي **تابعة** عندما يعطي تركيب غير صفري المتجه الصفري.

### مثال محلول
المتجهان $[1, 0]$ و $[0, 1]$ مستقلان: $c_1[1,0] + c_2[0,1] = [0,0]$ يفرض $c_1 = c_2 = 0$. المتجهان $[1, 2]$ و $[2, 4]$ تابعان، لأن $2[1,2] - [2,4] = [0,0]$.

## عدّ مفيد
في $\\mathbb{R}^n$ أكثر من $n$ متجهات تكون تابعة دائمًا. متجهان في $\\mathbb{R}^2$ مستقلان عندما لا يكون أحدهما مضاعفًا عدديًا للآخر.`,
        ),
        {
          question: L(
            'Are $[3, 1]$ and $[6, 2]$ linearly independent?',
            'هل $[3, 1]$ و $[6, 2]$ مستقلان خطيًا؟',
          ),
          options: [
            'Yes, because neither vector is zero',
            'No, because one is a scalar multiple of the other',
            'Yes, because they have two entries',
            'No, because their span is all of $\\mathbb{R}^2$',
          ],
          optionsAr: [
            'نعم، لأن أيًا منهما ليس المتجه الصفري',
            'لا، لأن أحدهما مضاعف عددي للآخر',
            'نعم، لأن لكل منهما مركّبتين',
            'لا، لأن مداهما هو $\\mathbb{R}^2$ كلها',
          ],
          answer: [1],
          explanation: L(
            '$[6, 2] = 2[3, 1]$, so a nontrivial combination gives zero. Their span is a line, not the plane.',
            '$[6, 2] = 2[3, 1]$، فتركيب غير تافه يعطي الصفر. مداهما مستقيم وليس المستوي.',
          ),
        },
      ),
    ],
    questions: [
      q(
        L('Which pair solves $3x + y = 10$ and $x - y = 2$?', 'أي زوج يحل $3x + y = 10$ و $x - y = 2$؟'),
        ['$(2, 4)$', '$(3, 1)$', '$(4, -2)$', '$(5, 3)$'],
        ['$(2, 4)$', '$(3, 1)$', '$(4, -2)$', '$(5, 3)$'],
        [1],
        L('Adding the equations gives $4x = 12$, so $x = 3$ and $y = 1$.', 'جمع المعادلتين يعطي $4x = 12$، إذن $x = 3$ و $y = 1$.'),
      ),
      q(
        L('The equations $x + y = 1$ and $x + y = 3$ describe', 'المعادلتان $x + y = 1$ و $x + y = 3$ تصفان'),
        [
          'Two lines that cross once',
          'The same line',
          'Two distinct parallel lines',
          'Two perpendicular lines',
        ],
        [
          'مستقيمين يتقاطعان مرة واحدة',
          'المستقيم نفسه',
          'مستقيمين متوازيين مختلفين',
          'مستقيمين متعامدين',
        ],
        [2],
        L('The left sides match and the right sides differ, so the lines are parallel and distinct. The system has no solution.', 'الطرفان الأيسران متطابقان والأيمن مختلف، فالمستقيمان متوازيان ومختلفان. النظام بلا حل.'),
      ),
      q(
        L(
          'After row reduction, a consistent system has a free variable and no row $[0\\ 0 \\mid 1]$. The system has',
          'بعد اختزال الصفوف، نظام متسق فيه مجهول حر بلا صف $[0\\ 0 \\mid 1]$. النظام يملك',
        ),
        [
          'No solution',
          'Exactly one solution',
          'Infinitely many solutions',
          'Exactly two solutions',
        ],
        ['لا حل', 'حلًا واحدًا فقط', 'حلولًا لا نهائية', 'حلّين فقط'],
        [2],
        L('A free variable in a consistent linear system produces infinitely many solutions.', 'المجهول الحر في نظام خطي متسق ينتج حلولًا لا نهائية.'),
      ),
      q(
        L(
          'Which set is linearly independent in $\\mathbb{R}^2$?',
          'أي مجموعة مستقلة خطيًا في $\\mathbb{R}^2$؟',
        ),
        [
          '$\\{[2, 1], [6, 3]\\}$',
          '$\\{[1, 3], [2, 1]\\}$',
          '$\\{[1, 1], [2, 2], [3, 3]\\}$',
          '$\\{[0, 0], [1, 0]\\}$',
        ],
        [
          '$\\{[2, 1], [6, 3]\\}$',
          '$\\{[1, 3], [2, 1]\\}$',
          '$\\{[1, 1], [2, 2], [3, 3]\\}$',
          '$\\{[0, 0], [1, 0]\\}$',
        ],
        [1],
        L('$[1, 3]$ and $[2, 1]$ are independent because neither is a multiple of the other. The other sets contain a multiple, three vectors in $\\mathbb{R}^2$, or the zero vector.', 'المتجهان $[1, 3]$ و $[2, 1]$ مستقلان لأن أيًا منهما ليس مضاعفًا للآخر. المجموعات الأخرى فيها مضاعف، أو ثلاثة متجهات في $\\mathbb{R}^2$، أو المتجه الصفري.'),
      ),
    ],
  },
  {
    key: 'la-transformations-and-matrices',
    title: L('Transformations and Matrices', 'التحويلات والمصفوفات'),
    description: L(
      'Linear maps, matrix multiplication, inverses, and determinants.',
      'التطبيقات الخطية، وضرب المصفوفات، والمعكوسات، والمحددات.',
    ),
    quizDuration: 25,
    quizXP: 20,
    lessons: [
      lesson(
        'la-m2-l1',
        L('Linear transformations', 'التحويلات الخطية'),
        L(
          `## What makes a map linear
A transformation $T$ is **linear** when $T(u + v) = T(u) + T(v)$ and $T(cu) = cT(u)$. Every linear map from $\\mathbb{R}^n$ to $\\mathbb{R}^m$ can be written $T(x) = Ax$ for one matrix $A$.

## The columns of $A$
The columns of $A$ are the images of the standard basis vectors. If you know where $e_1$ and $e_2$ go, you know the whole map.

### Worked example
Rotation by $90^\\circ$ counterclockwise sends $[1, 0]$ to $[0, 1]$ and $[0, 1]$ to $[-1, 0]$, so
$$
A = \\begin{bmatrix} 0 & -1 \\\\ 1 & 0 \\end{bmatrix}.
$$
Then $T([2, 3]) = [-3, 2]$.`,
          `## ما الذي يجعل التطبيق خطيًا
التحويل $T$ **خطي** عندما $T(u + v) = T(u) + T(v)$ و $T(cu) = cT(u)$. كل تطبيق خطي من $\\mathbb{R}^n$ إلى $\\mathbb{R}^m$ يُكتب $T(x) = Ax$ لمصفوفة واحدة $A$.

## أعمدة $A$
أعمدة $A$ هي صور متجهات الأساس القياسي. إذا عرفت أين يذهب $e_1$ و $e_2$ فقد عرفت التطبيق كله.

### مثال محلول
الدوران بزاوية $90^\\circ$ عكس عقارب الساعة يرسل $[1, 0]$ إلى $[0, 1]$ و $[0, 1]$ إلى $[-1, 0]$، إذن
$$
A = \\begin{bmatrix} 0 & -1 \\\\ 1 & 0 \\end{bmatrix}.
$$
ثم $T([2, 3]) = [-3, 2]$.`,
        ),
        {
          question: L(
            'A linear map sends $[1, 0]$ to $[2, 0]$ and $[0, 1]$ to $[0, 3]$. What is the matrix of the map?',
            'تطبيق خطي يرسل $[1, 0]$ إلى $[2, 0]$ و $[0, 1]$ إلى $[0, 3]$. ما مصفوفة التطبيق؟',
          ),
          options: [
            '$\\begin{bmatrix} 2 & 0 \\\\ 0 & 3 \\end{bmatrix}$',
            '$\\begin{bmatrix} 2 & 3 \\\\ 0 & 0 \\end{bmatrix}$',
            '$\\begin{bmatrix} 0 & 2 \\\\ 3 & 0 \\end{bmatrix}$',
            '$\\begin{bmatrix} 3 & 0 \\\\ 0 & 2 \\end{bmatrix}$',
          ],
          optionsAr: [
            '$\\begin{bmatrix} 2 & 0 \\\\ 0 & 3 \\end{bmatrix}$',
            '$\\begin{bmatrix} 2 & 3 \\\\ 0 & 0 \\end{bmatrix}$',
            '$\\begin{bmatrix} 0 & 2 \\\\ 3 & 0 \\end{bmatrix}$',
            '$\\begin{bmatrix} 3 & 0 \\\\ 0 & 2 \\end{bmatrix}$',
          ],
          answer: [0],
          explanation: L(
            'The first column is the image of $[1, 0]$, and the second column is the image of $[0, 1]$.',
            'العمود الأول صورة $[1, 0]$، والعمود الثاني صورة $[0, 1]$.',
          ),
        },
      ),
      lesson(
        'la-m2-l2',
        L('Matrix multiplication', 'ضرب المصفوفات'),
        L(
          `## Composition
If $T(x) = Ax$ and $S(y) = By$, then applying $T$ first and then $S$ is $S(T(x)) = BAx$. Matrix multiplication records composition of linear maps.

## How to multiply
The entry in row $i$, column $j$ of $AB$ is the dot product of row $i$ of $A$ with column $j$ of $B$. The product $AB$ is defined only when the number of columns of $A$ equals the number of rows of $B$.

### Worked example
$$
\\begin{bmatrix} 1 & 2 \\\\ 0 & 1 \\end{bmatrix}
\\begin{bmatrix} 3 \\\\ 4 \\end{bmatrix}
=
\\begin{bmatrix} 11 \\\\ 4 \\end{bmatrix}.
$$
Order matters: $AB$ and $BA$ are usually different.`,
          `## التركيب
إذا كان $T(x) = Ax$ و $S(y) = By$، فإن تطبيق $T$ أولًا ثم $S$ هو $S(T(x)) = BAx$. ضرب المصفوفات يسجّل تركيب التطبيقات الخطية.

## كيف نضرب
المدخل في الصف $i$ والعمود $j$ من $AB$ هو الجداء الداخلي للصف $i$ من $A$ مع العمود $j$ من $B$. الجداء $AB$ معرّف فقط عندما يساوي عدد أعمدة $A$ عدد صفوف $B$.

### مثال محلول
$$
\\begin{bmatrix} 1 & 2 \\\\ 0 & 1 \\end{bmatrix}
\\begin{bmatrix} 3 \\\\ 4 \\end{bmatrix}
=
\\begin{bmatrix} 11 \\\\ 4 \\end{bmatrix}.
$$
الترتيب مهم: $AB$ و $BA$ مختلفان عادة.`,
        ),
        {
          question: L(
            'What is $\\begin{bmatrix} 2 & 1 \\\\ 0 & 3 \\end{bmatrix}\\begin{bmatrix} 1 \\\\ 2 \\end{bmatrix}$?',
            'ما ناتج $\\begin{bmatrix} 2 & 1 \\\\ 0 & 3 \\end{bmatrix}\\begin{bmatrix} 1 \\\\ 2 \\end{bmatrix}$؟',
          ),
          options: [
            '$\\begin{bmatrix} 1 \\\\ 2 \\end{bmatrix}$',
            '$\\begin{bmatrix} 4 \\\\ 6 \\end{bmatrix}$',
            '$\\begin{bmatrix} 3 \\\\ 6 \\end{bmatrix}$',
            '$\\begin{bmatrix} 4 \\\\ 5 \\end{bmatrix}$',
          ],
          optionsAr: [
            '$\\begin{bmatrix} 1 \\\\ 2 \\end{bmatrix}$',
            '$\\begin{bmatrix} 4 \\\\ 6 \\end{bmatrix}$',
            '$\\begin{bmatrix} 3 \\\\ 6 \\end{bmatrix}$',
            '$\\begin{bmatrix} 4 \\\\ 5 \\end{bmatrix}$',
          ],
          answer: [1],
          explanation: L(
            'The first entry is $2\\cdot 1 + 1\\cdot 2 = 4$. The second entry is $0\\cdot 1 + 3\\cdot 2 = 6$.',
            'المدخل الأول $2\\cdot 1 + 1\\cdot 2 = 4$. المدخل الثاني $0\\cdot 1 + 3\\cdot 2 = 6$.',
          ),
        },
      ),
      lesson(
        'la-m2-l3',
        L('Inverse matrices', 'المصفوفات العكسية'),
        L(
          `## Inverse
A square matrix $A$ is **invertible** when there is a matrix $A^{-1}$ with $AA^{-1} = A^{-1}A = I$. Then $Ax = b$ has the unique solution $x = A^{-1}b$.

## Tests for a 2-by-2 matrix
$$
A = \\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}
$$
is invertible exactly when $ad - bc \\neq 0$. In that case
$$
A^{-1} = \\frac{1}{ad-bc}\\begin{bmatrix} d & -b \\\\ -c & a \\end{bmatrix}.
$$

### Worked example
For $A = \\begin{bmatrix} 2 & 0 \\\\ 0 & 4 \\end{bmatrix}$, the determinant is $8$, and $A^{-1} = \\begin{bmatrix} 1/2 & 0 \\\\ 0 & 1/4 \\end{bmatrix}$.`,
          `## المعكوس
المصفوفة المربعة $A$ **قابلة للعكس** عندما توجد مصفوفة $A^{-1}$ تحقق $AA^{-1} = A^{-1}A = I$. عندها $Ax = b$ له الحل الوحيد $x = A^{-1}b$.

## اختبار لمصفوفة 2 في 2
$$
A = \\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}
$$
قابلة للعكس تمامًا عندما $ad - bc \\neq 0$. وفي هذه الحالة
$$
A^{-1} = \\frac{1}{ad-bc}\\begin{bmatrix} d & -b \\\\ -c & a \\end{bmatrix}.
$$

### مثال محلول
للمصفوفة $A = \\begin{bmatrix} 2 & 0 \\\\ 0 & 4 \\end{bmatrix}$ المحدد $8$، و $A^{-1} = \\begin{bmatrix} 1/2 & 0 \\\\ 0 & 1/4 \\end{bmatrix}$.`,
        ),
        {
          question: L(
            'Which matrix is the inverse of $\\begin{bmatrix} 3 & 0 \\\\ 0 & 5 \\end{bmatrix}$?',
            'أي مصفوفة هي معكوس $\\begin{bmatrix} 3 & 0 \\\\ 0 & 5 \\end{bmatrix}$؟',
          ),
          options: [
            '$\\begin{bmatrix} 3 & 0 \\\\ 0 & 5 \\end{bmatrix}$',
            '$\\begin{bmatrix} 1/3 & 0 \\\\ 0 & 1/5 \\end{bmatrix}$',
            '$\\begin{bmatrix} 5 & 0 \\\\ 0 & 3 \\end{bmatrix}$',
            '$\\begin{bmatrix} -2 & 0 \\\\ 0 & -4 \\end{bmatrix}$',
          ],
          optionsAr: [
            '$\\begin{bmatrix} 3 & 0 \\\\ 0 & 5 \\end{bmatrix}$',
            '$\\begin{bmatrix} 1/3 & 0 \\\\ 0 & 1/5 \\end{bmatrix}$',
            '$\\begin{bmatrix} 5 & 0 \\\\ 0 & 3 \\end{bmatrix}$',
            '$\\begin{bmatrix} -2 & 0 \\\\ 0 & -4 \\end{bmatrix}$',
          ],
          answer: [1],
          explanation: L(
            'A diagonal matrix is inverted by taking reciprocals of the diagonal entries, which are both nonzero.',
            'معكوس المصفوفة القطرية هو مقلوب مداخل القطر، وكلاهما غير صفري.',
          ),
        },
      ),
      lesson(
        'la-m2-l4',
        L('Determinants', 'المحددات'),
        L(
          `## Meaning
The **determinant** $\\det A$ of a square matrix measures how the linear map scales area or volume. The sign records whether orientation is reversed.

## 2-by-2 formula
$$
\\det\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix} = ad - bc.
$$
$A$ is invertible if and only if $\\det A \\neq 0$.

### Worked example
$$
\\det\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix} = 4 - 6 = -2.
$$
The map scales areas by $2$ and reverses orientation.

## Product rule
$\\det(AB) = (\\det A)(\\det B)$. In particular $\\det(A^{-1}) = 1/\\det A$ when $A$ is invertible.`,
          `## المعنى
**محدد** المصفوفة المربعة $\\det A$ يقيس كيف يغيّر التطبيق الخطي المساحة أو الحجم. والإشارة تسجّل هل انعكس التوجيه.

## صيغة 2 في 2
$$
\\det\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix} = ad - bc.
$$
$A$ قابلة للعكس إذا وفقط إذا كان $\\det A \\neq 0$.

### مثال محلول
$$
\\det\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix} = 4 - 6 = -2.
$$
التطبيق يضرب المساحات في $2$ ويعكس التوجيه.

## قاعدة الجداء
$\\det(AB) = (\\det A)(\\det B)$. وعلى الخصوص $\\det(A^{-1}) = 1/\\det A$ عندما تكون $A$ قابلة للعكس.`,
        ),
        {
          question: L(
            'What is $\\det\\begin{bmatrix} 3 & 5 \\\\ 2 & 1 \\end{bmatrix}$?',
            'ما قيمة $\\det\\begin{bmatrix} 3 & 5 \\\\ 2 & 1 \\end{bmatrix}$؟',
          ),
          options: ['$7$', '$-7$', '$13$', '$-13$'],
          optionsAr: ['$7$', '$-7$', '$13$', '$-13$'],
          answer: [1],
          explanation: L(
            'The determinant is $3\\cdot 1 - 5\\cdot 2 = -7$.',
            'المحدد هو $3\\cdot 1 - 5\\cdot 2 = -7$.',
          ),
        },
      ),
    ],
    questions: [
      q(
        L(
          'The columns of the matrix of a linear map are',
          'أعمدة مصفوفة تطبيق خطي هي',
        ),
        [
          'The images of the standard basis vectors',
          'The solutions of $Ax = 0$',
          'Always the identity matrix',
          'The eigenvalues of the map',
        ],
        [
          'صور متجهات الأساس القياسي',
          'حلول $Ax = 0$',
          'مصفوفة الوحدة دائمًا',
          'القيم الذاتية للتطبيق',
        ],
        [0],
        L('Column $j$ of $A$ is $A e_j$, the image of the $j$-th standard basis vector.', 'العمود $j$ من $A$ هو $A e_j$، صورة متجه الأساس القياسي رقم $j$.'),
      ),
      q(
        L('When is the product $AB$ defined?', 'متى يكون الجداء $AB$ معرّفًا؟'),
        [
          'When $A$ and $B$ are both square',
          'When $A$ has as many columns as $B$ has rows',
          'When $A$ has as many rows as $B$ has columns',
          'Always',
        ],
        [
          'عندما تكون $A$ و $B$ مربعتين',
          'عندما يساوي عدد أعمدة $A$ عدد صفوف $B$',
          'عندما يساوي عدد صفوف $A$ عدد أعمدة $B$',
          'دائمًا',
        ],
        [1],
        L('Each row of $A$ must pair with a column of $B$, so the inner dimensions must match.', 'كل صف من $A$ يجب أن يقترن بعمود من $B$، لذا يجب أن يتطابق البعدان الداخليان.'),
      ),
      q(
        L(
          'The matrix $\\begin{bmatrix} 1 & 2 \\\\ 2 & 4 \\end{bmatrix}$ is',
          'المصفوفة $\\begin{bmatrix} 1 & 2 \\\\ 2 & 4 \\end{bmatrix}$',
        ),
        [
          'Invertible, because every entry is nonzero',
          'Not invertible, because its determinant is $0$',
          'Equal to its own inverse',
          'Invertible, because it is symmetric',
        ],
        [
          'قابلة للعكس لأن كل مدخل غير صفري',
          'غير قابلة للعكس لأن محددها $0$',
          'مساوية لمعكوسها',
          'قابلة للعكس لأنها متناظرة',
        ],
        [1],
        L('$1\\cdot 4 - 2\\cdot 2 = 0$, so the matrix is singular.', '$1\\cdot 4 - 2\\cdot 2 = 0$، فالمصفوفة شاذة.'),
      ),
      q(
        L(
          'If $\\det A = -2$, then $A$ ',
          'إذا كان $\\det A = -2$ فإن $A$',
        ),
        [
          'Is not invertible',
          'Is invertible and reverses orientation',
          'Must be the zero matrix',
          'Has determinant $2$ after any row swap',
        ],
        [
          'غير قابلة للعكس',
          'قابلة للعكس وتعكس التوجيه',
          'يجب أن تكون المصفوفة الصفرية',
          'محددها $2$ بعد أي تبديل صف',
        ],
        [1],
        L('A nonzero determinant means invertible. The negative sign means orientation is reversed.', 'المحدد غير الصفري يعني قابلية العكس. والإشارة السالبة تعني انعكاس التوجيه.'),
      ),
    ],
  },
  {
    key: 'la-vector-spaces-and-bases',
    title: L('Vector Spaces and Bases', 'فضاءات المتجهات والقواعد'),
    description: L(
      'Subspaces, null space, column space, basis, dimension, and rank.',
      'الفضاءات الجزئية، وفضاء النواة، وفضاء الأعمدة، والقاعدة، والبعد، والرتبة.',
    ),
    quizDuration: 25,
    quizXP: 20,
    lessons: [
      lesson(
        'la-m3-l1',
        L('Vector spaces and subspaces', 'فضاءات المتجهات والفضاءات الجزئية'),
        L(
          `## Vector space
A **vector space** is a set closed under addition and scalar multiplication, with a zero vector. The main examples here are $\\mathbb{R}^n$ and their subspaces.

## Subspace test
A subset $H$ of a vector space is a **subspace** when it contains $0$, and whenever $u$ and $v$ are in $H$, so are $u+v$ and $cu$.

### Worked example
The line $H = \\{ [x, 2x] : x \\in \\mathbb{R} \\}$ is a subspace of $\\mathbb{R}^2$: it contains $[0,0]$, and sums and scalar multiples stay on the line. The line $x + y = 1$ is not a subspace, because it misses the origin.`,
          `## فضاء المتجهات
**فضاء المتجهات** مجموعة مغلقة تحت الجمع والضرب بعدد، وفيها متجه صفري. الأمثلة الرئيسة هنا هي $\\mathbb{R}^n$ وفضاءاتها الجزئية.

## اختبار الفضاء الجزئي
المجموعة الجزئية $H$ من فضاء متجهات هي **فضاء جزئي** عندما تحتوي $0$، وكلما كان $u$ و $v$ في $H$ كان $u+v$ و $cu$ في $H$.

### مثال محلول
المستقيم $H = \\{ [x, 2x] : x \\in \\mathbb{R} \\}$ فضاء جزئي من $\\mathbb{R}^2$: يحتوي $[0,0]$، وتبقى المجاميع والمضاعفات على المستقيم. المستقيم $x + y = 1$ ليس فضاءً جزئيًا لأنه لا يمر بالمبدأ.`,
        ),
        {
          question: L(
            'Why is the line $x + y = 5$ not a subspace of $\\mathbb{R}^2$?',
            'لماذا المستقيم $x + y = 5$ ليس فضاءً جزئيًا من $\\mathbb{R}^2$؟',
          ),
          options: [
            'It does not contain the zero vector',
            'It contains too many points',
            'It is not a straight line',
            'Every line is a subspace',
          ],
          optionsAr: [
            'لا يحتوي المتجه الصفري',
            'يحتوي نقاطًا أكثر مما ينبغي',
            'ليس مستقيمًا',
            'كل مستقيم فضاء جزئي',
          ],
          answer: [0],
          explanation: L(
            'The origin has $0+0 = 0 \\neq 5$, so it is not on the line. A subspace must contain zero.',
            'المبدأ يحقق $0+0 = 0 \\neq 5$، فهو ليس على المستقيم. الفضاء الجزئي يجب أن يحتوي الصفر.',
          ),
        },
      ),
      lesson(
        'la-m3-l2',
        L('Null space and column space', 'فضاء النواة وفضاء الأعمدة'),
        L(
          `## Null space
The **null space** of $A$ is $\\mathrm{Nul}(A) = \\{ x : Ax = 0 \\}$. It is a subspace of the domain. Free variables describe its general solution.

## Column space
The **column space** $\\mathrm{Col}(A)$ is the span of the columns of $A$. It is a subspace of the codomain. The equation $Ax = b$ is consistent exactly when $b$ is in $\\mathrm{Col}(A)$.

### Worked example
If $A = \\begin{bmatrix} 1 & 2 \\\\ 2 & 4 \\end{bmatrix}$, then $Ax = 0$ has solutions $x = t[-2, 1]$. So $\\mathrm{Nul}(A)$ is a line. The columns are multiples of $[1, 2]$, so $\\mathrm{Col}(A)$ is that same line in the codomain.`,
          `## فضاء النواة
**فضاء النواة** للمصفوفة $A$ هو $\\mathrm{Nul}(A) = \\{ x : Ax = 0 \\}$. وهو فضاء جزئي من المنطلق. المجاهيل الحرة تصف حله العام.

## فضاء الأعمدة
**فضاء الأعمدة** $\\mathrm{Col}(A)$ هو مدى أعمدة $A$. وهو فضاء جزئي من المستقر. المعادلة $Ax = b$ متسقة تمامًا عندما يكون $b$ في $\\mathrm{Col}(A)$.

### مثال محلول
إذا كانت $A = \\begin{bmatrix} 1 & 2 \\\\ 2 & 4 \\end{bmatrix}$ فإن $Ax = 0$ له الحلول $x = t[-2, 1]$. إذن $\\mathrm{Nul}(A)$ مستقيم. الأعمدة مضاعفات $[1, 2]$، ففضاء الأعمدة هو المستقيم نفسه في المستقر.`,
        ),
        {
          question: L(
            'The equation $Ax = b$ has a solution exactly when',
            'المعادلة $Ax = b$ لها حل تمامًا عندما',
          ),
          options: [
            '$b$ is in the column space of $A$',
            '$b$ is in the null space of $A$',
            '$A$ is square',
            '$b$ is the zero vector',
          ],
          optionsAr: [
            'يكون $b$ في فضاء أعمدة $A$',
            'يكون $b$ في فضاء نواة $A$',
            'تكون $A$ مربعة',
            'يكون $b$ المتجه الصفري',
          ],
          answer: [0],
          explanation: L(
            '$Ax$ is a linear combination of the columns, so $Ax = b$ asks whether $b$ lies in their span.',
            '$Ax$ تركيبة خطية للأعمدة، فالسؤال $Ax = b$ هو هل يقع $b$ في مداها.',
          ),
        },
      ),
      lesson(
        'la-m3-l3',
        L('Basis and dimension', 'القاعدة والبعد'),
        L(
          `## Basis
A **basis** of a subspace $H$ is a linearly independent set that spans $H$. Every vector in $H$ then has unique coordinates with respect to that basis.

## Dimension
The **dimension** of $H$ is the number of vectors in any basis of $H$. For $\\mathbb{R}^n$, the standard basis has $n$ vectors, so $\\dim \\mathbb{R}^n = n$.

### Worked example
The set $\\{ [1, 0], [0, 1] \\}$ is a basis of $\\mathbb{R}^2$. The set $\\{ [1, 2] \\}$ is a basis of the line of multiples of $[1, 2]$, so that line has dimension $1$.`,
          `## القاعدة
**قاعدة** الفضاء الجزئي $H$ مجموعة مستقلة خطيًا تمد $H$. عندها لكل متجه في $H$ إحداثيات وحيدة بالنسبة إلى تلك القاعدة.

## البعد
**بعد** $H$ هو عدد متجهات أي قاعدة لـ $H$. لـ $\\mathbb{R}^n$ قاعدة الأساس القياسي فيها $n$ متجهات، إذن $\\dim \\mathbb{R}^n = n$.

### مثال محلول
المجموعة $\\{ [1, 0], [0, 1] \\}$ قاعدة لـ $\\mathbb{R}^2$. المجموعة $\\{ [1, 2] \\}$ قاعدة لمستقيم مضاعفات $[1, 2]$، فبعد ذلك المستقيم $1$.`,
        ),
        {
          question: L(
            'What is the dimension of the line of multiples of $[4, -1]$ in $\\mathbb{R}^2$?',
            'ما بعد مستقيم مضاعفات $[4, -1]$ في $\\mathbb{R}^2$؟',
          ),
          options: ['$0$', '$1$', '$2$', '$3$'],
          optionsAr: ['$0$', '$1$', '$2$', '$3$'],
          answer: [1],
          explanation: L(
            'The single nonzero vector $[4, -1]$ is a basis of the line, so the dimension is $1$.',
            'المتجه غير الصفري $[4, -1]$ وحده قاعدة للمستقيم، فالبعد $1$.',
          ),
        },
      ),
      lesson(
        'la-m3-l4',
        L('Rank and the rank-nullity theorem', 'الرتبة ومبرهنة الرتبة والنواة'),
        L(
          `## Rank
The **rank** of $A$ is $\\dim \\mathrm{Col}(A)$, equal to the number of pivot columns.

## Rank-nullity
If $A$ is $m \\times n$, then
$$
\\mathrm{rank}(A) + \\dim \\mathrm{Nul}(A) = n.
$$
The $n$ columns split into pivot columns and free-variable columns.

### Worked example
The matrix $\\begin{bmatrix} 1 & 2 \\\\ 2 & 4 \\end{bmatrix}$ has one pivot, so rank $1$. It has $n = 2$ columns, so the null space has dimension $1$, matching the line $t[-2, 1]$ found earlier.`,
          `## الرتبة
**رتبة** $A$ هي $\\dim \\mathrm{Col}(A)$، وتساوي عدد أعمدة المحاور.

## الرتبة والنواة
إذا كانت $A$ من القياس $m \\times n$ فإن
$$
\\mathrm{rank}(A) + \\dim \\mathrm{Nul}(A) = n.
$$
الأعمدة الـ $n$ تنقسم إلى أعمدة محاور وأعمدة مجاهيل حرة.

### مثال محلول
المصفوفة $\\begin{bmatrix} 1 & 2 \\\\ 2 & 4 \\end{bmatrix}$ لها محور واحد، فالرتبة $1$. ولها $n = 2$ عمودان، فبعد فضاء النواة $1$، وهذا يوافق المستقيم $t[-2, 1]$ السابق.`,
        ),
        {
          question: L(
            'A $3 \\times 5$ matrix has rank $3$. What is the dimension of its null space?',
            'مصفوفة $3 \\times 5$ رتبتها $3$. ما بعد فضاء نواتها؟',
          ),
          options: ['$0$', '$2$', '$3$', '$5$'],
          optionsAr: ['$0$', '$2$', '$3$', '$5$'],
          answer: [1],
          explanation: L(
            'Rank-nullity says $3 + \\dim \\mathrm{Nul}(A) = 5$, so the nullity is $2$.',
            'مبرهنة الرتبة والنواة تقول $3 + \\dim \\mathrm{Nul}(A) = 5$، فبعد النواة $2$.',
          ),
        },
      ),
    ],
    questions: [
      q(
        L('Which set is a subspace of $\\mathbb{R}^2$?', 'أي مجموعة فضاء جزئي من $\\mathbb{R}^2$؟'),
        [
          'The line $x + y = 1$',
          'The line through the origin of multiples of $[1, 2]$',
          'The first quadrant, including the axes',
          'The set of vectors with length $1$',
        ],
        [
          'المستقيم $x + y = 1$',
          'المستقيم المار بالمبدأ لمضاعفات $[1, 2]$',
          'الربع الأول بما فيه المحوران',
          'مجموعة المتجهات التي طولها $1$',
        ],
        [1],
        L('A line through the origin is closed under addition and scaling. The other sets miss zero or fail closure.', 'المستقيم المار بالمبدأ مغلق تحت الجمع والضرب. المجموعات الأخرى لا تحتوي الصفر أو تفشل في الإغلاق.'),
      ),
      q(
        L('The null space of $A$ consists of', 'فضاء نواة $A$ يتكون من'),
        [
          'Solutions of $Ax = 0$',
          'Solutions of $Ax = b$ for every $b$',
          'The columns of $A$',
          'The rows of $A$',
        ],
        [
          'حلول $Ax = 0$',
          'حلول $Ax = b$ لكل $b$',
          'أعمدة $A$',
          'صفوف $A$',
        ],
        [0],
        L('By definition, $\\mathrm{Nul}(A) = \\{x : Ax = 0\\}$.', 'بالتعريف $\\mathrm{Nul}(A) = \\{x : Ax = 0\\}$.'),
      ),
      q(
        L('A basis of a subspace must be', 'قاعدة الفضاء الجزئي يجب أن تكون'),
        [
          'Any spanning set',
          'A linearly independent spanning set',
          'Any linearly independent set',
          'The standard basis of $\\mathbb{R}^n$',
        ],
        [
          'أي مجموعة مولِّدة',
          'مجموعة مولِّدة ومستقلة خطيًا',
          'أي مجموعة مستقلة خطيًا',
          'الأساس القياسي لـ $\\mathbb{R}^n$',
        ],
        [1],
        L('A basis spans the subspace and is independent, so coordinates are unique.', 'القاعدة تمد الفضاء الجزئي وتكون مستقلة، فالإحداثيات وحيدة.'),
      ),
      q(
        L(
          'If a matrix has 4 columns and rank 3, the nullity is',
          'إذا كانت لمصفوفة 4 أعمدة ورتبتها 3، فبعد النواة',
        ),
        ['$0$', '$1$', '$3$', '$4$'],
        ['$0$', '$1$', '$3$', '$4$'],
        [1],
        L('Rank-nullity: $3 + \\mathrm{nullity} = 4$, so the nullity is $1$.', 'الرتبة والنواة: $3 + \\mathrm{nullity} = 4$، فبعد النواة $1$.'),
      ),
    ],
  },
  {
    key: 'la-eigenvalues-and-orthogonality',
    title: L('Eigenvalues and Orthogonality', 'القيم الذاتية والتعامد'),
    description: L(
      'Eigenvalues, diagonalization, orthogonal projection, and least squares.',
      'القيم الذاتية، والتقطير، والإسقاط العمودي، والمربعات الصغرى.',
    ),
    quizDuration: 25,
    quizXP: 20,
    lessons: [
      lesson(
        'la-m4-l1',
        L('Eigenvalues and eigenvectors', 'القيم الذاتية والمتجهات الذاتية'),
        L(
          `## Definition
A nonzero vector $v$ is an **eigenvector** of $A$ when $Av = \\lambda v$ for some scalar $\\lambda$, the **eigenvalue**. The map stretches or reverses $v$ and does not turn it off its line.

## Finding them
Eigenvalues solve $\\det(A - \\lambda I) = 0$. Then eigenvectors solve $(A - \\lambda I)v = 0$.

### Worked example
For $A = \\begin{bmatrix} 2 & 0 \\\\ 0 & 3 \\end{bmatrix}$, the eigenvalues are $2$ and $3$. An eigenvector for $2$ is $[1, 0]$, and an eigenvector for $3$ is $[0, 1]$.`,
          `## التعريف
المتجه غير الصفري $v$ **متجه ذاتي** لـ $A$ عندما $Av = \\lambda v$ لعدد $\\lambda$ هو **القيمة الذاتية**. التطبيق يمد $v$ أو يعكسه ولا يخرجه عن مستقيمه.

## إيجادها
القيم الذاتية تحل $\\det(A - \\lambda I) = 0$. ثم المتجهات الذاتية تحل $(A - \\lambda I)v = 0$.

### مثال محلول
للمصفوفة $A = \\begin{bmatrix} 2 & 0 \\\\ 0 & 3 \\end{bmatrix}$ القيمتان الذاتيتان $2$ و $3$. متجه ذاتي للقيمة $2$ هو $[1, 0]$، ومتجه ذاتي للقيمة $3$ هو $[0, 1]$.`,
        ),
        {
          question: L(
            'Which vector is an eigenvector of $\\begin{bmatrix} 5 & 0 \\\\ 0 & 4 \\end{bmatrix}$ for eigenvalue $5$?',
            'أي متجه ذاتي لـ $\\begin{bmatrix} 5 & 0 \\\\ 0 & 4 \\end{bmatrix}$ للقيمة الذاتية $5$؟',
          ),
          options: ['$[0, 1]$', '$[1, 0]$', '$[1, 1]$', '$[5, 4]$'],
          optionsAr: ['$[0, 1]$', '$[1, 0]$', '$[1, 1]$', '$[5, 4]$'],
          answer: [1],
          explanation: L(
            '$A[1, 0] = [5, 0] = 5[1, 0]$. The vector $[0, 1]$ belongs to eigenvalue $4$.',
            '$A[1, 0] = [5, 0] = 5[1, 0]$. المتجه $[0, 1]$ يخص القيمة الذاتية $4$.',
          ),
        },
      ),
      lesson(
        'la-m4-l2',
        L('Diagonalization', 'التقطير'),
        L(
          `## When a matrix diagonalizes
An $n \\times n$ matrix $A$ is **diagonalizable** when it has $n$ independent eigenvectors. Then $A = PDP^{-1}$, where $P$ holds the eigenvectors as columns and $D$ holds the matching eigenvalues on the diagonal.

## Why it helps
Powers become easy: $A^k = PD^k P^{-1}$, and $D^k$ just raises each eigenvalue to the $k$-th power.

### Worked example
$A = \\begin{bmatrix} 2 & 0 \\\\ 0 & 3 \\end{bmatrix}$ is already diagonal. Then $A^3 = \\begin{bmatrix} 8 & 0 \\\\ 0 & 27 \\end{bmatrix}$.`,
          `## متى تتقطر المصفوفة
المصفوفة $A$ من القياس $n \\times n$ **قابلة للتقطير** عندما تملك $n$ متجهات ذاتية مستقلة. عندها $A = PDP^{-1}$، حيث أعمدة $P$ هي المتجهات الذاتية و $D$ تضع القيم الذاتية الموافقة على القطر.

## لماذا يفيد ذلك
القوى تصبح سهلة: $A^k = PD^k P^{-1}$، و $D^k$ ترفع كل قيمة ذاتية إلى الأس $k$ فقط.

### مثال محلول
$A = \\begin{bmatrix} 2 & 0 \\\\ 0 & 3 \\end{bmatrix}$ قطرية أصلًا. إذن $A^3 = \\begin{bmatrix} 8 & 0 \\\\ 0 & 27 \\end{bmatrix}$.`,
        ),
        {
          question: L(
            'What is $\\begin{bmatrix} 3 & 0 \\\\ 0 & 4 \\end{bmatrix}^2$?',
            'ما قيمة $\\begin{bmatrix} 3 & 0 \\\\ 0 & 4 \\end{bmatrix}^2$؟',
          ),
          options: [
            '$\\begin{bmatrix} 6 & 0 \\\\ 0 & 8 \\end{bmatrix}$',
            '$\\begin{bmatrix} 9 & 0 \\\\ 0 & 16 \\end{bmatrix}$',
            '$\\begin{bmatrix} 3 & 0 \\\\ 0 & 4 \\end{bmatrix}$',
            '$\\begin{bmatrix} 9 & 0 \\\\ 0 & 8 \\end{bmatrix}$',
          ],
          optionsAr: [
            '$\\begin{bmatrix} 6 & 0 \\\\ 0 & 8 \\end{bmatrix}$',
            '$\\begin{bmatrix} 9 & 0 \\\\ 0 & 16 \\end{bmatrix}$',
            '$\\begin{bmatrix} 3 & 0 \\\\ 0 & 4 \\end{bmatrix}$',
            '$\\begin{bmatrix} 9 & 0 \\\\ 0 & 8 \\end{bmatrix}$',
          ],
          answer: [1],
          explanation: L(
            'Squaring a diagonal matrix squares each diagonal entry: $3^2 = 9$ and $4^2 = 16$.',
            'تربيع المصفوفة القطرية يعني تربيع كل مدخل قطري: $3^2 = 9$ و $4^2 = 16$.',
          ),
        },
      ),
      lesson(
        'la-m4-l3',
        L('Orthogonal projection', 'الإسقاط العمودي'),
        L(
          `## Orthogonal vectors
Vectors $u$ and $v$ are **orthogonal** when $u \\cdot v = 0$. An orthogonal set of nonzero vectors is linearly independent.

## Projection onto a line
The projection of $y$ onto the line of a nonzero vector $u$ is
$$
\\hat y = \\frac{y \\cdot u}{u \\cdot u} u.
$$
The error $y - \\hat y$ is orthogonal to $u$.

### Worked example
Project $y = [1, 1]$ onto $u = [1, 0]$. Then $\\hat y = [1, 0]$, and the error $[0, 1]$ is orthogonal to $u$.`,
          `## المتجهات المتعامدة
المتجهان $u$ و $v$ **متعامدان** عندما $u \\cdot v = 0$. مجموعة متعامدة من متجهات غير صفرية مستقلة خطيًا.

## الإسقاط على مستقيم
إسقاط $y$ على مستقيم المتجه غير الصفري $u$ هو
$$
\\hat y = \\frac{y \\cdot u}{u \\cdot u} u.
$$
الخطأ $y - \\hat y$ عمودي على $u$.

### مثال محلول
أسقط $y = [1, 1]$ على $u = [1, 0]$. إذن $\\hat y = [1, 0]$، والخطأ $[0, 1]$ عمودي على $u$.`,
        ),
        {
          question: L(
            'What is the orthogonal projection of $[2, 3]$ onto the line of $[0, 2]$?',
            'ما الإسقاط العمودي لـ $[2, 3]$ على مستقيم $[0, 2]$؟',
          ),
          options: ['$[2, 3]$', '$[0, 3]$', '$[2, 0]$', '$[0, 0]$'],
          optionsAr: ['$[2, 3]$', '$[0, 3]$', '$[2, 0]$', '$[0, 0]$'],
          answer: [1],
          explanation: L(
            '$\\frac{[2,3]\\cdot[0,2]}{[0,2]\\cdot[0,2]}[0,2] = [0, 3]$.',
            '$\\frac{[2,3]\\cdot[0,2]}{[0,2]\\cdot[0,2]}[0,2] = [0, 3]$.',
          ),
        },
      ),
      lesson(
        'la-m4-l4',
        L('Least squares', 'المربعات الصغرى'),
        L(
          `## When $Ax = b$ has no solution
If $b$ is not in $\\mathrm{Col}(A)$, there is no exact solution. A **least-squares** solution minimizes $\\|Ax - b\\|$.

## Normal equations
Every least-squares solution satisfies
$$
A^T A \\hat x = A^T b.
$$
If the columns of $A$ are independent, $A^T A$ is invertible and $\\hat x$ is unique. Then $A\\hat x$ is the orthogonal projection of $b$ onto $\\mathrm{Col}(A)$.

### Worked example
Fit a constant $c$ to the data values $1$ and $3$. Then $A = \\begin{bmatrix} 1 \\\\ 1 \\end{bmatrix}$ and $b = \\begin{bmatrix} 1 \\\\ 3 \\end{bmatrix}$, so $2c = 4$ and $c = 2$, the average of the data.`,
          `## عندما لا يكون لـ $Ax = b$ حل
إذا لم يكن $b$ في $\\mathrm{Col}(A)$ فلا يوجد حل تام. حل **المربعات الصغرى** يصغّر $\\|Ax - b\\|$.

## المعادلات الناظمية
كل حل مربعات صغرى يحقق
$$
A^T A \\hat x = A^T b.
$$
إذا كانت أعمدة $A$ مستقلة فإن $A^T A$ قابلة للعكس و $\\hat x$ وحيد. عندها $A\\hat x$ هو الإسقاط العمودي لـ $b$ على $\\mathrm{Col}(A)$.

### مثال محلول
لائم ثابتًا $c$ مع القيمتين $1$ و $3$. إذن $A = \\begin{bmatrix} 1 \\\\ 1 \\end{bmatrix}$ و $b = \\begin{bmatrix} 1 \\\\ 3 \\end{bmatrix}$، فـ $2c = 4$ و $c = 2$، وهو متوسط البيانات.`,
        ),
        {
          question: L(
            'The least-squares constant fit to the values $4$ and $6$ is',
            'ملاءمة الثابت بالمربعات الصغرى للقيمتين $4$ و $6$ هي',
          ),
          options: ['$4$', '$5$', '$6$', '$10$'],
          optionsAr: ['$4$', '$5$', '$6$', '$10$'],
          answer: [1],
          explanation: L(
            'The normal equation is $2c = 10$, so $c = 5$, the average of $4$ and $6$.',
            'المعادلة الناظمية $2c = 10$، إذن $c = 5$، وهو متوسط $4$ و $6$.',
          ),
        },
      ),
    ],
    questions: [
      q(
        L(
          'If $Av = 3v$ and $v \\neq 0$, then $3$ is',
          'إذا كان $Av = 3v$ و $v \\neq 0$ فإن $3$',
        ),
        [
          'An eigenvalue of $A$',
          'Always the determinant of $A$',
          'A free variable',
          'The rank of $A$',
        ],
        [
          'قيمة ذاتية لـ $A$',
          'محدد $A$ دائمًا',
          'مجهول حر',
          'رتبة $A$',
        ],
        [0],
        L('The equation $Av = \\lambda v$ with $v \\neq 0$ is the definition of an eigenvalue.', 'المعادلة $Av = \\lambda v$ مع $v \\neq 0$ هي تعريف القيمة الذاتية.'),
      ),
      q(
        L(
          'An $n \\times n$ matrix is diagonalizable when it has',
          'المصفوفة $n \\times n$ قابلة للتقطير عندما تملك',
        ),
        [
          'At least one eigenvalue',
          '$n$ linearly independent eigenvectors',
          'A zero determinant',
          'Only repeated eigenvalues',
        ],
        [
          'قيمة ذاتية واحدة على الأقل',
          '$n$ متجهات ذاتية مستقلة خطيًا',
          'محددًا صفريًا',
          'قيمًا ذاتية مكررة فقط',
        ],
        [1],
        L('Diagonalization needs a basis of eigenvectors, so $n$ independent eigenvectors.', 'التقطير يحتاج قاعدة من المتجهات الذاتية، أي $n$ متجهات ذاتية مستقلة.'),
      ),
      q(
        L(
          'The error after projecting $y$ onto the line of $u$ is',
          'الخطأ بعد إسقاط $y$ على مستقيم $u$',
        ),
        [
          'Parallel to $u$',
          'Orthogonal to $u$',
          'Always zero',
          'Equal to $y$',
        ],
        [
          'موازٍ لـ $u$',
          'عمودي على $u$',
          'صفر دائمًا',
          'مساوٍ لـ $y$',
        ],
        [1],
        L('Orthogonal projection is defined so that $y - \\hat y$ is perpendicular to the line.', 'الإسقاط العمودي معرّف بحيث يكون $y - \\hat y$ عموديًا على المستقيم.'),
      ),
      q(
        L(
          'Least-squares solutions of $Ax = b$ satisfy',
          'حلول المربعات الصغرى لـ $Ax = b$ تحقق',
        ),
        [
          '$Ax = b$ exactly, even when $b$ is outside the column space',
          '$A^T A \\hat x = A^T b$',
          '$A\\hat x = 0$',
          '$\\hat x = b$',
        ],
        [
          '$Ax = b$ تمامًا حتى لو كان $b$ خارج فضاء الأعمدة',
          '$A^T A \\hat x = A^T b$',
          '$A\\hat x = 0$',
          '$\\hat x = b$',
        ],
        [1],
        L('The normal equations $A^T A \\hat x = A^T b$ characterize least-squares solutions.', 'المعادلات الناظمية $A^T A \\hat x = A^T b$ تميّز حلول المربعات الصغرى.'),
      ),
    ],
  },
];

for (const module of modules) {
  const bank = examBanks[module.key];
  if (!bank) continue;
  module.quizLength = bank.quizLength;
  if (bank.shuffleChoices) module.shuffleChoices = true;
  module.questions = [
    // Older questions keep their keys wherever they sit in the bank.
    ...(bank.first ?? []),
    ...module.questions.map((question, i) => ({ ...question, lesson: bank.links[i], ...(bank.first ? { seedKey: i } : {}) })),
    ...bank.extra,
  ];
}

module.exports = {
  id: 'linear-algebra',
  title: L('Linear Algebra', 'الجبر الخطي'),
  showcaseNotice: L(
    'Sample content for demonstration only. This is not real course material.',
    'محتوى تجريبي للعرض التوضيحي فقط. هذه ليست مادة مقرر حقيقية.',
  ),
  description: L(
    'A sample course with short lessons on systems, matrices, vector spaces, and eigenvalues.',
    'مقرر تجريبي فيه دروس قصيرة عن الأنظمة والمصفوفات وفضاءات المتجهات والقيم الذاتية.',
  ),
  detailedDescription: L(
    'This sample shows how a course works on the platform. Every lesson explains an idea, shows a worked example, and asks you to try practice problems with feedback. Each module ends with a sample exam.',
    'يوضح هذا النموذج كيف يعمل المقرر على المنصة. كل درس يشرح فكرة ويعرض مثالًا محلولًا ويطلب حل مسائل تدريب مع تغذية راجعة. وتنتهي كل وحدة بامتحان تجريبي.',
  ),
  image: 'images/linear_algebra.jpg',
  tags: ['algebra', 'linear-algebra'],
  examXP: 20,
  modules,
};
