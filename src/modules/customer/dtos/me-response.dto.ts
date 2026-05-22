import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Expose } from 'class-transformer';

export class MeResponseDto {
  @ApiProperty({ example: 'clx123abc' })
  @Expose()
  id: string;

  @ApiProperty({ example: 'rohan@example.com' })
  @Expose()
  email: string;

  @ApiPropertyOptional({ example: 'Rohan Sharma', nullable: true })
  @Expose()
  name: string | null;

  @ApiProperty({ enum: UserRole, example: UserRole.CONSUMER })
  @Expose()
  role: UserRole;

  @ApiProperty({ example: '2026-04-24T10:00:00.000Z' })
  @Expose()
  createdAt: Date;

  @ApiProperty({ example: '2026-04-24T10:00:00.000Z' })
  @Expose()
  updatedAt: Date;
}
