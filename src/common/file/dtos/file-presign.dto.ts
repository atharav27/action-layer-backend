import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';

import { FileStoreType } from '../enums/file.enum';

export class FilePresignDto {
  @ApiProperty({
    example: 'product-image.jpg',
    description:
      'Name of the file to upload (will be prefixed with a unique ID)',
  })
  @IsString()
  @IsNotEmpty()
  fileName: string;

  @ApiProperty({
    example: FileStoreType.PRODUCTS,
    enum: FileStoreType,
    description:
      'Storage folder that determines S3 key prefix: products, frames, banners, categories, orders, user-uploads',
  })
  @IsEnum(FileStoreType)
  @IsNotEmpty()
  storeType: FileStoreType;

  @ApiProperty({
    example: 'image/jpeg',
    description: 'MIME type of the file (image/jpeg, image/png, image/webp)',
  })
  @IsString()
  @IsNotEmpty()
  contentType: string;
}
