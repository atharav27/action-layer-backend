import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateItemCategoryDto {
  @ApiPropertyOptional({
    example: 'Fitness',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  category?: string | null;
}
