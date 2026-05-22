import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContentType } from '@prisma/client';
import { Expose, Type } from 'class-transformer';

export class ShortLinkResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  code: string;

  @ApiProperty()
  @Expose()
  originalUrl: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  title: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  description: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  thumbnail: string | null;

  @ApiProperty({ enum: ContentType })
  @Expose()
  contentType: ContentType;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  customTitle: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  customDescription: string | null;

  @ApiProperty()
  @Expose()
  tapCount: number;

  @ApiProperty()
  @Expose()
  shortUrl: string;

  @ApiProperty()
  @Expose()
  saveCount: number;

  @ApiProperty()
  @Expose()
  planCount: number;

  @ApiProperty()
  @Expose()
  completeCount: number;

  @ApiProperty()
  @Expose()
  createdAt: Date;

}

export class ResolveShortLinkResponseDto {
  @ApiProperty()
  @Expose()
  code: string;

  @ApiProperty()
  @Expose()
  originalUrl: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  title: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  description: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  thumbnail: string | null;

  @ApiProperty({ enum: ContentType })
  @Expose()
  contentType: ContentType;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  customTitle: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  customDescription: string | null;

  @ApiProperty()
  @Expose()
  tapCount: number;
}

export class ListShortLinksResponseDto {
  @ApiProperty({ type: [ShortLinkResponseDto] })
  @Type(() => ShortLinkResponseDto)
  @Expose()
  shortLinks: ShortLinkResponseDto[];

  @ApiProperty()
  @Expose()
  total: number;
}
