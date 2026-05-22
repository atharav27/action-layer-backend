import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

import { DocErrors } from 'src/common/doc/decorators/doc-errors.decorator';
import { DocResponse } from 'src/common/doc/decorators/doc-response.decorator';

import { FilePresignResponseDto } from '../dtos/file-presign-response.dto';

export function FilePresignUrlDoc() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Get pre-signed URL for file upload',
      description: `
        Returns a pre-signed S3 URL for uploading files.

        **Allowed MIME types:** image/jpeg, image/png, image/webp
        **Max file size:** 10 MB

        **Folder organization (storeType):**
        - products — Product images
        - frames — Frame design images
        - banners — Banner images
        - categories — Category images
        - orders — Order-related uploads
        - user-uploads — General user uploads

        **S3 Key Format:** {storeType}/{timestamp}_{fileName}
      `,
    }),
    DocResponse(FilePresignResponseDto, HttpStatus.CREATED),
    DocErrors(400, 401),
  );
}
