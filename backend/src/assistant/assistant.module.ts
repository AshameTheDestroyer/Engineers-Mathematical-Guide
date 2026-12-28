import { Body, Controller, Module, Post } from '@nestjs/common';
import { ApiOperation, ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Authenticated } from 'src/auth/access';
import { AssistantService } from './assistant.service';

export class AskAssistantDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  @ApiProperty()
  question: string;
}

@Authenticated()
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistantService: AssistantService) {}

  @Post()
  @ApiOperation({ summary: 'Ask PI Assistant A Question' })
  ask(@Body() dto: AskAssistantDto) {
    return this.assistantService.ask(dto.question);
  }
}

@Module({
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
