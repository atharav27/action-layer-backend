import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional } from 'class-validator';

export class UpdateItemReminderDto {
  @ApiPropertyOptional({
    example: '2026-04-28T09:00:00Z',
    nullable: true,
  })
  @IsOptional()
  @IsISO8601()
  remindAt?: string | null;
}
