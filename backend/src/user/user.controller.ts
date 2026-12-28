import { Body, Controller, Delete, Get, Param, Patch, Req, Res } from '@nestjs/common';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { toPublicUser, UserService } from './user.service';
import { AuthRequest } from 'src/utils/types';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { sendUpload } from 'src/config/multer.config';
import { AdminOnly, assertOwner, Authenticated } from 'src/auth/access';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @AdminOnly()
  @ApiOperation({ summary: 'List Users' })
  async findAll() {
    return await this.userService.findAll();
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

  @Delete(':id')
  @Authenticated()
  async remove(@Param('id') userId: string, @Req() request: AuthRequest) {
    assertOwner(request, userId);
    return await this.userService.deleteUser(userId);
  }
}
