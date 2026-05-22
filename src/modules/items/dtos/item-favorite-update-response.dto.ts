import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class ItemFavoriteUpdateResponseDto {
  @ApiProperty({ example: 'clx456def' })
  @Expose()
  id: string;

  @ApiProperty({ example: true })
  @Expose()
  isFavorite: boolean;

  @ApiProperty({ example: '2026-04-24T12:00:00.000Z' })
  @Expose()
  updatedAt: Date;
}
