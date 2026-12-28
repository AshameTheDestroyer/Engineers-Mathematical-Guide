import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsNotEmpty, ValidateNested } from "class-validator";
import { LocalString } from "src/utils/local-string";

export class CreateTagDto {
    @IsNotEmpty()
    @ValidateNested()
    @Type(() => LocalString)
    @ApiProperty({example:{"ar":"المصفوفات","en":"matrices"}})
    title: LocalString;
}
