import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsBoolean, IsArray, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator";
import { LocalString } from "src/utils/local-string";

export class CreateChapterDto {
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
    title: LocalString
    
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
    description: LocalString
    
    @IsNumber()
    @IsNotEmpty()
    @ApiProperty()
    quizDuration: number

    @IsOptional()
    @IsNumber()
    @ApiProperty({ required: false, nullable: true, type: Number })
    quizLength?: number | null

    @IsOptional()
    @IsBoolean()
    @ApiProperty({ required: false })
    shuffleChoices?: boolean

    @IsOptional()
    @IsNumber()
    @ApiProperty({ required: false, nullable: true, type: Number })
    attemptLimit?: number | null

    @IsOptional()
    @IsNumber()
    @ApiProperty({ required: false, nullable: true, type: Number })
    retakeWait?: number | null

    @IsNumber()
    @IsNotEmpty()
    @ApiProperty()
    quizXP: number
    
    @IsNumber()
    @IsNotEmpty()
    @ApiProperty()
    sortNumber: number
    
    @IsString()
    @IsNotEmpty()
    @ApiProperty()
    courseId: string
    
    @IsArray()
    @IsNotEmpty()
    @ApiProperty({example:['67d7414c67c250f6268bd2d8','67d7414c67c250f6268bd2d2']})
    lessons: string[]

    @IsArray()
    @IsNotEmpty()
    @ApiProperty({example:['67d7414c67c250f6268bd2d8','67d7414c67c250f6268bd2d2']})
    quizQuestions: string[]
}