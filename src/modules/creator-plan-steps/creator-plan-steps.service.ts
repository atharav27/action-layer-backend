import { Injectable } from '@nestjs/common';

import { CreateCreatorPlanStepDto } from './dtos/create-creator-plan-step.dto';
import { UpdateCreatorPlanStepDto } from './dtos/update-creator-plan-step.dto';
import { PrismaService } from '../../common/database/prisma.service';
import { CreatorPlanOwnershipService } from '../creator-plans/creator-plan-ownership.service';

@Injectable()
export class CreatorPlanStepsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ownership: CreatorPlanOwnershipService,
  ) {}

  async addStep(
    creatorPlanDayId: string,
    creatorId: string,
    dto: CreateCreatorPlanStepDto,
  ) {
    const day = await this.ownership.getOwnedDay(creatorPlanDayId, creatorId);
    this.ownership.assertDraft(day.creatorPlan.status);

    return this.prisma.creatorPlanStep.create({
      data: {
        creatorPlanDayId,
        title: dto.title,
        description: dto.description,
        taskType: dto.taskType,
        url: dto.url,
        actionPrompt: dto.actionPrompt,
        estimatedMinutes: dto.estimatedMinutes,
      },
    });
  }

  async updateStep(
    stepId: string,
    creatorId: string,
    dto: UpdateCreatorPlanStepDto,
  ) {
    await this.ownership.getOwnedStep(stepId, creatorId);

    return this.prisma.creatorPlanStep.update({
      where: { id: stepId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.taskType !== undefined ? { taskType: dto.taskType } : {}),
        ...(dto.url !== undefined ? { url: dto.url } : {}),
        ...(dto.actionPrompt !== undefined
          ? { actionPrompt: dto.actionPrompt }
          : {}),
        ...(dto.estimatedMinutes !== undefined
          ? { estimatedMinutes: dto.estimatedMinutes }
          : {}),
      },
    });
  }

  async removeStep(stepId: string, creatorId: string): Promise<void> {
    const step = await this.ownership.getOwnedStep(stepId, creatorId);
    this.ownership.assertDraft(step.creatorPlanDay.creatorPlan.status);
    await this.prisma.creatorPlanStep.delete({ where: { id: stepId } });
  }
}
