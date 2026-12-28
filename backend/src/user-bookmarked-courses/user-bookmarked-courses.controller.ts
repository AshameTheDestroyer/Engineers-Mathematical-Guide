import { Controller, Get, Post, Body, Param, Delete, Req } from '@nestjs/common';
import { UserBookmarkedCoursesService } from './user-bookmarked-courses.service';
import { CreateUserBookmarkedCourseDto } from './dto/create-user-bookmarked-course.dto';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { UserBookmarkedCourse } from './entities/user-bookmarked-course.entity';
import { Course } from 'src/course/entities/course.entity';
import { ObjectId } from 'typeorm';
import { assertOwner, Authenticated, currentUserId } from 'src/auth/access';
import { AuthRequest } from 'src/utils/types';

@Authenticated()
@Controller('user-bookmarked-courses')
export class UserBookmarkedCoursesController {
  constructor(private readonly userBookmarkedCoursesService: UserBookmarkedCoursesService) {}

  @Post()
  @ApiOperation({ summary: 'Create UserBookmarkedCourse' })
  @ApiBody({type: CreateUserBookmarkedCourseDto})
  @ApiResponse({ status: 201, description: 'UserBookmarkedCourse Created',type:UserBookmarkedCourse })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async create(@Body() createUserBookmarkedCourseDto: CreateUserBookmarkedCourseDto, @Req() request: AuthRequest) : Promise<UserBookmarkedCourse> {
    if (createUserBookmarkedCourseDto.userId) assertOwner(request, createUserBookmarkedCourseDto.userId);
    return await this.userBookmarkedCoursesService.createUnique({
      userId: currentUserId(request),
      courseId: createUserBookmarkedCourseDto.courseId,
    }, ['userId', 'courseId']);
  }
  
  @Get('user/:id')
  @ApiOperation({ summary: 'Find Bookmarked Courses For A User' })
  @ApiResponse({ status: 200,type:[UserBookmarkedCourse] })
  async findAll(@Param('id') id: string, @Req() request: AuthRequest) : Promise<{id:ObjectId,course:Course}[]> {
    assertOwner(request, id);
    return await this.userBookmarkedCoursesService.findForUser(id);
  }
  
  @Delete(':id')
  @ApiOperation({ summary: 'Delete UserBookmarkedCourse' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  async remove(@Param('id') id: string, @Req() request: AuthRequest) : Promise<boolean> {
    const bookmark = await this.userBookmarkedCoursesService.findOne(id);
    assertOwner(request, bookmark.userId);
    return await this.userBookmarkedCoursesService.remove(id);
  }
}
