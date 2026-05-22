import { ApiProperty } from '@nestjs/swagger';
import { ItemStatus } from '@prisma/client';
import { Expose } from 'class-transformer';

export class ItemStatusUpdateResponseDto {
  @ApiProperty({ example: 'clx456def' })
  @Expose()
  id: string;

  @ApiProperty({ enum: ItemStatus, example: ItemStatus.COMPLETED })
  @Expose()
  status: ItemStatus;

  @ApiProperty({ example: '2026-04-24T12:00:00.000Z' })
  @Expose()
  updatedAt: Date;
}
