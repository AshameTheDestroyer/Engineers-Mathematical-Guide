import { Controller, Get, Post, Body, Patch, Param, Delete, Req } from '@nestjs/common';
import { UserPassedCoursesService } from './user-passed-courses.service';
import { CreateUserPassedCourseDto } from './dto/create-user-passed-course.dto';
import { UpdateUserPassedCourseDto } from './dto/update-user-passed-course.dto';
import { AdminOnly, assertOwner, Authenticated, currentUserId } from 'src/auth/access';
import { AuthRequest } from 'src/utils/types';
import { ApiOperation } from '@nestjs/swagger';

@Controller('user-passed-courses')
export class UserPassedCoursesController {
  constructor(private readonly userPassedCoursesService: UserPassedCoursesService) {}

  @Post()
  @AdminOnly()
  create(@Body() dto: CreateUserPassedCourseDto, @Req() request: AuthRequest) {
    return this.userPassedCoursesService.createUnique({
      userId: dto.userId ?? currentUserId(request),
      courseId: dto.courseId,
      grade: dto.grade,
      certificateLink: dto.certificateLink ?? '',
      gradedDate: new Date(),
    }, ['userId', 'courseId']);
  }

  @Get()
  @Authenticated()
  findAll(@Req() request: AuthRequest) {
    return this.userPassedCoursesService.findForUser(currentUserId(request));
  }

  @Get('user/:userId')
  @Authenticated()
  @ApiOperation({ summary: 'Find Passed Courses For A User' })
  findForUser(@Param('userId') userId: string, @Req() request: AuthRequest) {
    assertOwner(request, userId);
    return this.userPassedCoursesService.findForUser(userId);
  }

  @Get('course/:courseId')
  @ApiOperation({ summary: 'Find Top Students For A Course' })
  findTopForCourse(@Param('courseId') courseId: string) {
    return this.userPassedCoursesService.findTopForCourse(courseId);
  }

  @Get(':id')
  @Authenticated()
  async findOne(@Param('id') id: string, @Req() request: AuthRequest) {
    const doc = await this.userPassedCoursesService.findOne(id);
    assertOwner(request, doc.userId);
    return doc;
  }

  @Patch(':id')
  @AdminOnly()
  async update(@Param('id') id: string, @Body() dto: UpdateUserPassedCourseDto) {
    return this.userPassedCoursesService.update(id, {
      grade: dto.grade,
      certificateLink: dto.certificateLink,
    });
  }

  @Delete(':id')
  @AdminOnly()
  async remove(@Param('id') id: string) {
    return this.userPassedCoursesService.remove(id);
  }
}
