import { Controller, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { DaysService } from './days.service';
import {
  CompleteDayResponseDto,
  DayDetailResponseDto,
  UncompleteDayResponseDto,
} from './dtos/day-response.dto';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Plan Days')
@UseGuards(JwtAccessGuard)
@Controller({ path: 'days', version: '1' })
export class DaysController {
  constructor(private readonly daysService: DaysService) {}

  @ApiOperation({ summary: 'Get plan day by id' })
  @DocResponse(DayDetailResponseDto)
  @Get(':id')
  getOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<DayDetailResponseDto> {
    return this.daysService.getOne(req.user.id, id);
  }

  @ApiOperation({ summary: 'Mark plan day complete' })
  @DocResponse(CompleteDayResponseDto)
  @Patch(':id/complete')
  complete(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<CompleteDayResponseDto> {
    return this.daysService.complete(req.user.id, id);
  }

  @ApiOperation({ summary: 'Mark plan day incomplete' })
  @DocResponse(UncompleteDayResponseDto)
  @Patch(':id/uncomplete')
  uncomplete(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<UncompleteDayResponseDto> {
    return this.daysService.uncomplete(req.user.id, id);
  }
}
