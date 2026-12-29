import { arabicTitle, Titles } from './titles';

/*
 * Arabic wording for every refusal an author can meet. In a pattern,
 * {#} is a number, {M} and {L} are module and lesson titles, and {F} is a list of needs.
 */

const M = 'الوحدة «{M}»';

/** What a lesson, question or practice problem still needs. */
export const NEEDS: [string, string][] = [
  ['a title in English and Arabic', 'عنوان بالإنجليزية والعربية'],
  ['teaching text in English and Arabic', 'محتوى تعليمي بالإنجليزية والعربية'],
  ['at least one practice problem', 'مسألة تدريب واحدة على الأقل'],
  ['a question in English and Arabic', 'سؤال بالإنجليزية والعربية'],
  ['question text in English and Arabic', 'نص سؤال بالإنجليزية والعربية'],
  ['{#} to {#} choices (it has {#})', 'ما بين {#} و{#} خيارات (العدد الحالي {#})'],
  ['every choice in English and Arabic', 'كل خيار بالإنجليزية والعربية'],
  ['two to four choices, each in English and Arabic', 'ما بين خيارين وأربعة خيارات، كل منها بالإنجليزية والعربية'],
  ['a correct choice', 'خيار صحيح'],
  ['an explanation in English and Arabic', 'شرح للإجابة بالإنجليزية والعربية'],
  ['at least 1 point', 'نقطة خبرة واحدة على الأقل'],
  ['a valid expected value (a whole number, decimal or fraction)', 'قيمة متوقعة صالحة (عدد صحيح أو عشري أو كسر)'],
  ['a tolerance that is a valid number of 0 or more', 'هامش سماح يكون عددًا صالحًا لا يقل عن 0'],
  ['a vector of 2 to 6 entries', 'متجه من 2 إلى 6 عناصر'],
  ['a matrix of at most 4 rows and 4 columns with at least 2 entries', 'مصفوفة لا تتجاوز 4 صفوف و4 أعمدة وفيها عنصران على الأقل'],
  ['a valid number in every entry', 'عدد صالح في كل عنصر'],
  ['a valid expected expression of at most 200 characters', 'عبارة متوقعة صحيحة لا تتجاوز 200 حرف'],
  ['an expected expression with at most 3 different variables', 'عبارة متوقعة فيها 3 متغيرات مختلفة على الأكثر'],
  ['an expected expression that has a value at enough points between -8 and 8', 'عبارة متوقعة لها قيمة عند عدد كافٍ من النقاط بين سالب 8 و8'],
  ['at most {#} rejected expressions', '{#} عبارات مرفوضة على الأكثر'],
  ['rejected expressions that are valid and use only the expected variables', 'عبارات مرفوضة صحيحة لا تستخدم إلا متغيرات العبارة المتوقعة'],
  ['rejected expressions that differ from the expected one', 'عبارات مرفوضة تختلف عن العبارة المتوقعة'],
  ['at least one parameter', 'متغير واحد على الأقل'],
  ['at most 3 parameters', '3 متغيرات على الأكثر'],
  ['parameter names of up to 12 Latin letters or digits that start with a letter and are not reserved words', 'أسماء متغيرات من 12 حرفًا لاتينيًا أو رقمًا على الأكثر، تبدأ بحرف ولا تكون من الكلمات المحجوزة'],
  ['a different name for each parameter', 'اسم مختلف لكل متغير'],
  ['whole-number ranges between -100000 and 100000 with the minimum not above the maximum', 'نطاقات من أعداد صحيحة بين سالب 100000 و100000 لا يزيد فيها الحد الأدنى على الحد الأعلى'],
  ['at most 20 values in each range', '20 قيمة على الأكثر في كل نطاق'],
  ['only placeholders that name a parameter', 'مواضع إدراج تسمّي متغيرات معرّفة فقط'],
  ['the same placeholders in English and Arabic', 'مواضع الإدراج نفسها بالإنجليزية والعربية'],
  ['a valid formula over its parameters', 'صيغة صحيحة تعتمد على متغيراتها'],
  ['a formula that gives a finite result for every combination', 'صيغة تعطي نتيجة منتهية لكل تركيبة من القيم'],
  ['a tolerance above 0 because its formula gives results that need rounding', 'هامش سماح أكبر من 0 لأن صيغتها تعطي نتائج تحتاج إلى تقريب'],
];

export const MESSAGES: [string, string][] = [
  ['Add at least one module.', 'أضف وحدة واحدة على الأقل.'],
  ['Module {#} does not exist.', 'الوحدة {#} غير موجودة.'],
  ['Module "{M}" needs a title and description in English and Arabic.', `تحتاج ${M} إلى عنوان ووصف بالإنجليزية والعربية.`],
  ['Module "{M}" needs at least one lesson.', `تحتاج ${M} إلى درس واحد على الأقل.`],
  ['Module "{M}": lesson {#} does not exist.', `${M}: الدرس {#} غير موجود.`],
  ['Module "{M}", lesson "{L}" needs {F}.', `${M}، الدرس «{L}» يحتاج إلى: {F}.`],
  ['Module "{M}" needs an exam duration above 0 minutes.', `تحتاج ${M} إلى مدة امتحان أكبر من 0 دقيقة.`],
  ['Module "{M}" needs at least one exam question.', `تحتاج ${M} إلى سؤال امتحان واحد على الأقل.`],
  ['Module "{M}" asks {#} questions per attempt, and deleting this question would leave only {#}. Lower questions per attempt to {#} or fewer first.',
    `عدد الأسئلة في كل محاولة في ${M} هو {#}، وحذف هذا السؤال يُبقي {#} فقط. خفّض أولًا عدد الأسئلة في كل محاولة إلى {#} أو أقل.`],
  ['Module "{M}" needs questions per attempt to be a whole number from 1 to {#}, no more than its {#} exam question(s). It is set to {#}.',
    `في ${M} يجب أن يكون عدد الأسئلة في كل محاولة عددًا صحيحًا من 1 إلى {#}، فلا يتجاوز عدد أسئلة الامتحان وهو {#}. القيمة الحالية {#}.`],
  ['Module "{M}" needs questions per attempt to be a whole number only once the module has questions, no more than its {#} exam question(s). It is set to {#}.',
    `في ${M} لا يمكن تحديد عدد الأسئلة في كل محاولة إلا بعد إضافة أسئلة. عدد أسئلة الامتحان {#} والقيمة الحالية {#}.`],
  ['Module "{M}": exam question {#} does not exist.', `${M}: سؤال الامتحان {#} غير موجود.`],
  ['Module "{M}", exam question {#} needs {F}.', `${M}، سؤال الامتحان {#} يحتاج إلى: {F}.`],
  ['Module "{M}" needs an attempt limit that is a whole number from 1 to 1000.', `في ${M} يجب أن يكون الحد الأقصى للمحاولات عددًا صحيحًا من 1 إلى 1000.`],
  ['Module "{M}" needs a waiting period that is a whole number of minutes from 1 to 525600.', `في ${M} يجب أن تكون مدة الانتظار عددًا صحيحًا من الدقائق من 1 إلى 525600.`],

  ['The course needs an English title.', 'يحتاج المقرر إلى عنوان بالإنجليزية.'],
  ['The course needs an Arabic title.', 'يحتاج المقرر إلى عنوان بالعربية.'],
  ['The course needs an English description.', 'يحتاج المقرر إلى وصف بالإنجليزية.'],
  ['The course needs an Arabic description.', 'يحتاج المقرر إلى وصف بالعربية.'],
  ['The course needs an Arabic detailed description because the English one is filled in.', 'يحتاج المقرر إلى وصف مفصل بالعربية لأن الوصف الإنجليزي مدوَّن.'],
  ['This showcase course needs an English showcase notice.', 'يحتاج هذا المقرر التجريبي إلى تنبيه بالإنجليزية.'],
  ['This showcase course needs an Arabic showcase notice.', 'يحتاج هذا المقرر التجريبي إلى تنبيه بالعربية.'],
  ['This change was not saved because the course is published.', 'لم يُحفظ هذا التغيير لأن المقرر منشور.'],
  ['To make this change, unpublish the course first.', 'لإجراء هذا التغيير ألغِ نشر المقرر أولًا.'],
  ['Create the course as unpublished, add its content, then publish it.', 'أنشئ المقرر غير منشور، وأضف محتواه، ثم انشره.'],
  ['This course cannot be published yet.', 'لا يمكن نشر هذا المقرر بعد.'],
  ['This module cannot be released yet.', 'لا يمكن إتاحة هذه الوحدة بعد.'],
  ['This module is already released', 'هذه الوحدة متاحة من قبل.'],

  ['Module order must include each module of this course once', 'يجب أن يضم ترتيب الوحدات كل وحدة من هذا المقرر مرة واحدة.'],
  ['Lesson order must include each lesson of this module once', 'يجب أن يضم ترتيب الدروس كل درس من هذه الوحدة مرة واحدة.'],
  ['Question order must include each exam question of this module once', 'يجب أن يضم ترتيب الأسئلة كل سؤال امتحان من هذه الوحدة مرة واحدة.'],
  ['A module cannot move to another course', 'لا يمكن نقل الوحدة إلى مقرر آخر.'],
  ['A question cannot move to another module', 'لا يمكن نقل السؤال إلى وحدة أخرى.'],
  ['An exam question can only link to a lesson of its own module', 'لا يرتبط سؤال الامتحان إلا بدرس من وحدته نفسها.'],
  ['This generated problem needs {F}.', 'تحتاج مسألة الأرقام العشوائية هذه إلى: {F}.'],
  ['Invalid lessonType reading OR video', 'نوع الدرس غير صالح، ويجب أن يكون قراءة أو فيديو.'],
  ['LessonType is required', 'نوع الدرس مطلوب.'],
  ['en text must be a string', 'القيمة الإنجليزية يجب أن تكون نصًا.'],
  ['ar text must be a string', 'القيمة العربية يجب أن تكون نصًا.'],

  ['Module "{M}" has draft edits. Make changes in those draft edits, or apply or discard them first.',
    `لدى ${M} تعديلات مسودة مفتوحة. أجرِ التغييرات داخل تعديلات المسودة تلك، أو طبّقها أو تجاهلها أولًا.`],
  ['Unknown kind of module content', 'نوع محتوى الوحدة غير معروف.'],
  ['These draft edits changed meanwhile. Reload and try again.', 'تغيّرت تعديلات المسودة في الأثناء. أعد تحميل الصفحة وحاول مجددًا.'],
  ['This module has no draft edits', 'ليست لهذه الوحدة تعديلات مسودة.'],
  ['This module is still a draft, so edit it directly', 'ما زالت هذه الوحدة مسودة، فعدّلها مباشرة.'],
  ['This module already has draft edits', 'لهذه الوحدة تعديلات مسودة من قبل.'],
  ['These draft edits cannot be applied yet.', 'لا يمكن تطبيق تعديلات المسودة هذه بعد.'],

  ['Module "{M}" can only be scheduled in a published course.', `لا يمكن جدولة ${M} إلا في مقرر منشور.`],
  ['Module "{M}" has no draft to schedule.', `ليست لدى ${M} مسودة لجدولتها.`],
  ['Choose a future date and time to release module "{M}".', `اختر تاريخًا ووقتًا في المستقبل لإتاحة ${M}.`],
  ['Choose an existing course for the copy of this module', 'اختر مقررًا موجودًا لنسخة هذه الوحدة.'],
  ['This student is not blocked in this module', 'هذا الطالب غير محجوب في هذه الوحدة.'],

  ['There is No Document', 'هذا العنصر غير موجود.'],
  ['There is no document', 'هذا العنصر غير موجود.'],
  ['There Is No Element', 'هذا العنصر غير موجود.'],
  ['The Document Has Been Inserted Before', 'هذا العنصر موجود من قبل.'],
  ['Invalid image name', 'اسم الصورة غير صالح.'],
  ['An image file is required', 'اختر ملف صورة.'],
  ['Image storage is unavailable', 'خدمة تخزين الصور غير متاحة حاليًا.'],
  ['Only JPG, JPEG, and PNG files are allowed!', 'يُسمح فقط بصور JPG وPNG.'],
  ['File too large', 'حجم الملف كبير جدًا.'],
  ['Password must be {#} to {#} characters long', 'يجب أن تتكون كلمة المرور من {#} إلى {#} حرفًا.'],

  ['Pass the exam of your current module to unlock this module', 'اجتز امتحان وحدتك الحالية لفتح هذه الوحدة.'],
  ['This lesson has no such practice problem', 'ليست في هذا الدرس مسألة تدريب كهذه.'],
  ['Enroll in this course first', 'سجّل في هذا المقرر أولًا.'],
  ['The numbers of this problem changed.', 'تغيّرت أرقام هذه المسألة.'],
  ['Enter a valid mathematical expression.', 'أدخل عبارة رياضية صحيحة.'],
  ['Enter a whole number, a decimal or a fraction.', 'أدخل عددًا صحيحًا أو عشريًا أو كسرًا.'],
  ['The release failed {#} times. The last error: {L}', 'فشلت الإتاحة {#} مرات. آخر خطأ: {L}'],
  ['Fill every box with a whole number, a decimal or a fraction.', 'املأ كل خانة بعدد صحيح أو عشري أو كسر.'],
];

const HOLE = /(\{#\}|\{M\}|\{L\}|\{F\})/;
const HOLES: Record<string, string> = { '{#}': '(-?[\\d.]+(?:e[+-]?\\d+)?|NaN|-?Infinity)', '{M}': '([\\s\\S]*?)', '{L}': '([\\s\\S]*)', '{F}': '([\\s\\S]+)' };

type Pattern = { match: RegExp; holes: string[]; arabic: string };
const compile = (table: [string, string][]): Pattern[] => table.map(([english, arabic]) => {
  const parts = english.split(HOLE);
  return {
    match: new RegExp(`^${parts.map((part, i) => (i % 2 ? HOLES[part] : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`),
    holes: parts.filter((_, i) => i % 2),
    arabic,
  };
});
const needs = compile(NEEDS);
const messages = compile(MESSAGES);

function need(text: string): string | undefined {
  const problem = /^practice problem (\d+) to have ([\s\S]+)$/.exec(text);
  if (problem) {
    const inner = list(problem[2], ', ', '، و');
    return inner && `أن يتوفر في مسألة التدريب ${problem[1]} (${inner})`;
  }
  return fill(needs, text);
}

/** Splits a joined list. One need may itself contain the separator. */
function list(text: string, separator: string, joiner: string): string | undefined {
  const parts = text.split(separator);
  const out: string[] = [];
  for (let start = 0; start < parts.length;) {
    let end = start + 1;
    let found: string | undefined;
    for (; end <= parts.length; end++) {
      found = need(parts.slice(start, end).join(separator));
      if (found) break;
    }
    if (!found) return undefined;
    out.push(found);
    start = end;
  }
  return out.join(joiner);
}

function fill(table: Pattern[], text: string, titles?: Titles): string | undefined {
  for (const { match, holes, arabic } of table) {
    const found = match.exec(text);
    if (!found) continue;
    const numbers: string[] = [];
    const named: Record<string, string> = {};
    let complete = true;
    holes.forEach((hole, i) => {
      const value = found[i + 1];
      if (hole === '{#}') numbers.push(value.startsWith('-') ? `\u2066${value}\u2069` : value);
      else if (hole === '{F}') {
        const translated = list(value, '; ', '؛ ');
        if (translated) named[hole] = translated;
        else complete = false;
      } else named[hole] = arabicTitle(titles, value, hole === '{M}' ? 'module' : 'lesson');
    });
    if (complete) return arabic.replace(/\{#\}|\{M\}|\{L\}|\{F\}/g, (hole) => (hole === '{#}' ? numbers.shift()! : named[hole]));
  }
}

/** The message in Arabic, or undefined when it has no wording of its own. */
export function inArabic(message: string, titles?: Titles): string | undefined {
  if (typeof message !== 'string' || message.length > 50_000) return undefined;
  // Field checks inside lists name the path of the field first.
  const nested = /^(?:[\w-]+\.)+((?:en|ar) text must be a string)$/.exec(message);
  return fill(messages, nested ? nested[1] : message, titles);
}

/** A short Arabic message for the kind of error. */
export function kindInArabic(status: number): string {
  switch (status) {
    case 400: case 422: return 'بعض القيم غير صالحة أو ناقصة. راجع البيانات وحاول مجددًا.';
    case 401: return 'انتهت جلستك. سجّل الدخول مجددًا.';
    case 403: return 'ليست لديك صلاحية لتنفيذ هذا الإجراء.';
    case 404: return 'العنصر المطلوب غير موجود.';
    case 409: return 'يتعارض هذا الطلب مع بيانات موجودة أو تغيّرت للتو. راجع البيانات وحاول مجددًا.';
    case 413: return 'حجم البيانات أو الملف كبير جدًا.';
    case 429: return 'طلبات كثيرة. انتظر قليلًا ثم حاول مجددًا.';
  }
  return status >= 500 ? 'حدث خطأ في الخادم. حاول مجددًا لاحقًا.' : 'تعذّر تنفيذ الطلب. حاول مجددًا.';
}

export function refusalsInArabic(given: unknown, status: number, titles?: Titles): string[] {
  const all = Array.isArray(given) ? given : [given];
  const translated = all.map((message) => inArabic(message, titles) ?? kindInArabic(status));
  return translated.length ? [...new Set(translated)] : [kindInArabic(status)];
}
