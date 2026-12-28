import { Controller, Get, Req } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { AdminOnly, Authenticated, currentUserId } from 'src/auth/access';
import { AuthRequest } from 'src/utils/types';
import { LastMonthActivitiesService } from './last-month-activities.service';

@Authenticated()
@Controller('last-month-activities')
export class LastMonthActivitiesController {
  constructor(
    private readonly lastMonthActivitiesService: LastMonthActivitiesService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Find My Activity For The Last 30 Days' })
  findMine(@Req() request: AuthRequest) {
    return this.lastMonthActivitiesService.findForUser(currentUserId(request));
  }

  @Get('recent')
  @AdminOnly()
  @ApiOperation({ summary: 'Find Recent Activity Of All Users' })
  findRecent() {
    return this.lastMonthActivitiesService.findRecent();
  }
}
