import { ApiProperty } from '@nestjs/swagger';
import { ItemStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateItemStatusDto {
  @ApiProperty({ enum: ItemStatus, example: ItemStatus.COMPLETED })
  @IsEnum(ItemStatus)
  status: ItemStatus;
}
