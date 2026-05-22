import { Body, Controller, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import {
  CompleteStepResponseDto,
  StepNoteResponseDto,
  UncompleteStepResponseDto,
} from './dtos/step-response.dto';
import { UpdateStepNoteDto } from './dtos/update-step-note.dto';
import { StepsService } from './steps.service';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Plan Steps')
@UseGuards(JwtAccessGuard)
@Controller({ path: 'steps', version: '1' })
export class StepsController {
  constructor(private readonly stepsService: StepsService) {}

  @ApiOperation({ summary: 'Mark a plan step complete' })
  @DocResponse(CompleteStepResponseDto)
  @Patch(':id/complete')
  complete(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<CompleteStepResponseDto> {
    return this.stepsService.complete(req.user.id, id);
  }

  @ApiOperation({ summary: 'Mark a plan step incomplete' })
  @DocResponse(UncompleteStepResponseDto)
  @Patch(':id/uncomplete')
  uncomplete(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<UncompleteStepResponseDto> {
    return this.stepsService.uncomplete(req.user.id, id);
  }

  @ApiOperation({ summary: 'Update plan step note' })
  @DocResponse(StepNoteResponseDto)
  @Patch(':id/note')
  updateNote(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateStepNoteDto,
  ): Promise<StepNoteResponseDto> {
    return this.stepsService.updateNote(req.user.id, id, dto);
  }
}
