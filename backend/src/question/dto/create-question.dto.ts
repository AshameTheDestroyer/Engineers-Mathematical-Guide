import { ApiProperty } from "@nestjs/swagger"
import { AnswerKeyDto } from "src/answers/answer-key.dto"
import { Type } from "class-transformer"
import { IsBoolean, IsArray, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator"
import { LocalString } from "src/utils/local-string"

export class CreateQuestionDto extends AnswerKeyDto {
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
    question: LocalString
    
    @IsNotEmpty()
    @IsArray()
    @ApiProperty()
    options: string[]

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    @ApiProperty({ required: false })
    optionsAr?: string[]
    
    @IsNotEmpty()
    @IsArray()
    @ApiProperty()
    answer: string[]

    @IsOptional()
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({ required: false, example:{"ar":"مرحبا","en":"Hello"} })
    explanation?: LocalString
    
    @IsNotEmpty()
    @IsNumber()
    @ApiProperty()
    XP: number
    
    @IsNotEmpty()
    @IsString()
    @ApiProperty()
    chapterId: string
    
    @IsNotEmpty()
    @IsString()
    @ApiProperty()
    courseId: string

    @IsOptional()
    @IsBoolean()
    @ApiProperty({ required: false })
    keepOrder?: boolean

    @IsOptional()
    @IsString()
    @ApiProperty({ required: false, nullable: true, type: String })
    lessonId?: string | null
}
