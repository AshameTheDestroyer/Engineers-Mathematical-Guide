import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { AdminCreateUserDto, AdminUpdateUserDto } from './dto/admin-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { toPublicUser, UserService } from './user.service';
import { AuthRequest, UserRole } from 'src/utils/types';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { sendUpload } from 'src/config/multer.config';
import { AdminOnly, Authenticated, currentUserId } from 'src/auth/access';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @AdminOnly()
  @ApiOperation({ summary: 'List Users' })
  async findAll() {
    return await this.userService.findAll();
  }

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: 'Create User' })
  async create(@Body() dto: AdminCreateUserDto) {
    return await this.userService.adminCreateUser(dto);
  }

  @Get('profile')
  @Authenticated()
  async getMyProfile(@Req() request: AuthRequest) {
    return await this.userService.findOneById(request.userId);
  }

  @Patch('profile')
  @Authenticated()
  @ApiOperation({ summary: 'Update My Profile' })
  async updateMyProfile(
    @Req() request: AuthRequest,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return await this.userService.updateProfile(request.userId, updateProfileDto);
  }

  @Get('images/:filename')
  @ApiOperation({ summary: "Get User's image" })
  @ApiResponse({ status: 200, description: 'Image file' })
  getProfileImage(@Param('filename') filename: string, @Res() res: Response) {
    return sendUpload(filename, res);
  }

  @Get(':userId/courses')
  @ApiOperation({ summary: "Find A User's Public Course Lists" })
  async findPublicCourses(@Param('userId') userId: string) {
    return await this.userService.findPublicCourses(userId);
  }

  @Get(':userId')
  @ApiOperation({ summary: 'Find Public User By Id Or Username' })
  async findOne(@Param('userId') userId: string) {
    return toPublicUser(await this.userService.findOneByIdOrUsername(userId));
  }

  @Get(':id/admin')
  @AdminOnly()
  @ApiOperation({ summary: 'Find User As Admin' })
  async findOneAsAdmin(@Param('id') id: string) {
    return await this.userService.findOneById(id);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: 'Update User' })
  async update(
    @Param('id') id: string,
    @Body() dto: AdminUpdateUserDto,
    @Req() request: AuthRequest,
  ) {
    if (id === currentUserId(request) && dto.role && dto.role !== UserRole.ADMIN) {
      throw new BadRequestException('You cannot remove your own admin role');
    }
    return await this.userService.adminUpdateUser(id, dto);
  }

  @Delete(':id')
  @Authenticated()
  async remove(@Param('id') userId: string, @Req() request: AuthRequest) {
    if (currentUserId(request) !== String(userId)) {
      const caller = await this.userService.findOneById(request.userId);
      if (caller.role !== UserRole.ADMIN) throw new ForbiddenException();
    }
    return await this.userService.deleteUser(userId);
  }
}
