import { AdminOnly } from 'src/auth/access';
import { Controller, Get, Post, Body, Patch, Param, Delete, UsePipes, ValidationPipe, Query, Req, UseGuards } from '@nestjs/common';
import { OptionalAuthorizedGuard } from 'src/auth/guards/optional-authorized.guard';
import { AuthRequest } from 'src/utils/types';
import { QuestionService } from './question.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { ApiOperation, ApiBody, ApiResponse, ApiParam } from '@nestjs/swagger';
import { Question } from './entities/question.entity';
import { toPublicQuestion } from './exam-grading';
import { QueryOptionsDto } from 'src/query-builder/dto/query-builder.dto';
import { PaginatedResult, QueryOptions } from 'src/query-builder/query-builder.service';

@Controller('questions')
export class QuestionController {
  constructor(private readonly questionService: QuestionService) {}

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: 'Create Question' })
  @ApiBody({type: CreateQuestionDto})
  @ApiResponse({ status: 201, description: 'Question Created',type:Question })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @UsePipes(ValidationPipe)
  async create(@Body() createQuestionDto: CreateQuestionDto) : Promise<Question> {
    return await this.questionService.create(createQuestionDto);
  }

  @Get()
  @UseGuards(OptionalAuthorizedGuard)
  @ApiOperation({ summary: 'Find Questions' })
  @ApiResponse({ status: 200,type:[Question] })
  @UsePipes(ValidationPipe)
  async findAll(@Query() option: QueryOptionsDto, @Req() request: AuthRequest) : Promise<PaginatedResult<ReturnType<typeof toPublicQuestion>>> {
    const page = await this.questionService.findVisible({ ...option, fields: undefined } as QueryOptions<Question>, request.userId?.toHexString());
    return { ...page, data: page.data.map(toPublicQuestion) };
  }

  @Get(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Find Question With Its Answer' })
  @ApiResponse({ status: 200, type: Question })
  async findOne(@Param('id') id: string): Promise<Question> {
    return await this.questionService.findOne(id);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Update Question' })
  @ApiBody({type: UpdateQuestionDto})
  @ApiResponse({ status: 201, description: 'Question Updated',type:Question })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @UsePipes(ValidationPipe)
  async update(@Param('id') id: string, @Body() updateQuestionDto: UpdateQuestionDto) : Promise<Question> {
    return await this.questionService.update(id, updateQuestionDto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Delete Question' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  @UsePipes(ValidationPipe)
  async remove(@Param('id') id: string) : Promise<boolean> {
    return await this.questionService.remove(id);
  }
}
