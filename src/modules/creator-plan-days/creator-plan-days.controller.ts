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

import { CreatorPlanDaysService } from './creator-plan-days.service';
import { CreateCreatorPlanDayDto } from './dtos/create-creator-plan-day.dto';
import { ReorderCreatorPlanDaysDto } from './dtos/reorder-creator-plan-days.dto';
import { UpdateCreatorPlanDayDto } from './dtos/update-creator-plan-day.dto';
import { Roles } from '../../common/auth/decorators/roles.decorator';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { RolesGuard } from '../../common/auth/guards/roles.guard';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';
import { CreatorPlanDayResponseDto } from '../creator-plans/dtos/creator-plan-response.dto';

type AuthRequest = Request & { user: { id: string } };

@ApiTags('Creator Plan Days')
@Roles(UserRole.CREATOR)
@UseGuards(JwtAccessGuard, RolesGuard)
@Controller({ version: '1' })
export class CreatorPlanDaysController {
  constructor(private readonly daysService: CreatorPlanDaysService) {}

  @ApiOperation({ summary: 'Add day to draft creator plan' })
  @DocResponse(CreatorPlanDayResponseDto, HttpStatus.CREATED)
  @Post('creator-plans/:planId/days')
  addDay(
    @Req() req: AuthRequest,
    @Param('planId') planId: string,
    @Body() dto: CreateCreatorPlanDayDto,
  ) {
    return this.daysService.addDay(planId, req.user.id, dto);
  }

  @ApiOperation({ summary: 'Reorder days on draft creator plan' })
  @DocResponse(CreatorPlanDayResponseDto)
  @Post('creator-plans/:planId/days/reorder')
  reorder(
    @Req() req: AuthRequest,
    @Param('planId') planId: string,
    @Body() dto: ReorderCreatorPlanDaysDto,
  ) {
    return this.daysService.reorderDays(planId, req.user.id, dto);
  }

  @ApiOperation({ summary: 'Update creator plan day' })
  @DocResponse(CreatorPlanDayResponseDto)
  @Patch('creator-plan-days/:id')
  updateDay(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateCreatorPlanDayDto,
  ) {
    return this.daysService.updateDay(id, req.user.id, dto);
  }

  @ApiOperation({ summary: 'Remove day from draft creator plan' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('creator-plan-days/:id')
  async removeDay(@Req() req: AuthRequest, @Param('id') id: string) {
    await this.daysService.removeDay(id, req.user.id);
  }
}
