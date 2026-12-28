import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsArray, IsString, IsInt, Min, Max } from 'class-validator';

const toArray = ({ value }) =>
  value == null
    ? value
    : (Array.isArray(value) ? value : String(value).split(',')).filter(Boolean);

const toInt = (fallback: number) => ({ value }) =>
  value == null || value === '' ? fallback : parseInt(value, 10);

// Main Query Options DTO
export class QueryOptionsDto {
  @ApiPropertyOptional({
    description: 'Array of IDs to filter by',
    type: [String],
    example: ['507f1f77bcf86cd799439011', '507f191e810c19729de860ea'],
  })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsString({ each: true })
  ids?: string[];

  @ApiPropertyOptional({
    description: 'Fields to include in the response',
    type: [String],
    example: ['id', 'name'],
  })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsString({ each: true })
  fields?: string[];

  @ApiPropertyOptional({
    description: 'Page number (1-based)',
    default: 1,
    example: 1,
  })
  @IsOptional()
  @Transform(toInt(1), { toClassOnly: true })
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'Items per page',
    default: 10,
    example: 10,
  })
  @IsOptional()
  @Transform(toInt(10), { toClassOnly: true })
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}
