import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { AdminOnly, Authenticated } from 'src/auth/access';
import { sendUpload } from 'src/config/multer.config';
import { QueryOptionsDto } from 'src/query-builder/dto/query-builder.dto';
import { QueryOptions } from 'src/query-builder/query-builder.service';
import { AuthRequest } from 'src/utils/types';
import { LearningTrack } from './entities/learning-track.entity';
import { LearningTrackService } from './learning-track.service';
import { CreateLearningTrackDto, UpdateLearningTrackDto } from './dto/learning-track.dto';

@Controller('learning-tracks')
export class LearningTrackController {
  constructor(private readonly learningTrackService: LearningTrackService) {}

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: 'Create Learning Track' })
  @ApiResponse({ status: 201, type: LearningTrack })
  async create(@Body() dto: CreateLearningTrackDto) {
    return await this.learningTrackService.create(dto);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Update Learning Track' })
  @ApiResponse({ status: 200, type: LearningTrack })
  async update(@Param('id') id: string, @Body() dto: UpdateLearningTrackDto) {
    return await this.learningTrackService.update(id, dto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Delete Learning Track' })
  async remove(@Param('id') id: string) {
    return await this.learningTrackService.remove(id);
  }

  @Get()
  @ApiOperation({ summary: 'Find Learning Tracks' })
  @ApiResponse({ status: 200, type: [LearningTrack] })
  async findAll(@Query() option: QueryOptionsDto) {
    return await this.learningTrackService.findAll(
      option as QueryOptions<LearningTrack>,
    );
  }

  @Get('images/:filename')
  @ApiOperation({ summary: "Get Learning Track's image" })
  getImage(@Param('filename') filename: string, @Res() res: Response) {
    return sendUpload(filename, res);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Find Learning Track' })
  @ApiResponse({ status: 200, type: LearningTrack })
  async findOne(@Param('id') id: string) {
    return await this.learningTrackService.findOne(id);
  }

  @Get(':id/users')
  @ApiOperation({ summary: 'Find Users Specialized In A Learning Track' })
  async findUsers(@Param('id') id: string) {
    return await this.learningTrackService.findUsers(id);
  }

  @Post(':id/specialization')
  @Authenticated()
  @ApiOperation({ summary: 'Specialize In A Learning Track' })
  async specialize(@Param('id') id: string, @Req() request: AuthRequest) {
    return await this.learningTrackService.specialize(id, request.userId);
  }

  @Delete(':id/specialization')
  @Authenticated()
  @ApiOperation({ summary: 'Leave A Learning Track' })
  async despecialize(@Param('id') id: string, @Req() request: AuthRequest) {
    return await this.learningTrackService.despecialize(id, request.userId);
  }
}
