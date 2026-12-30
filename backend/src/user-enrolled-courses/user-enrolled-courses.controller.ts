import { ForbiddenException, Controller, Get, Post, Body, Param, Delete, Patch, Req } from '@nestjs/common';
import { UserEnrolledCoursesService } from './user-enrolled-courses.service';
import { CreateUserEnrolledCourseDto } from './dto/create-user-enrolled-course.dto';
import { CompleteLessonDto, StartExamDto, UpdateExamDto } from './dto/progress.dto';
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
    if (!(await this.courseService.isOffered(course)) || (course.chapters ?? []).length === 0) {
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

  @Get('exam')
  @ApiOperation({ summary: 'Find My Current Exam' })
  findExam(@Req() request: AuthRequest) {
    return this.userEnrolledCoursesService.findExam(currentUserId(request));
  }

  @Get('exam/access/:chapterId')
  @ApiOperation({ summary: 'Find How My Retake Rules Stand For An Exam' })
  findAccess(@Param('chapterId') chapterId: string, @Req() request: AuthRequest) {
    return this.userEnrolledCoursesService.findAccess(currentUserId(request), chapterId);
  }

  @Get('exam/review/:chapterId')
  @ApiOperation({ summary: 'Find My Latest Graded Attempt At An Exam' })
  findReview(@Param('chapterId') chapterId: string, @Req() request: AuthRequest) {
    return this.userEnrolledCoursesService.findReview(currentUserId(request), chapterId);
  }

  @Post('exam')
  @ApiOperation({ summary: 'Start An Exam' })
  startExam(@Body() dto: StartExamDto, @Req() request: AuthRequest) {
    return this.userEnrolledCoursesService.startExam(currentUserId(request), dto);
  }

  @Patch('exam')
  @ApiOperation({ summary: 'Save Exam Answers' })
  updateExam(@Body() dto: UpdateExamDto, @Req() request: AuthRequest) {
    return this.userEnrolledCoursesService.updateExam(currentUserId(request), dto);
  }

  @Post('exam/submit')
  @ApiOperation({ summary: 'Grade My Finished Exam' })
  submitExam(@Req() request: AuthRequest) {
    return this.userEnrolledCoursesService.submitExam(currentUserId(request));
  }

  @Delete('exam')
  @ApiOperation({ summary: 'End My Current Exam' })
  endExam(@Req() request: AuthRequest) {
    return this.userEnrolledCoursesService.endExam(currentUserId(request));
  }

  @Post(':id/lessons')
  @ApiOperation({ summary: 'Complete The Current Lesson' })
  @ApiBody({type: CompleteLessonDto})
  @ApiResponse({ status: 201, type: UserEnrolledCourse })
  async completeLesson(@Param('id') id: string, @Body() dto: CompleteLessonDto, @Req() request: AuthRequest) : Promise<UserEnrolledCourse> {
    const enrollment = await this.userEnrolledCoursesService.findOne(id);
    assertOwner(request, enrollment.userId);
    return await this.userEnrolledCoursesService.completeLesson(enrollment, dto);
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
