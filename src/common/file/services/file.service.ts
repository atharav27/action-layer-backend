import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { FilePresignResponseDto } from '../dtos/file-presign-response.dto';
import { FilePresignDto } from '../dtos/file-presign.dto';
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE } from '../enums/file.enum';
import { IFileService } from '../interfaces/file-service.interface';

@Injectable()
export class FileService implements IFileService {
  private readonly s3Client: S3Client;
  private readonly bucket: string;
  private readonly expiresIn: number;

  constructor(private readonly configService: ConfigService) {
    this.s3Client = new S3Client({
      credentials: {
        accessKeyId: this.configService.get<string>('aws.accessKey') ?? '',
        secretAccessKey: this.configService.get<string>('aws.secretKey') ?? '',
      },
      region: this.configService.get<string>('aws.region') ?? 'ap-south-1',
    });

    this.bucket =
      this.configService.get<string>('aws.s3.bucket') ?? 'action-layer-uploads';
    this.expiresIn =
      this.configService.get<number>('aws.s3.linkExpire') ?? 1200;
  }

  async getPresignedUploadUrl(
    dto: FilePresignDto,
  ): Promise<FilePresignResponseDto> {
    if (
      !ALLOWED_MIME_TYPES.includes(
        dto.contentType as (typeof ALLOWED_MIME_TYPES)[number],
      )
    ) {
      throw new BadRequestException(
        `Invalid content type. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
      );
    }

    const key = `${dto.storeType}/${Date.now()}_${dto.fileName}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: dto.contentType,
      ContentLength: MAX_FILE_SIZE,
    });

    const url = await getSignedUrl(this.s3Client, command, {
      expiresIn: this.expiresIn,
    });

    return { url, key, expiresIn: this.expiresIn };
  }

  async getPresignedDownloadUrl(
    key: string,
  ): Promise<{ downloadUrl: string; expiresIn: number }> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    const downloadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: this.expiresIn,
    });

    return { downloadUrl, expiresIn: this.expiresIn };
  }

  async deleteObject(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    await this.s3Client.send(command);
  }
}
