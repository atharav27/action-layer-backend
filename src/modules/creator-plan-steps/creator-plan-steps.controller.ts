import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Request } from 'express';

import { CreatorPlanStepsService } from './creator-plan-steps.service';
import { CreateCreatorPlanStepDto } from './dtos/create-creator-plan-step.dto';
import { UpdateCreatorPlanStepDto } from './dtos/update-creator-plan-step.dto';
import { Roles } from '../../common/auth/decorators/roles.decorator';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { RolesGuard } from '../../common/auth/guards/roles.guard';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';
import { CreatorPlanStepResponseDto } from '../creator-plans/dtos/creator-plan-response.dto';

type AuthRequest = Request & { user: { id: string } };

@ApiTags('Creator Plan Steps')
@Roles(UserRole.CREATOR)
@UseGuards(JwtAccessGuard, RolesGuard)
@Controller({ version: '1' })
export class CreatorPlanStepsController {
  constructor(private readonly stepsService: CreatorPlanStepsService) {}

  @ApiOperation({ summary: 'Add step to creator plan day' })
  @DocResponse(CreatorPlanStepResponseDto, HttpStatus.CREATED)
  @Post('creator-plan-days/:dayId/steps')
  addStep(
    @Req() req: AuthRequest,
    @Param('dayId') dayId: string,
    @Body() dto: CreateCreatorPlanStepDto,
  ) {
    return this.stepsService.addStep(dayId, req.user.id, dto);
  }

  @ApiOperation({ summary: 'Update creator plan step' })
  @DocResponse(CreatorPlanStepResponseDto)
  @Patch('creator-plan-steps/:id')
  updateStep(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateCreatorPlanStepDto,
  ) {
    return this.stepsService.updateStep(id, req.user.id, dto);
  }

  @ApiOperation({ summary: 'Delete creator plan step' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('creator-plan-steps/:id')
  async removeStep(@Req() req: AuthRequest, @Param('id') id: string) {
    await this.stepsService.removeStep(id, req.user.id);
  }
}
