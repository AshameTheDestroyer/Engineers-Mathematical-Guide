import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsMongoId, IsOptional } from "class-validator";

export class CreateFollowerDto {
    @IsOptional()
    @IsMongoId()
    @ApiPropertyOptional()
    follower?: string

    @IsMongoId()
    @ApiProperty()
    followee: string
}
