import { ForbiddenException, Controller, Get, Post, Body, Param, Delete, Patch, Req } from '@nestjs/common';
import { UserEnrolledCoursesService } from './user-enrolled-courses.service';
import { CreateUserEnrolledCourseDto } from './dto/create-user-enrolled-course.dto';
import { UpdateUserEnrolledCourseDto } from './dto/update-user-enrolled-course.dto';
import { UserEnrolledCourse } from './entities/user-enrolled-course.entity';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { Course } from 'src/course/entities/course.entity';
import { CourseService } from 'src/course/course.service';
import { assertOwner, Authenticated, currentUserId } from 'src/auth/access';
import { AuthRequest } from 'src/utils/types';

@Authenticated()
@Controller('user-enrolled-courses')
export class UserEnrolledCoursesController {
  constructor(
    private readonly userEnrolledCoursesService: UserEnrolledCoursesService,
    private readonly courseService: CourseService
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create UserEnrolledCourse' })
  @ApiBody({type: CreateUserEnrolledCourseDto})
  @ApiResponse({ status: 201, description: 'UserEnrolledCourse Created',type:UserEnrolledCourse })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async create(@Body() createUserEnrolledCourseDto: CreateUserEnrolledCourseDto, @Req() request: AuthRequest) : Promise<UserEnrolledCourse> {
    if (createUserEnrolledCourseDto.userId) assertOwner(request, createUserEnrolledCourseDto.userId);
    const course = await this.courseService.findOne(createUserEnrolledCourseDto.courseId);
    if ((course.chapters ?? []).length === 0) {
      throw new ForbiddenException('This course is locked');
    }
    const courseId = course.id.toHexString();
    const enrollment = await this.userEnrolledCoursesService.createUnique({
      userId: currentUserId(request),
      courseId,
      chapterNum: 1,
      lessonNum: 1,
      canDoExam: false,
      progress: 0,
      lastStudied: new Date(),
    }, ['userId', 'courseId']);
    await this.courseService.increaseEnrollmentCount(courseId);
    return enrollment;
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Find Enrolled Courses For A User' })
  @ApiResponse({ status: 200,type:[UserEnrolledCourse] })
  async findAll(@Param('userId') id: string, @Req() request: AuthRequest) : Promise<(Partial<UserEnrolledCourse>&{course:Course}[])> {
    assertOwner(request, id);
    return await this.userEnrolledCoursesService.findForUser(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update Enrollment Progress' })
  @ApiBody({type: UpdateUserEnrolledCourseDto})
  @ApiResponse({ status: 200, type: UserEnrolledCourse })
  async update(@Param('id') id: string, @Body() updateDto: UpdateUserEnrolledCourseDto, @Req() request: AuthRequest) : Promise<UserEnrolledCourse> {
    const enrollment = await this.userEnrolledCoursesService.findOne(id);
    assertOwner(request, enrollment.userId);
    return await this.userEnrolledCoursesService.update(id, { ...updateDto, lastStudied: new Date() });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete UserEnrolledCourse' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  async remove(@Param('id') id: string, @Req() request: AuthRequest) {
    const enrollment = await this.userEnrolledCoursesService.findOne(id);
    assertOwner(request, enrollment.userId);
    const removed = await this.userEnrolledCoursesService.remove(id);
    await this.courseService.decreaseEnrollmentCount(enrollment.courseId);
    return removed;
  }
}
