import { ObjectId } from 'mongodb';
import { LocalString } from 'src/utils/local-string';
import { Column, Entity, ObjectIdColumn } from 'typeorm';

@Entity('pages')
export class Page {
  @ObjectIdColumn()
  id: ObjectId;

  @Column()
  slug: string;

  @Column()
  content: LocalString;
}
