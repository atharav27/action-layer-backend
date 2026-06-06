import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class CreateEnrollmentDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  creatorPlanId: string;
}
