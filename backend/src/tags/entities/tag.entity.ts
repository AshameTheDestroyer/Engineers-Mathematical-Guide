import { ObjectId } from "mongodb";
import { LocalString } from "src/utils/local-string";
import { Column, Entity, ObjectIdColumn } from "typeorm";

@Entity('tags')
export class Tag {
    @ObjectIdColumn()
    id: ObjectId;

    @Column()
    title: LocalString

    @Column()
    counter: number
}
