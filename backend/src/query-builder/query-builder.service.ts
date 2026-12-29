import { Injectable } from '@nestjs/common';
import { isObjectId } from 'src/utils/object-id';
import { ObjectId } from 'mongodb';
import { MongoRepository, ObjectLiteral } from 'typeorm';

export interface QueryOptions<T> {
  ids?: string[];
  /** Left out of the result and its count. Never read from a request. */
  exclude?: string[];
  fields?: (keyof T)[];
  page?: number;
  limit?: number;
  // relations?: string[]; // Simplified for MongoDB
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class QueryBuilderService<T extends ObjectLiteral> {
  constructor(private readonly repository: MongoRepository<T>) { }

  async buildQuery(options: QueryOptions<T>): Promise<PaginatedResult<T>> {
    // Base query filter
    const filter: any = {};
    
    // ID filtering (MongoDB uses _id)
    if (options.ids && options.ids.length > 0) {
      const objectIds : ObjectId[] = options.ids.filter(isObjectId).map((id) => new ObjectId(id));
      filter._id = { $in: objectIds };
    }
    if (options.exclude?.length) {
      filter._id = { ...filter._id, $nin: options.exclude.filter(isObjectId).map((id) => new ObjectId(id)) };
    }

    // Field selection (projection)
    const projection: any = [];
    if (options.fields && options.fields.length > 0) {
      options.fields.forEach(field => {
        projection.push(field as string);
      });
      // Always include id
      projection.push(`id`);
    }

    // For pagination
    const page = options.page || 1;
    const limit = options.limit || 10;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.repository.find({
        where: filter,
        select: projection,
        skip,
        take: limit,
      }),
      this.repository.count(filter),
    ]);

    return {
      data,
      total,
      page: page,
      limit: limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // For more complex queries, we can add aggregation support
  async buildAggregateQuery(pipeline: any[]): Promise<any[]> {
    return await this.repository.aggregate(pipeline).toArray();
  }
}