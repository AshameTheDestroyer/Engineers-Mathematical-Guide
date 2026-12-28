import { ObjectId } from 'mongodb';
import { localize, withBothLanguages } from './localize';

describe('localize', () => {
  it('serves the requested language and falls back to English', () => {
    const id = new ObjectId();
    const result = localize(
      { id, title: { en: 'Linear Algebra', ar: 'الجبر الخطي' }, description: { en: 'Text', ar: '' } },
      'ar',
    );
    expect(result).toEqual({ id, title: 'الجبر الخطي', description: 'Text' });
    expect(result.id).toBe(id);
  });

  it('localizes question options', () => {
    const question = { options: ['A', 'B'], optionsAr: ['أ', ''] };
    expect(localize(question, 'ar')).toEqual({ options: ['أ', 'B'] });
    expect(localize(question, 'en')).toEqual({ options: ['A', 'B'] });
  });

  it('stores both languages', () => {
    expect(withBothLanguages({ title: { en: 'Hi' } })).toEqual({ title: { en: 'Hi', ar: '' } });
  });
});
