import { AdminOnly } from 'src/auth/access';
import { Controller, Get, Post, Body, Patch, Param, Delete, UsePipes, ValidationPipe, Query, UseInterceptors, UploadedFile, Res, Req, UseGuards, NotFoundException } from '@nestjs/common';
import { CourseService } from './course.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { PaginatedResult, QueryOptions } from 'src/query-builder/query-builder.service';
import { Course } from './entities/course.entity';
import { ApiBody, ApiConsumes, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { QueryOptionsDto } from 'src/query-builder/dto/query-builder.dto';
import { multerConfig, sendUpload } from 'src/config/multer.config';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { checkImageName } from 'src/utils/collections';
import { OptionalAuthorizedGuard } from 'src/auth/guards/optional-authorized.guard';
import { AuthRequest, UserRole } from 'src/utils/types';
import { UserService } from 'src/user/user.service';

@Controller('courses')
export class CourseController {
  constructor(
    private readonly courseService: CourseService,
    private readonly userService: UserService,
  ) {}

  private async isAdmin(request: AuthRequest) {
    if (!request.userId) return false;
    const user = await this.userService.findOneById(request.userId);
    return user.role === UserRole.ADMIN;
  }

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: 'Create Course' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({type: CreateCourseDto})
  @ApiResponse({ status: 201, description: 'Course Created',type:Course })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @UsePipes(ValidationPipe)
  @UseInterceptors(FileInterceptor('image',multerConfig))
  async create(
    @Body() createCourseDto: CreateCourseDto,
    @UploadedFile() file: Express.Multer.File
  ) : Promise<Course> {
    const image = file?.filename || checkImageName(createCourseDto.image);
    return await this.courseService.create({
      ...createCourseDto,
      image,
      ratingsSum: 0,
      ratingsCount: 0,
      ratingsTotalNumber: 0,
      enrollmentCount: 0,
      averageRate: 0,
    });
  }

  @Get('images/:filename')
  @ApiOperation({ summary: 'Get Course\'s image' })
  @ApiResponse({ status: 200, description: 'Image file' })
  getProfileImage(
    @Param('filename') filename: string,
    @Res() res: Response
  ) {
    return sendUpload(filename, res);
  }

  @Get()
  @UseGuards(OptionalAuthorizedGuard)
  @ApiOperation({ summary: 'Find Courses' })
  @ApiResponse({ status: 200,type:[Course] })
  @UsePipes(ValidationPipe)
  async findAll(@Query() option: QueryOptionsDto, @Req() request: AuthRequest) : Promise<PaginatedResult<Course>> {
    const options = option as QueryOptions<Course>;
    return (await this.isAdmin(request))
      ? await this.courseService.findAll(options)
      : await this.courseService.findOffered(options);
  }
  
  @Get(':id')
  @UseGuards(OptionalAuthorizedGuard)
  @ApiOperation({ summary: 'Find Course' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200,type:Course })
  @ApiResponse({ status: 404,description:"NOT FOUND" })
  @UsePipes(ValidationPipe)
  async findOne(@Param('id') id: string, @Req() request: AuthRequest) : Promise<Course | null> {
    const course = await this.courseService.findOne(id);
    const admin = await this.isAdmin(request);
    if (!(await this.courseService.isOffered(course, admin))) {
      throw new NotFoundException('There is No Document');
    }
    return admin ? course : await this.courseService.withoutDrafts(course);
  }
  
  @Patch(':id/chapters')
  @AdminOnly()
  @ApiOperation({ summary: 'Set Module Order' })
  async reorderChapters(@Param('id') id: string, @Body() body: { chapters: string[] }) {
    return await this.courseService.reorderChapters(id, body.chapters ?? []);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update Course' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiBody({
    required: true,
    type: UpdateCourseDto
  })
  @ApiResponse({ status: 200,type:Course })
  @UsePipes(ValidationPipe)
  @UseInterceptors(FileInterceptor('image',multerConfig))
  async update(
    @Param('id') id: string,
    @Body() updateCourseDto: UpdateCourseDto,
    @UploadedFile() file: Express.Multer.File
  ) : Promise<Course | null> {
    const { image, ...changes } = updateCourseDto;
    return await this.courseService.update(id, {
      ...changes,
      ...(file ? { image: file.filename } : image !== undefined ? { image: checkImageName(image) } : {}),
    });
  }
  
  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Delete Course' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  @UsePipes(ValidationPipe)
  async remove(@Param('id') id: string) : Promise<boolean> {
    return await this.courseService.remove(id);
  }
}
