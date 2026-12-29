import { AdminOnly, Authenticated, currentUserId } from 'src/auth/access';
import { Controller, Get, Post, Body, Patch, Param, Delete, UsePipes, ValidationPipe, Query, Req, UseGuards, NotFoundException } from '@nestjs/common';
import { LessonService } from './lesson.service';
import { CreateLessonDto, PracticeProblemDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { ApiOperation, ApiBody, ApiResponse, ApiParam } from '@nestjs/swagger';
import { Lesson } from './entities/lesson.entity';
import { QueryOptionsDto } from 'src/query-builder/dto/query-builder.dto';
import { PaginatedResult, QueryOptions } from 'src/query-builder/query-builder.service';
import { AuthRequest } from 'src/utils/types';
import { Matches, ArrayMaxSize, IsArray, IsInt, IsOptional, IsString } from 'class-validator';
import { OptionalAuthorizedGuard } from 'src/auth/guards/optional-authorized.guard';

class PracticeDto {
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  answer?: number[];

  @IsOptional()
  @IsString()
  value?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(16)
  @IsString({ each: true })
  values?: string[];

  @IsOptional()
  @IsString()
  problem?: string;

  /** The generated values the student answered. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsInt({ each: true })
  drawn?: number[];

  /** Lets a repeated request count once. */
  @IsOptional()
  @Matches(/^[\w-]{8,64}$/)
  submission?: string;
}

@Controller('lessons')
export class LessonController {
  constructor(private readonly lessonService: LessonService) {}

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: 'Create Lesson' })
  @ApiBody({type: CreateLessonDto})
  @ApiResponse({ status: 201, description: 'Lesson Created',type:Lesson })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @UsePipes(ValidationPipe)
  async create(@Body() createLessonDto: CreateLessonDto) : Promise<Lesson> {
    return await this.lessonService.createInChapter(createLessonDto);
  }

  @Post('preview-numbers')
  @AdminOnly()
  @ApiOperation({ summary: 'Preview Generated Practice Numbers' })
  preview(@Body() dto: PracticeProblemDto) {
    return this.lessonService.previewDraws(dto);
  }

  @Post(':id/practice/numbers')
  @Authenticated()
  @ApiOperation({ summary: 'Draw New Numbers For A Practice Problem' })
  async redraw(@Param('id') id: string, @Body() dto: PracticeDto, @Req() request: AuthRequest) {
    return await this.lessonService.redraw(id, currentUserId(request), dto.problem);
  }

  @Get()
  @UseGuards(OptionalAuthorizedGuard)
  @ApiOperation({ summary: 'Find Lessons' })
  @ApiResponse({ status: 200,type:[Lesson] })
  @UsePipes(ValidationPipe)
  async findAll(@Query() option: QueryOptionsDto, @Req() request: AuthRequest) : Promise<PaginatedResult<object>> {
    return await this.lessonService.findPage({ ...option, fields: undefined } as QueryOptions<Lesson>, request.userId?.toHexString());
  }

  @Get(':id/admin')
  @AdminOnly()
  @ApiOperation({ summary: 'Find Lesson With Practice Answers' })
  async findOneAdmin(@Param('id') id: string) {
    return await this.lessonService.findAdmin(id);
  }

  @Get(':id')
  @UseGuards(OptionalAuthorizedGuard)
  @ApiOperation({ summary: 'Find Lesson' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200,type:Lesson })
  @ApiResponse({ status: 404,description:"NOT FOUND" })
  @UsePipes(ValidationPipe)
  async findOne(@Param('id') id: string, @Req() request: AuthRequest) {
    const [view] = await this.lessonService.viewsFor([await this.lessonService.findOne(id)], request.userId?.toHexString());
    if (!view) throw new NotFoundException('There is No Document');
    return view;
  }

  @Get(':id/practice')
  @Authenticated()
  async practiceStatus(@Param('id') id: string, @Req() request: AuthRequest) {
    return await this.lessonService.practiceStatus(id, currentUserId(request));
  }

  @Post(':id/practice')
  @Authenticated()
  @UsePipes(ValidationPipe)
  async checkPractice(@Param('id') id: string, @Body() dto: PracticeDto, @Req() request: AuthRequest) {
    return await this.lessonService.checkPractice(id, currentUserId(request), dto.answer ?? [], dto.problem, dto.values ?? dto.value, dto.drawn, dto.submission);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Update Lesson' })
  @ApiBody({type: UpdateLessonDto})
  @ApiResponse({ status: 201, description: 'Lesson Updated',type:Lesson })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @UsePipes(ValidationPipe)
  async update(@Param('id') id: string, @Body() updateLessonDto: UpdateLessonDto) : Promise<Lesson> {
    const { chapterId: _chapterId, ...changes } = updateLessonDto;
    return await this.lessonService.update(id, changes);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Delete Lesson' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  @UsePipes(ValidationPipe)
  async remove(@Param('id') id: string) : Promise<boolean> {
    return await this.lessonService.remove(id);
  }
}
