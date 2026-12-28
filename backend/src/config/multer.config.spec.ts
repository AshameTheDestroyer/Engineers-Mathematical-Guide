import { isImageName } from './multer.config';

describe('isImageName', () => {
  it('accepts plain image names only', () => {
    expect(isImageName('logo_(horizontal).png')).toBe(true);
    expect(isImageName('')).toBe(false);
    expect(isImageName('notes.txt')).toBe(false);
    expect(isImageName('folder/image.png')).toBe(false);
    expect(isImageName('../image.png')).toBe(false);
  });
});
