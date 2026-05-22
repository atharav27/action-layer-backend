import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class FilePresignResponseDto {
  @ApiProperty({
    example:
      'https://action-layer-uploads.s3.ap-south-1.amazonaws.com/uploads/clxyz-photo.jpg?X-Amz-Algorithm=...',
    description: 'Pre-signed S3 URL for uploading the file via PUT',
  })
  @Expose()
  url: string;

  @ApiProperty({
    example: 'products/clxyz-photo.jpg',
    description: 'S3 object key to store in the database',
  })
  @Expose()
  key: string;

  @ApiProperty({
    example: 1200,
    description: 'URL expiration time in seconds',
  })
  @Expose()
  expiresIn: number;
}
