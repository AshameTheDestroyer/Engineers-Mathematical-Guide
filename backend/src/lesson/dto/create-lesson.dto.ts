import { ApiProperty } from "@nestjs/swagger"
import { AnswerKeyDto } from "src/answers/answer-key.dto"
import { Type } from "class-transformer"
import { ArrayMaxSize, IsArray, IsEnum, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator"
import { LocalString } from "src/utils/local-string"
import { LessonType } from "src/utils/types"

class ParameterDto {
    @IsString()
    name: string

    @IsNumber()
    min: number

    @IsNumber()
    max: number
}

export class PracticeProblemDto extends AnswerKeyDto {
    @IsOptional()
    @IsString()
    id?: string

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(10)
    @ValidateNested({ each: true })
    @Type(() => ParameterDto)
    parameters?: ParameterDto[]

    @IsOptional()
    @ValidateNested()
    @Type(() => LocalString)
    question?: LocalString

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    options?: string[]

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    optionsAr?: string[]

    @IsOptional()
    @IsArray()
    @IsInt({ each: true })
    answer?: number[]

    @IsOptional()
    @ValidateNested()
    @Type(() => LocalString)
    explanation?: LocalString
}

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
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => PracticeProblemDto)
    practice?: PracticeProblemDto[]
}
