import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContentType, ItemStatus } from '@prisma/client';
import { Expose, Type } from 'class-transformer';

export class ItemListEntryDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  originalUrl: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  title: string | null;

  @ApiProperty({ enum: ContentType })
  @Expose()
  contentType: ContentType;

  @ApiProperty({ enum: ItemStatus })
  @Expose()
  status: ItemStatus;

  @ApiProperty()
  @Expose()
  isProcessed: boolean;

  @ApiProperty()
  @Expose()
  isFavorite: boolean;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  category: string | null;

  @ApiProperty()
  @Expose()
  createdAt: Date;
}

export class ListItemsResponseDto {
  @ApiProperty({ type: [ItemListEntryDto] })
  @Type(() => ItemListEntryDto)
  @Expose()
  items: ItemListEntryDto[];

  @ApiProperty({ example: 47 })
  @Expose()
  total: number;

  @ApiProperty({ example: 1 })
  @Expose()
  page: number;

  @ApiProperty({ example: 20 })
  @Expose()
  limit: number;

  @ApiProperty({ example: 3 })
  @Expose()
  totalPages: number;
}
