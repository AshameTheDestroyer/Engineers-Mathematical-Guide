import { BadRequestException, Controller, Get, Post, Body, Param, Delete, Req } from '@nestjs/common';
import { FollowersService } from './followers.service';
import { CreateFollowerDto } from './dto/create-follower.dto';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { Follower } from './entities/follower.entity';
import { PublicUser, UserService } from 'src/user/user.service';
import { ObjectId } from 'typeorm';
import { assertOwner, Authenticated, currentUserId } from 'src/auth/access';
import { AuthRequest } from 'src/utils/types';

@Controller('followers')
export class FollowersController {
  constructor(
    private readonly followersService: FollowersService,
    private readonly userService: UserService
  ) {}

  @Post()
  @Authenticated()
  @ApiOperation({ summary: 'Create Follower' })
  @ApiBody({type: CreateFollowerDto})
  @ApiResponse({ status: 201, description: 'Follower Created',type:Follower })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async create(@Body() createFollowerDto: CreateFollowerDto, @Req() request: AuthRequest) : Promise<Follower> {
    if (createFollowerDto.follower) assertOwner(request, createFollowerDto.follower);
    const follower = currentUserId(request);
    const followee = createFollowerDto.followee;
    if (follower === followee) throw new BadRequestException('Cannot follow yourself');
    await this.userService.findOneById(followee);
    const doc = await this.followersService.createUnique({ follower, followee }, ['follower', 'followee']);
    await this.userService.updateFollowerCount(follower, followee, 1);
    return doc;
  }
  
  @Get('to-user/:id')
  @ApiOperation({ summary: 'Find Users Following A User' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 404,description:"NOT FOUND" })
  async findFollowee(@Param('id') id: string) : Promise<{id:ObjectId,followee:PublicUser}[]> {
    return await this.followersService.findFollowee(id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Find Users A User Follows' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 404,description:"NOT FOUND" })
  async findFollowers(@Param('id') id: string) : Promise<{id:ObjectId,follower:PublicUser}[]> {
    return await this.followersService.findFollowers(id);
  }

  @Delete(':id')
  @Authenticated()
  @ApiOperation({ summary: 'Delete Follower' })
  @ApiParam({
    name: 'id',
    required: true,
    type: String,
  })
  @ApiResponse({ status: 200 })
  async remove(@Param('id') id: string, @Req() request: AuthRequest) : Promise<boolean> {
    const followerInfo = await this.followersService.findOne(id);
    assertOwner(request, followerInfo.follower);
    let result = await this.followersService.remove(id);
    await this.userService.updateFollowerCount(followerInfo.follower,followerInfo.followee,-1);
    return result;
  }
}
