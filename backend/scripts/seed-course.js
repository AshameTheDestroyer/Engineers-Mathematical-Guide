/** Every seeded course and specialization is showcase content and must carry its notice in both languages. */
function showcaseFields(seed) {
  const notice = seed.showcaseNotice ?? {};
  if (!notice.en?.trim() || !notice.ar?.trim()) {
    throw new Error(`Seeded item ${seed.id} needs a showcaseNotice in English and Arabic.`);
  }
  return { showcase: true, showcaseNotice: { en: notice.en, ar: notice.ar } };
}

module.exports = { showcaseFields };
