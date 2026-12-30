import { ApiProperty } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import { IsArray, IsBoolean, IsOptional, ValidateNested } from "class-validator";
import { LocalString } from "src/utils/local-string";

export class CreateCourseDto {
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
    @Transform(({ value }) => {
        if(typeof value=='string') {
            value = JSON.parse(value);
            value = new LocalString(value.en,value.ar);
        }
        return value;
    })
    title: LocalString
    
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({example:{"ar":"مرحبا","en":"Hello"}})
    @Transform(({ value }) => {
        if(typeof value=='string') {
            value = JSON.parse(value);
            value = new LocalString(value.en,value.ar);
        }
        return value;
    })
    description: LocalString

    @IsOptional()
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({ required: false, example:{"ar":"مرحبا","en":"Hello"}})
    @Transform(({ value }) => {
        if(typeof value=='string') {
            value = JSON.parse(value);
            value = new LocalString(value.en,value.ar);
        }
        return value;
    })
    detailedDescription?: LocalString;
    
    @IsArray()
    @IsOptional()
    @ApiProperty({example:['67d7414c67c250f6268bd2d8','67d7414c67c250f6268bd2d2']})
    @Transform(({ value }) => (value == null ? value : [value].flat()))
    prerequisites: string[]
    
    @IsArray()
    @IsOptional()
    @ApiProperty({example:['67d7414c67c250f6268bd2d8','67d7414c67c250f6268bd2d2']})
    @Transform(({ value }) => (value == null ? value : [value].flat()))
    postrequisites: string[]
    
    @IsArray()
    @IsOptional()
    @ApiProperty({required:false, example:['67d7414c67c250f6268bd2d8','67d7414c67c250f6268bd2d2']})
    @Transform(({ value }) => (value == null ? value : [value].flat()))
    chapters?: string[]

    @IsOptional()
    @ApiProperty({ 
        type: 'string', 
        format: 'binary',
        description: 'Course image file (optional)',
        required: false
    })
    image: any;

    @IsOptional()
    @IsBoolean()
    @Transform(({ value }) => value === true || value === 'true')
    @ApiProperty({ required: false })
    published?: boolean;

}
