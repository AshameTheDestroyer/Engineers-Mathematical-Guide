import locales from "@localization/courses_page.json";

export const EnrollmentCountLocale = (count: number) => {
    const text =
        count == 1 ? locales.card["enrollment-one"] : locales.card.enrollment;
    return {
        en: text.en.replace("{count}", String(count)),
        ar: text.ar.replace("{count}", String(count)),
    };
};
