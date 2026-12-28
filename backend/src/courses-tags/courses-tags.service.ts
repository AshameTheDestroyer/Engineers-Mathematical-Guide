import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/base/base.service';
import { QueryBuilderService } from 'src/query-builder/query-builder.service';
import { MongoRepository } from 'typeorm';
import { CoursesTag } from './entities/courses-tag.entity';
import { ObjectId } from 'mongodb';
import { Course } from 'src/course/entities/course.entity';
import { Tag } from 'src/tags/entities/tag.entity';
import { LocalString } from 'src/utils/local-string';
import { toObjectId } from 'src/utils/object-id';

@Injectable()
export class CoursesTagsService extends BaseService<CoursesTag> {
  constructor(
    @InjectRepository(CoursesTag) private coursesTagRepo: MongoRepository<CoursesTag>,
    @InjectRepository(Course) private courseRepo: MongoRepository<Course>,
    @InjectRepository(Tag) private tagRepo: MongoRepository<Tag>,
    private readonly coursesTagQueryBuilder: QueryBuilderService<CoursesTag>
  ) {
    super(coursesTagRepo,coursesTagQueryBuilder)
  }

  async findAllWithTags(): Promise<(CoursesTag & { tag: Tag })[]> {
    const [links, tags] = await Promise.all([
      this.coursesTagRepo.find(),
      this.tagRepo.find(),
    ]);
    const tagsById = new Map(tags.map((tag) => [tag.id.toHexString(), tag]));
    return links
      .filter((link) => tagsById.has(link.tagId))
      .map((link) => ({ ...link, tag: tagsById.get(link.tagId)! }));
  }

  async setForCourse(courseId: string, titles: LocalString[]) {
    const course = await this.courseRepo.findOneBy({ _id: toObjectId(courseId) });
    if (!course) throw new NotFoundException('There is No Document');
    const id = course.id.toHexString();
    const key = (title: any) => String(typeof title === 'string' ? title : title?.en ?? '').trim().toLowerCase();
    const tags = new Map((await this.tagRepo.find()).map((tag) => [key(tag.title), tag]));
    const links = await this.coursesTagRepo.find({ where: { courseId: id } });
    const wanted = new Set<string>();
    for (const title of titles) {
      const name = key(title);
      if (!name) continue;
      let tag = tags.get(name);
      if (!tag) {
        tag = await this.tagRepo.save({ title: { en: title.en!.trim(), ar: title.ar ?? '' }, counter: 0 });
        tags.set(name, tag);
      } else if (title.ar && title.ar !== tag.title?.ar) {
        await this.tagRepo.updateOne({ _id: tag.id }, { $set: { title: { en: title.en!.trim(), ar: title.ar } } });
      }
      wanted.add(tag.id.toHexString());
    }
    for (const link of links) {
      if (wanted.has(link.tagId)) continue;
      await this.coursesTagRepo.deleteOne({ _id: link.id });
      await this.tagRepo.updateOne({ _id: new ObjectId(link.tagId), counter: { $gt: 0 } }, { $inc: { counter: -1 } });
    }
    const existing = new Set(links.map((link) => link.tagId));
    for (const tagId of wanted) {
      if (existing.has(tagId)) continue;
      await this.coursesTagRepo.save({ courseId: id, tagId });
      await this.tagRepo.updateOne({ _id: new ObjectId(tagId) }, { $inc: { counter: 1 } });
    }
    return await this.findForCourse(id);
  }

  async findForTag(tagId: string) : Promise<(CoursesTag&{course: Course})[]> {
    const coursesInfo : CoursesTag[] = await this.coursesTagRepo.find({where:{tagId}});
    const result : (CoursesTag&{course: Course})[] = [];

    for(const courseInfo of coursesInfo) {
      const doc = (await this.courseRepo.find({where:{_id: new ObjectId(courseInfo.courseId)},select:['id','title','description','enrollmentCount','averageRate']}))[0];
      result.push({course:doc,...courseInfo});
    }
    return result;
  }

  async findForCourse(courseId: string) : Promise<(CoursesTag&{tag: Tag})[]> {
    const coursesInfo : CoursesTag[] = await this.coursesTagRepo.find({where:{courseId}});
    const result : (CoursesTag&{tag: Tag})[] = [];

    for(const courseInfo of coursesInfo) {
      const doc = (await this.tagRepo.find({where:{_id: new ObjectId(courseInfo.tagId)}}))[0];
      result.push({tag:doc,...courseInfo});
    }
    return result;
  }

}
