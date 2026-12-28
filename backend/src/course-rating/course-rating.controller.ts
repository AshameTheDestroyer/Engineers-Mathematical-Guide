import { Controller, Get, Post, Body, Patch, Param, Delete, Req } from '@nestjs/common';
import { CourseRatingService } from './course-rating.service';
import { CreateCourseRatingDto } from './dto/create-course-rating.dto';
import { UpdateCourseRatingDto } from './dto/update-course-rating.dto';
import { CourseService } from 'src/course/course.service';
import { CourseRating } from './entities/course-rating.entity';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { PublicUser } from 'src/user/user.service';
import { Course } from 'src/course/entities/course.entity';
import { assertOwner, Authenticated, currentUserId } from 'src/auth/access';
import { AuthRequest } from 'src/utils/types';

@Controller('course-rating')
export class CourseRatingController {
  constructor(
    private readonly courseRatingService: CourseRatingService,
    private readonly courseService: CourseService,
  ) {}

  @Post()
  @Authenticated()
  @ApiOperation({ summary: 'Create CourseRating' })
  @ApiBody({type: CreateCourseRatingDto})
  @ApiResponse({ status: 201, description: 'Course Rating Created',type:CourseRating })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async create(@Body() createCourseRatingDto: CreateCourseRatingDto, @Req() request: AuthRequest) : Promise<CourseRating> {
    if (createCourseRatingDto.userId) assertOwner(request, createCourseRatingDto.userId);
    await this.courseService.findOne(createCourseRatingDto.courseId);
    const doc = await this.courseRatingService.createUnique(
      { ...createCourseRatingDto, userId: currentUserId(request) },
      ['userId', 'courseId'],
    );
    await this.courseService.addRating(createCourseRatingDto.courseId,createCourseRatingDto.rating);
    return doc;
  }

  @Get('to-course/:id')
  @ApiOperation({ summary: 'Find Course Ratings For A Course' })
  @ApiResponse({ status: 200 })
  async findForCourse(@Param('id') id: string) : Promise<(CourseRating & {user: PublicUser})[]> {
    return await this.courseRatingService.findForCourse(id);
  }
  
  @Get('to-user/:id')
  @Authenticated()
  @ApiOperation({ summary: 'Find Course Ratings For A User' })
  @ApiResponse({ status: 200 })
  async findForUser(@Param('id') id: string, @Req() request: AuthRequest) : Promise<(CourseRating & {course: Course})[]> {
    assertOwner(request, id);
    return await this.courseRatingService.findForUser(id);
  }
  
  @Get(':id')
  @ApiOperation({ summary: 'Find Course Rating' })
  @ApiResponse({ status: 200, type: CourseRating })
  async findOne(@Param('id') id: string) : Promise<CourseRating> {
    return await this.courseRatingService.findOne(id);
  }

  @Patch(':id')
  @Authenticated()
  @ApiOperation({ summary: 'Update CourseRating' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiBody({
    required: true,
    type: UpdateCourseRatingDto
  })
  @ApiResponse({ status: 200,type:CourseRating })
  async update(@Param('id') id: string, @Body() updateCourseRatingDto: UpdateCourseRatingDto, @Req() request: AuthRequest) : Promise<CourseRating> {
    const oldRating = await this.courseRatingService.findOne(id);
    assertOwner(request, oldRating.userId);
    if(updateCourseRatingDto.rating != null) {
      await this.courseService.changeRating(oldRating.courseId,oldRating.rating,updateCourseRatingDto.rating);
    }
    return await this.courseRatingService.update(id, {
      rating: updateCourseRatingDto.rating,
      feedback: updateCourseRatingDto.feedback,
    });
  }

  @Delete(':id')
  @Authenticated()
  @ApiOperation({ summary: 'Delete CourseRating' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  async remove(@Param('id') id: string, @Req() request: AuthRequest) : Promise<boolean> {
    const rating = await this.courseRatingService.findOne(id);
    assertOwner(request, rating.userId);
    await this.courseService.deleteRating(rating.courseId,rating.rating);
    return await this.courseRatingService.remove(id);
  }
}
