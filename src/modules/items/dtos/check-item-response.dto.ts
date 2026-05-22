import { ApiProperty } from '@nestjs/swagger';

class ExistingItemPreviewDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ nullable: true })
  title!: string | null;

  @ApiProperty({ nullable: true })
  thumbnailUrl!: string | null;

  @ApiProperty()
  contentType!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  isFavorite!: boolean;

  @ApiProperty({ nullable: true })
  category!: string | null;

  @ApiProperty()
  createdAt!: Date;
}

class CheckItemDataDto {
  @ApiProperty()
  exists!: boolean;

  @ApiProperty({ type: ExistingItemPreviewDto, nullable: true })
  item!: ExistingItemPreviewDto | null;
}

export class CheckItemResponseDto {
  @ApiProperty({ type: CheckItemDataDto })
  data!: CheckItemDataDto;
}
