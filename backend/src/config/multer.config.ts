import { BadRequestException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Response } from 'express';
import { Client } from 'minio';
import { StorageEngine } from 'multer';
import { extname } from 'path';

const IMAGE_NAME = /^[A-Za-z0-9_()-]+\.(jpg|jpeg|png|webp)$/i;
const UPLOAD_NAME = /^[a-zA-Z]+-\d+-[a-f0-9]+\.(jpg|jpeg|png)$/;

const CONTENT_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export const IMAGE_BUCKET = process.env.MINIO_BUCKET || 'mathware-images';

let client: Client | undefined;
let ready: Promise<void> | undefined;

function storage(): Client {
  client ??= new Client({
    endPoint: process.env.MINIO_ENDPOINT || '127.0.0.1',
    port: Number(process.env.MINIO_PORT || 9000),
    useSSL: process.env.MINIO_USE_SSL === 'true',
    accessKey: process.env.MINIO_ACCESS_KEY || 'mathware',
    secretKey: process.env.MINIO_SECRET_KEY || 'mathware-minio',
  });
  return client;
}

export function ensureImageBucket(): Promise<void> {
  ready ??= (async () => {
    if (!(await storage().bucketExists(IMAGE_BUCKET))) {
      await storage().makeBucket(IMAGE_BUCKET);
    }
  })().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}

export function isImageName(filename: string): boolean {
  return !!filename && IMAGE_NAME.test(filename);
}

const minioStorage: StorageEngine = {
  _handleFile(_req, file, callback) {
    const chunks: Buffer[] = [];
    file.stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    file.stream.on('error', (error) => callback(error));
    file.stream.on('end', async () => {
      try {
        const body = Buffer.concat(chunks);
        const extension = extname(file.originalname).toLowerCase();
        const filename = `${file.fieldname}-${Date.now()}-${randomBytes(6).toString('hex')}${extension}`;
        await ensureImageBucket();
        await storage().putObject(IMAGE_BUCKET, filename, body, body.length, {
          'Content-Type': CONTENT_TYPES[extension],
        });
        callback(null, { filename, size: body.length });
      } catch (error) {
        Logger.error(`Could not store image: ${(error as Error)?.message}`);
        callback(new ServiceUnavailableException('Image storage is unavailable'));
      }
    });
  },
  _removeFile(_req, file, callback) {
    storage()
      .removeObject(IMAGE_BUCKET, file.filename)
      .then(() => callback(null), callback);
  },
};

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
  storage: minioStorage,
};

export async function sendUpload(filename: string, res: Response) {
  const notFound = () => res.status(404).json({ message: 'Image not found' });
  if (!isImageName(filename)) return notFound();
  try {
    await ensureImageBucket();
    const stream = await storage().getObject(IMAGE_BUCKET, filename);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', CONTENT_TYPES[extname(filename).toLowerCase()]);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    stream.on('error', () => res.destroy());
    return stream.pipe(res);
  } catch (error: any) {
    if (error?.code === 'NoSuchKey' || error?.code === 'NotFound') return notFound();
    Logger.error(`Could not read image ${filename}: ${error?.message}`);
    return res.status(503).json({ message: 'Image storage is unavailable' });
  }
}

/** Removes an uploaded image. Seeded app images are shared and kept. */
export function deleteUpload(filename: string): void {
  if (!filename || !UPLOAD_NAME.test(filename)) return;
  storage()
    .removeObject(IMAGE_BUCKET, filename)
    .catch((error) => Logger.warn(`Could not delete image ${filename}: ${error?.message}`));
}
