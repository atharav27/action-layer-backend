import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class CreateItemFromShortlinkDto {
  @ApiProperty({ example: 'abc123' })
  @IsString()
  @Length(3, 64)
  code: string;
}
