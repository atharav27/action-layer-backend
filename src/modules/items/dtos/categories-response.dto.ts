import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class CategoriesResponseDto {
  @ApiProperty({ type: [String], example: ['Coding', 'Fitness'] })
  @Expose()
  categories: string[];
}
