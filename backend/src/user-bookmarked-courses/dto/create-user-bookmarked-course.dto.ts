import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { IsMongoId, IsOptional } from "class-validator"

export class CreateUserBookmarkedCourseDto {
  @IsOptional()
  @ApiPropertyOptional()
  @IsMongoId()
  userId?: string
  
  @ApiProperty()
  @IsMongoId()
  courseId: string
}
