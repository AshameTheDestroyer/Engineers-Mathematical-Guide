const ArabicLetter = /[\u0600-\u06FF]/;

/** True when Arabic is on and this text has no Arabic letters, so it is shown in English. */
export function EnglishOnly(language: string, text: string | undefined) {
    return language == "ar" && text != null && text.trim() != "" && !ArabicLetter.test(text);
}
