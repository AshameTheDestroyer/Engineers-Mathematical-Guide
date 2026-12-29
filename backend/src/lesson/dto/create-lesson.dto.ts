import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import { IsArray, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator"
import { LocalString } from "src/utils/local-string"
import { LessonType } from "src/utils/types"

export class CreateLessonDto {
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
    title: LocalString
    
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
    content: LocalString
    
    @IsString()
    @ApiProperty()
    video: string

    @IsOptional()
    @IsString()
    @ApiProperty({ required: false })
    chapterId?: string
    
    @IsNotEmpty()
    @IsNumber()
    @ApiProperty()
    duration: number
    
    @ApiProperty({ 
        enum: LessonType, 
        example: LessonType.READING 
    })
    @IsEnum(LessonType, { message: 'Invalid lessonType reading OR video' })
    @IsNotEmpty({ message: 'LessonType is required' })
    type: LessonType

    @IsNotEmpty()
    @IsNumber()
    @ApiProperty()
    sortNumber: number
    
    @IsNotEmpty()
    @IsNumber()
    @ApiProperty()
    XP: number

    @IsOptional()
    @ValidateNested()
    @Type(() => LocalString)
    practiceQuestion?: LocalString

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    practiceOptions?: string[]

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    practiceOptionsAr?: string[]

    @IsOptional()
    @IsArray()
    @IsInt({ each: true })
    practiceAnswer?: number[]

    @IsOptional()
    @ValidateNested()
    @Type(() => LocalString)
    practiceExplanation?: LocalString
}
