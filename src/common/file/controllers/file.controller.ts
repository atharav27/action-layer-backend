import { Controller, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { JwtAccessGuard } from 'src/common/auth/guards/jwt-access.guard';

import { FilePresignUrlDoc } from '../docs/file.doc';
import { FilePresignResponseDto } from '../dtos/file-presign-response.dto';
import { FilePresignDto } from '../dtos/file-presign.dto';
import { FileService } from '../services/file.service';

@ApiTags('File')
@Controller({ path: 'file', version: '1' })
export class FileController {
  constructor(private readonly fileService: FileService) {}

  @FilePresignUrlDoc()
  @UseGuards(JwtAccessGuard)
  @Post('presign')
  getPresignUrl(@Query() dto: FilePresignDto): Promise<FilePresignResponseDto> {
    return this.fileService.getPresignedUploadUrl(dto);
  }
}
