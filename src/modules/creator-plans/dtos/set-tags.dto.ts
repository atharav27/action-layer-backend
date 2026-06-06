import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsString } from 'class-validator';

export class SetTagsDto {
  @ApiProperty({
    type: [String],
    example: ['nestjs', 'beginner'],
    description:
      'Tag names to set on the plan (replaces existing tags). Max 10.',
  })
  @IsArray()
  @ArrayMinSize(0)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  tags: string[];
}
