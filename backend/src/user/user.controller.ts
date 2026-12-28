import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Post, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdminCreateUserDto, AdminUpdateUserDto } from './dto/admin-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { toPublicUser, UserService } from './user.service';
import { AuthRequest, UserRole } from 'src/utils/types';
import { ApiConsumes, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { deleteUpload, multerConfig, sendUpload } from 'src/config/multer.config';
import { AdminOnly, Authenticated, currentUserId } from 'src/auth/access';

const PROFILE_IMAGES = { avatar: 'profileImage', banner: 'coverImage' } as const;

function profileImageField(kind: string) {
  if (kind !== 'avatar' && kind !== 'banner') {
    throw new BadRequestException('Image kind must be avatar or banner');
  }
  return PROFILE_IMAGES[kind];
}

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

  @Post('profile/images/:kind')
  @Authenticated()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload My Avatar Or Banner' })
  @UseInterceptors(FileInterceptor('image', multerConfig))
  async uploadMyImage(
    @Param('kind') kind: string,
    @Req() request: AuthRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('An image file is required');
    try {
      return await this.userService.setProfileImage(request.userId, profileImageField(kind), file.filename);
    } catch (error) {
      deleteUpload(file.filename);
      throw error;
    }
  }

  @Delete('profile/images/:kind')
  @Authenticated()
  @ApiOperation({ summary: 'Remove My Avatar Or Banner' })
  async removeMyImage(@Param('kind') kind: string, @Req() request: AuthRequest) {
    return await this.userService.setProfileImage(request.userId, profileImageField(kind), '');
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
