import { BadRequestException } from '@nestjs/common';
import { Collection, Document, ObjectId } from 'mongodb';
import { isImageName } from 'src/config/multer.config';
import { MongoDriver } from 'typeorm/driver/mongodb/MongoDriver';
import { MongoRepository, ObjectLiteral } from 'typeorm';
import { isObjectId } from './object-id';

/** Raw access to another collection for keeping references consistent. */
export function collectionOf(
  repository: MongoRepository<ObjectLiteral>,
  name: string,
): Collection<Document> {
  const driver = repository.manager.connection.driver as MongoDriver;
  return driver.queryRunner!.databaseConnection.db(driver.database).collection(name) as any;
}

export const objectIds = (ids: string[] | undefined) =>
  (ids ?? []).filter(isObjectId).map((id) => new ObjectId(id));

export function checkImageName(value: unknown): string {
  if (value === '' || value == null) return '';
  if (typeof value !== 'string' || !isImageName(value)) {
    throw new BadRequestException('Invalid image name');
  }
  return value;
}

export function defined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}
