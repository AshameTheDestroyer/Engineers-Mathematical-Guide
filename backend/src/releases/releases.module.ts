import { wantsArabic } from 'src/refusals/refusal-language';
import { Body, Controller, Delete, Get, Module, Param, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiProperty } from '@nestjs/swagger';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsOptional } from 'class-validator';
import { AdminOnly } from 'src/auth/access';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { ChapterModule } from 'src/chapter/chapter.module';
import { ModuleEditsModule } from 'src/module-edits/module-edits.module';
import { ReleasesService } from './releases.service';

class ScheduleDto {
  // Checked by the service so that the refusal names the module.
  @IsOptional()
  @ApiProperty({ type: String, format: 'date-time' })
  at?: string;
}

@AdminOnly()
@Controller('releases')
export class ReleasesController {
  constructor(private readonly releases: ReleasesService) {}

  @Get()
  @ApiOperation({ summary: 'List Scheduled Releases Of A Course' })
  list(@Query('courseId') courseId: string, @Req() request: { headers: Record<string, any> }) {
    return this.releases.list(String(courseId ?? ''), wantsArabic(request));
  }

  @Post(':id')
  @ApiOperation({ summary: 'Schedule A Release Or Move It' })
  schedule(@Param('id') id: string, @Body() dto: ScheduleDto) {
    return this.releases.schedule(id, dto.at);
  }

  @Post(':id/now')
  @ApiOperation({ summary: 'Release Now' })
  now(@Param('id') id: string) {
    return this.releases.releaseNow(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancel A Scheduled Release' })
  cancel(@Param('id') id: string) {
    return this.releases.cancel(id);
  }
}

@Module({
  controllers: [ReleasesController],
  providers: [ReleasesService],
  imports: [TypeOrmModule.forFeature([Chapter]), ChapterModule, ModuleEditsModule],
})
export class ReleasesModule {}
