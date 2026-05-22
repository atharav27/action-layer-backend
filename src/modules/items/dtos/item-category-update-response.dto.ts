import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class ItemCategoryUpdateResponseDto {
  @ApiProperty({ example: 'clx456def' })
  @Expose()
  id: string;

  @ApiPropertyOptional({ example: 'Fitness', nullable: true })
  @Expose()
  category: string | null;

  @ApiProperty({ example: '2026-04-24T12:00:00.000Z' })
  @Expose()
  updatedAt: Date;
}
