import { BadRequestException, Body, Controller, Delete, Get, Module, Param, Patch, Post, Query, ValidationPipe } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminOnly } from 'src/auth/access';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { UpdateChapterDto } from 'src/chapter/dto/update-chapter.dto';
import { CreateLessonDto } from 'src/lesson/dto/create-lesson.dto';
import { UpdateLessonDto } from 'src/lesson/dto/update-lesson.dto';
import { CreateQuestionDto } from 'src/question/dto/create-question.dto';
import { UpdateQuestionDto } from 'src/question/dto/update-question.dto';
import { ModuleEditsService } from './module-edits.service';

const pipe = new ValidationPipe({ transform: true, whitelist: true });
const kindOf = (kind: string) => {
  if (kind !== 'lessons' && kind !== 'questions') throw new BadRequestException('Unknown kind of module content');
  return kind;
};
const valid = (metatype: any, body: object) => pipe.transform(body, { type: 'body', metatype });

/** Draft edits, addressed like the live content they stand in for. */
@AdminOnly()
@Controller('module-edits')
export class ModuleEditsController {
  constructor(private readonly edits: ModuleEditsService) {}

  @Get()
  @ApiOperation({ summary: 'List Modules With Draft Edits' })
  list(@Query('courseId') courseId: string) {
    return this.edits.list(String(courseId ?? ''));
  }

  @Post(':id')
  @ApiOperation({ summary: 'Start Draft Edits' })
  start(@Param('id') id: string) {
    return this.edits.start(id);
  }

  @Post(':id/apply')
  @ApiOperation({ summary: 'Apply Draft Edits' })
  apply(@Param('id') id: string) {
    return this.edits.apply(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Discard Draft Edits' })
  discard(@Param('id') id: string) {
    return this.edits.discard(id);
  }

  @Get(':id/chapters/:chapterId')
  async module(@Param('id') id: string) {
    return this.edits.view(await this.edits.find(id));
  }

  @Patch(':id/chapters/:chapterId')
  update(@Param('id') id: string, @Body() dto: UpdateChapterDto) {
    return this.edits.updateModule(id, dto);
  }

  @Patch(':id/chapters/:chapterId/lessons')
  orderLessons(@Param('id') id: string, @Body() body: { lessons: string[] }) {
    return this.edits.reorder(id, 'lessons', body.lessons ?? []);
  }

  @Patch(':id/chapters/:chapterId/questions')
  orderQuestions(@Param('id') id: string, @Body() body: { quizQuestions: string[] }) {
    return this.edits.reorder(id, 'questions', body.quizQuestions ?? []);
  }

  @Get(':id/:kind')
  async content(@Param('id') id: string, @Param('kind') kind: string) {
    const data = await this.edits.content(id, kindOf(kind));
    return { data, total: data.length, page: 1, limit: data.length, totalPages: 1 };
  }

  @Post(':id/:kind')
  async add(@Param('id') id: string, @Param('kind') kind: string, @Body() body: object) {
    const checked = kindOf(kind);
    return this.edits.add(id, checked, await valid(checked === 'lessons' ? CreateLessonDto : CreateQuestionDto, body));
  }

  @Get([':id/:kind/:item', ':id/:kind/:item/admin'])
  find(@Param('id') id: string, @Param('kind') kind: string, @Param('item') item: string) {
    return this.edits.findContent(id, kindOf(kind), item);
  }

  @Patch(':id/:kind/:item')
  async change(@Param('id') id: string, @Param('kind') kind: string, @Param('item') item: string, @Body() body: object) {
    const checked = kindOf(kind);
    return this.edits.edit(id, checked, item, await valid(checked === 'lessons' ? UpdateLessonDto : UpdateQuestionDto, body));
  }

  @Delete(':id/:kind/:item')
  remove(@Param('id') id: string, @Param('kind') kind: string, @Param('item') item: string) {
    return this.edits.remove(id, kindOf(kind), item);
  }
}

@Module({
  controllers: [ModuleEditsController],
  providers: [ModuleEditsService],
  imports: [TypeOrmModule.forFeature([Chapter])],
  exports: [ModuleEditsService],
})
export class ModuleEditsModule {}
