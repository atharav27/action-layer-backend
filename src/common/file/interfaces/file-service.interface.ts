import { FilePresignResponseDto } from '../dtos/file-presign-response.dto';
import { FilePresignDto } from '../dtos/file-presign.dto';

export interface IFileService {
  getPresignedUploadUrl(dto: FilePresignDto): Promise<FilePresignResponseDto>;

  getPresignedDownloadUrl(
    key: string,
  ): Promise<{ downloadUrl: string; expiresIn: number }>;

  deleteObject(key: string): Promise<void>;
}
