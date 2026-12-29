import { AsyncLocalStorage } from 'async_hooks';

/** Arabic forms of the titles that one piece of work put into its messages. */
export type Titles = Map<string, string>;
const books = new AsyncLocalStorage<Titles>();

export const rememberTitles = <T>(titles: Titles, work: () => T): T => books.run(titles, work);

/** The title as English messages give it. */
export function nameInMessage(title: any, fallback: string, kind: 'module' | 'lesson' = 'module'): string {
  const name: string = (typeof title === 'string' ? title : title?.en || title?.ar)?.trim() || fallback;
  const book = books.getStore();
  const arabic = typeof title?.ar === 'string' ? title.ar.trim() : '';
  if (book && arabic) {
    book.set(`${kind}:${name}`, arabic);
  }
  return name;
}

export const arabicTitle = (titles: Titles | undefined, name: string, kind: 'module' | 'lesson') =>
  titles?.get(`${kind}:${name}`) ?? name;
