import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { CreatePlanDto } from './dtos/create-plan.dto';
import { PlanPreviewRegenerateDto } from './dtos/plan-preview-regenerate.dto';
import { PlanPreviewResponseDto } from './dtos/plan-preview-response.dto';
import { PlanPreviewDto } from './dtos/plan-preview.dto';
import {
  PlanResponseDto,
  PlanStatusResponseDto,
} from './dtos/plan-response.dto';
import { UpdatePlanStatusDto } from './dtos/update-plan-status.dto';
import { PlansService } from './plans.service';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Plans')
@UseGuards(JwtAccessGuard)
@Controller({ path: 'plans', version: '1' })
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @ApiOperation({ summary: 'Generate plan preview' })
  @DocResponse(PlanPreviewResponseDto)
  @Post('preview')
  preview(
    @Req() req: AuthenticatedRequest,
    @Body() dto: PlanPreviewDto,
  ): Promise<PlanPreviewResponseDto> {
    return this.plansService.preview(req.user.id, dto);
  }

  @ApiOperation({ summary: 'Regenerate plan preview' })
  @DocResponse(PlanPreviewResponseDto)
  @Post('preview/regenerate')
  regenerate(
    @Req() req: AuthenticatedRequest,
    @Body() dto: PlanPreviewRegenerateDto,
  ): Promise<PlanPreviewResponseDto> {
    return this.plansService.regenerate(req.user.id, dto);
  }

  @ApiOperation({ summary: 'Save confirmed plan' })
  @DocResponse(PlanResponseDto, 201)
  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreatePlanDto,
  ): Promise<PlanResponseDto> {
    return this.plansService.createOrReplace(req.user.id, dto);
  }

  @ApiOperation({ summary: 'Get plan by id' })
  @DocResponse(PlanResponseDto)
  @Get(':id')
  getOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<PlanResponseDto> {
    return this.plansService.getOne(req.user.id, id);
  }

  @ApiOperation({ summary: 'Update plan status' })
  @DocResponse(PlanStatusResponseDto)
  @Patch(':id/status')
  updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdatePlanStatusDto,
  ): Promise<PlanStatusResponseDto> {
    return this.plansService.updateStatus(req.user.id, id, dto);
  }

  @ApiOperation({ summary: 'Delete plan' })
  @Delete(':id')
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<{ message: string }> {
    await this.plansService.remove(req.user.id, id);
    return { message: 'Plan deleted successfully' };
  }
}
