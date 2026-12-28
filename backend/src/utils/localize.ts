import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map } from 'rxjs';
import { LocalString } from './local-string';

export type Language = 'en' | 'ar';

export const LANGUAGE_HEADER = 'x-language';

function isLocalString(value: object): value is LocalString {
  const keys = Object.keys(value);
  return (
    keys.length > 0 &&
    keys.every(
      (key) =>
        (key === 'en' || key === 'ar') &&
        ['string', 'undefined'].includes(typeof (value as any)[key]),
    )
  );
}

export function pickLanguage(value: LocalString, language: Language): string {
  return value[language] || value.en || value.ar || '';
}

/** Replaces every { en, ar } value in a response with the requested language. */
export function localize(value: any, language: Language): any {
  if (Array.isArray(value)) return value.map((item) => localize(item, language));
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date || value._bsontype || Buffer.isBuffer(value)) return value;
  if (isLocalString(value)) return pickLanguage(value, language);

  const result: Record<string, any> = {};
  for (const [key, item] of Object.entries(value)) {
    result[key] = localize(item, language);
  }
  if (Array.isArray(result.options) && Array.isArray(result.optionsAr)) {
    if (language === 'ar') {
      result.options = result.options.map(
        (option: string, i: number) => result.optionsAr[i] || option,
      );
    }
    delete result.optionsAr;
  }
  if (Array.isArray(result.practiceOptions) && Array.isArray(result.practiceOptionsAr)) {
    if (language === 'ar') {
      result.practiceOptions = result.practiceOptions.map(
        (option: string, i: number) => result.practiceOptionsAr[i] || option,
      );
    }
    delete result.practiceOptionsAr;
  }
  return result;
}

/** Stores both languages for every localized value in a write. */
export function withBothLanguages<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withBothLanguages) as T;
  if (value === null || typeof value !== 'object') return value;
  const object = value as any;
  if (object instanceof Date || object._bsontype) return value;
  if (object instanceof LocalString || isLocalString(object)) {
    return { en: object.en ?? '', ar: object.ar ?? '' } as T;
  }
  return Object.fromEntries(
    Object.entries(object).map(([key, item]) => [key, withBothLanguages(item)]),
  ) as T;
}

@Injectable()
export class LocalizeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest();
    const language = request.headers?.[LANGUAGE_HEADER];
    if (request.method !== 'GET' || (language !== 'en' && language !== 'ar')) {
      return next.handle();
    }
    return next.handle().pipe(map((body) => localize(body, language)));
  }
}
