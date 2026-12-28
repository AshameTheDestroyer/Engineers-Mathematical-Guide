import { NotFoundException } from '@nestjs/common';
import { ObjectId } from 'mongodb';

export function isObjectId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
}

export function toObjectId(id: string | ObjectId): ObjectId {
  if (id instanceof ObjectId) return id;
  if (!isObjectId(id)) throw new NotFoundException('There is no document');
  return new ObjectId(id);
}
