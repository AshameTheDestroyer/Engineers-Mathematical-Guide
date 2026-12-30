import { AdminOnly } from 'src/auth/access';
import { Controller, Get, Post, Body, Patch, Param, Delete, UsePipes, ValidationPipe, Query, Req, UseGuards } from '@nestjs/common';
import { OptionalAuthorizedGuard } from 'src/auth/guards/optional-authorized.guard';
import { AuthRequest } from 'src/utils/types';
import { ChapterService } from './chapter.service';
import { CreateChapterDto } from './dto/create-chapter.dto';
import { UpdateChapterDto } from './dto/update-chapter.dto';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { Chapter } from './entities/chapter.entity';
import { QueryOptionsDto } from 'src/query-builder/dto/query-builder.dto';
import { PaginatedResult, QueryOptions } from 'src/query-builder/query-builder.service';

@Controller('chapters')
export class ChapterController {
  constructor(private readonly chapterService: ChapterService) {}

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: 'Create Chapter' })
  @ApiBody({type: CreateChapterDto})
  @ApiResponse({ status: 201, description: 'Chapter Created',type:Chapter })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @UsePipes(ValidationPipe)
  async create(@Body() createChapterDto: CreateChapterDto) : Promise<Chapter> {
    return await this.chapterService.create(createChapterDto);
  }

  @Get()
  @UseGuards(OptionalAuthorizedGuard)
  @ApiOperation({ summary: 'Find Chapters' })
  @ApiResponse({ status: 200,type:[Chapter] })
  @UsePipes(ValidationPipe)
  async findAll(@Query() option: QueryOptionsDto, @Req() request: AuthRequest) : Promise<PaginatedResult<Chapter>> {
    return await this.chapterService.findPage({ ...option, fields: undefined } as QueryOptions<Chapter>, request.userId?.toHexString());
  }

  @Get(':id')
  @UseGuards(OptionalAuthorizedGuard)
  @ApiOperation({ summary: 'Find Chapter' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200,type:Chapter })
  @ApiResponse({ status: 404,description:"NOT FOUND" })
  @UsePipes(ValidationPipe)
  async findOne(@Param('id') id: string, @Req() request: AuthRequest) : Promise<Chapter> {
    return await this.chapterService.findVisible(id, request.userId?.toHexString());
  }

  @Post(':id/copy')
  @AdminOnly()
  @ApiOperation({ summary: 'Copy A Chapter Into A Course' })
  async copy(@Param('id') id: string, @Body() body: { courseId?: string }) {
    return await this.chapterService.copy(id, body?.courseId);
  }

  @Post(':id/release')
  @AdminOnly()
  @ApiOperation({ summary: 'Release A Draft Chapter' })
  async release(@Param('id') id: string) {
    return await this.chapterService.release(id);
  }

  @Patch(':id/questions')
  @AdminOnly()
  @ApiOperation({ summary: 'Set Exam Question Order' })
  async reorderQuestions(@Param('id') id: string, @Body() body: { quizQuestions: string[] }) {
    return await this.chapterService.reorderQuestions(id, body.quizQuestions ?? []);
  }

  @Patch(':id/lessons')
  @AdminOnly()
  @ApiOperation({ summary: 'Set Lesson Order' })
  async reorderLessons(@Param('id') id: string, @Body() body: { lessons: string[] }) {
    return await this.chapterService.reorderLessons(id, body.lessons ?? []);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Update Chapter' })
  @ApiBody({type: UpdateChapterDto})
  @ApiResponse({ status: 201, description: 'Chapter Updated',type:Chapter })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @UsePipes(ValidationPipe)
  async update(@Param('id') id: string, @Body() updateChapterDto: UpdateChapterDto) {
    return await this.chapterService.update(id, updateChapterDto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Delete Chapter' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  @UsePipes(ValidationPipe)
  async remove(@Param('id') id: string) {
    return await this.chapterService.remove(id);
  }
}
