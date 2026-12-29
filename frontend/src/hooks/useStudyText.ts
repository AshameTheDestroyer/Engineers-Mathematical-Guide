import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/study.json";

/** Translated study labels, with `{name}` replaced by the given value. */
export function useStudyText() {
    const { language, GetLocale } = useLocalization();
    return (key: keyof typeof locales, name = "") =>
        GetLocale(locales[key], language).replace("{name}", () => name);
}
