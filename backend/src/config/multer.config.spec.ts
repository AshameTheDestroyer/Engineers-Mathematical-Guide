import { resolveUpload } from './multer.config';

describe('resolveUpload', () => {
  it('refuses names that are not plain uploaded images', () => {
    expect(resolveUpload('')).toBeUndefined();
    expect(resolveUpload('notes.txt')).toBeUndefined();
    expect(resolveUpload('folder/image.png')).toBeUndefined();
    expect(resolveUpload('missing-image.png')).toBeUndefined();
  });
});
