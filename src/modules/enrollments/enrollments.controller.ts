import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { CreateEnrollmentDto } from './dtos/create-enrollment.dto';
import {
  EnrollmentResponseDto,
  EnrollmentStatusResponseDto,
} from './dtos/enrollment-response.dto';
import { EnrollmentsService } from './enrollments.service';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';

type AuthRequest = Request & { user: { id: string } };

@ApiTags('Enrollments')
@UseGuards(JwtAccessGuard)
@Controller({ path: 'enrollments', version: '1' })
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @ApiOperation({ summary: 'Enroll in a published creator plan' })
  @DocResponse(EnrollmentResponseDto, HttpStatus.CREATED)
  @Post()
  enroll(@Req() req: AuthRequest, @Body() dto: CreateEnrollmentDto) {
    return this.enrollmentsService.enroll(req.user.id, dto);
  }

  @ApiOperation({ summary: 'List my enrollments' })
  @DocResponse(EnrollmentResponseDto)
  @Get()
  findMyEnrollments(@Req() req: AuthRequest) {
    return this.enrollmentsService.findMyEnrollments(req.user.id);
  }

  @ApiOperation({ summary: 'Check enrollment status for a creator plan' })
  @DocResponse(EnrollmentStatusResponseDto)
  @Get('status/:creatorPlanId')
  getStatus(
    @Req() req: AuthRequest,
    @Param('creatorPlanId') creatorPlanId: string,
  ) {
    return this.enrollmentsService.getEnrollmentStatus(
      req.user.id,
      creatorPlanId,
    );
  }

  @ApiOperation({ summary: 'Unenroll and remove personal plan copy' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  async unenroll(
    @Req() req: AuthRequest,
    @Param('id') id: string,
  ): Promise<void> {
    await this.enrollmentsService.unenroll(req.user.id, id);
  }
}
