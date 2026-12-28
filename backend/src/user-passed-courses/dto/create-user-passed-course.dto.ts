import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsMongoId, IsNumber, IsOptional, IsString, Max, Min } from "class-validator";

export class CreateUserPassedCourseDto {
    @IsOptional()
    @ApiPropertyOptional()
    @IsMongoId()
    userId?: string;

    @ApiProperty()
    @IsMongoId()
    courseId: string;
    
    @ApiProperty()
    @IsNumber()
    @Min(0)
    @Max(100)
    grade: number;
    
    @IsOptional()
    @ApiPropertyOptional()
    @IsString()
    certificateLink?: string;
}
