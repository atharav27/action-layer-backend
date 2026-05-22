import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class ItemReminderUpdateResponseDto {
  @ApiProperty({ example: 'clx456def' })
  @Expose()
  id: string;

  @ApiPropertyOptional({
    example: '2026-04-28T09:00:00.000Z',
    nullable: true,
  })
  @Expose()
  remindAt: Date | null;

  @ApiProperty({ example: '2026-04-24T12:00:00.000Z' })
  @Expose()
  updatedAt: Date;
}
