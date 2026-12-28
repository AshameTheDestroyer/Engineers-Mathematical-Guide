import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DeepPartial, MongoRepository, ObjectLiteral } from 'typeorm';
import { PaginatedResult, QueryBuilderService, QueryOptions } from 'src/query-builder/query-builder.service';
import { toObjectId } from 'src/utils/object-id';
import { withBothLanguages } from 'src/utils/localize';

@Injectable()
export class BaseService<Repo extends ObjectLiteral> {
  constructor(
    private readonly repository: MongoRepository<Repo>,
    private readonly queryBuilder: QueryBuilderService<Repo>
  ) {}

  async create(createDto: DeepPartial<Repo>) : Promise<Repo> {
    const { id, _id, ...data } = createDto as any;
    return (await this.repository.save(withBothLanguages(data))) as Repo;
  }

  async createUnique(createDto: DeepPartial<Repo>, keys: (keyof Repo)[]) : Promise<Repo> {
    const where: any = {};
    for (const key of keys) where[key] = (createDto as any)[key];
    if (await this.repository.findOneBy(where)) {
      throw new ConflictException("The Document Has Been Inserted Before");
    }
    return await this.create(createDto);
  }

  async findAll(options?: QueryOptions<Repo>) : Promise<PaginatedResult<Repo>> {
    return await this.queryBuilder.buildQuery(options || {});
  }

  async findOne(id: string) : Promise<Repo> {
    const doc = await this.repository.findOneBy({_id: toObjectId(id)});
    if(!doc) throw new NotFoundException('There is No Document');
    return doc;
  }

  async update(id: string, updateDto: DeepPartial<Repo>) : Promise<Repo> {
    await this.findOne(id);
    const { id: _ignoredId, _id, ...data } = updateDto as any;
    const changes = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    );
    if (Object.keys(changes).length > 0) {
      await this.repository.updateOne({ _id: toObjectId(id) }, { $set: withBothLanguages(changes) });
    }
    return await this.findOne(id);
  }
  
  async remove(id: string) : Promise<boolean> {
    await this.findOne(id);
    const result = await this.repository.deleteOne({_id: toObjectId(id)});
    if (result.deletedCount > 0) return true;
    Logger.warn(`Could not remove ${id}`);
    throw new ConflictException("There Is No Element")
  }
}
