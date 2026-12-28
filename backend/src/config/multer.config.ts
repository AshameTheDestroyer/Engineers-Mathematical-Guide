import { BadRequestException } from '@nestjs/common';
import { Request, Response } from 'express';
import { existsSync, mkdirSync, statSync, unlinkSync } from 'fs';
import { diskStorage } from 'multer';
import { extname, join, resolve } from 'path';

export const UPLOADS_PATH = resolve(process.cwd(), 'uploads');

const IMAGE_NAME = /^[A-Za-z0-9_-]+\.(jpg|jpeg|png)$/i;

export const multerConfig = {
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB file size limit
  },
  fileFilter: (req: any, file: any, callback: any) => {
    const allowedType = ['image/jpeg', 'image/png'].includes(file.mimetype);
    if (!allowedType || !file.originalname.match(/\.(jpg|jpeg|png)$/i)) {
      return callback(
        new BadRequestException('Only JPG, JPEG, and PNG files are allowed!'),
        false,
      );
    }
    return callback(null, true);
  },
  storage: diskStorage({
    destination: (req, file, callback) => {
      mkdirSync(UPLOADS_PATH, { recursive: true });
      callback(null, UPLOADS_PATH);
    },
    filename: (req: Request, file: any, callback) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const extension = extname(file.originalname).toLowerCase();
      return callback(null, `${file.fieldname}-${uniqueSuffix}${extension}`);
    },
  }),
};

/** Resolves an uploaded image name, refusing anything outside the uploads folder. */
export function resolveUpload(filename: string): string | undefined {
  if (!filename || !IMAGE_NAME.test(filename)) return undefined;
  const filePath = join(UPLOADS_PATH, filename);
  if (!existsSync(filePath) || !statSync(filePath).isFile()) return undefined;
  return filePath;
}

export function sendUpload(filename: string, res: Response) {
  const filePath = resolveUpload(filename);
  if (!filePath) {
    return res.status(404).json({ message: 'Image not found' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(filename, { root: UPLOADS_PATH, dotfiles: 'deny' });
}

export function deleteUpload(filename: string): void {
  const filePath = resolveUpload(filename);
  if (filePath) unlinkSync(filePath);
}
