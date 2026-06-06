import { ConflictException, Injectable } from '@nestjs/common';

import { CreateCreatorPlanDayDto } from './dtos/create-creator-plan-day.dto';
import { ReorderCreatorPlanDaysDto } from './dtos/reorder-creator-plan-days.dto';
import { UpdateCreatorPlanDayDto } from './dtos/update-creator-plan-day.dto';
import { PrismaService } from '../../common/database/prisma.service';
import { CreatorPlanOwnershipService } from '../creator-plans/creator-plan-ownership.service';

@Injectable()
export class CreatorPlanDaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ownership: CreatorPlanOwnershipService,
  ) {}

  async addDay(
    creatorPlanId: string,
    creatorId: string,
    dto: CreateCreatorPlanDayDto,
  ) {
    const plan = await this.ownership.getOwnedPlanOrThrow(
      creatorPlanId,
      creatorId,
      {
        requireDraft: true,
      },
    );

    const existing = await this.prisma.creatorPlanDay.findFirst({
      where: { creatorPlanId: plan.id, dayNumber: dto.dayNumber },
    });
    if (existing) {
      throw new ConflictException(
        `Day number ${dto.dayNumber} already exists on this plan`,
      );
    }

    return this.prisma.creatorPlanDay.create({
      data: {
        creatorPlanId: plan.id,
        dayNumber: dto.dayNumber,
        title: dto.title,
      },
      include: { steps: true },
    });
  }

  async updateDay(
    dayId: string,
    creatorId: string,
    dto: UpdateCreatorPlanDayDto,
  ) {
    const day = await this.ownership.getOwnedDay(dayId, creatorId);

    if (dto.dayNumber !== undefined && dto.dayNumber !== day.dayNumber) {
      const conflict = await this.prisma.creatorPlanDay.findFirst({
        where: {
          creatorPlanId: day.creatorPlanId,
          dayNumber: dto.dayNumber,
          NOT: { id: dayId },
        },
      });
      if (conflict) {
        throw new ConflictException(
          `Day number ${dto.dayNumber} already exists on this plan`,
        );
      }
    }

    return this.prisma.creatorPlanDay.update({
      where: { id: dayId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.dayNumber !== undefined ? { dayNumber: dto.dayNumber } : {}),
      },
      include: { steps: true },
    });
  }

  async removeDay(dayId: string, creatorId: string): Promise<void> {
    const day = await this.ownership.getOwnedDay(dayId, creatorId);
    this.ownership.assertDraft(day.creatorPlan.status);
    await this.prisma.creatorPlanDay.delete({ where: { id: dayId } });
  }

  async reorderDays(
    creatorPlanId: string,
    creatorId: string,
    dto: ReorderCreatorPlanDaysDto,
  ) {
    await this.ownership.getOwnedPlanOrThrow(creatorPlanId, creatorId, {
      requireDraft: true,
    });

    const days = await this.prisma.creatorPlanDay.findMany({
      where: { creatorPlanId },
      select: { id: true },
    });

    const existingIds = new Set(days.map((d) => d.id));
    if (dto.orderedIds.length !== days.length) {
      throw new ConflictException(
        'orderedIds must include every day on the plan',
      );
    }
    for (const id of dto.orderedIds) {
      if (!existingIds.has(id)) {
        throw new ConflictException(`Day ${id} does not belong to this plan`);
      }
    }

    await this.prisma.$transaction(
      dto.orderedIds.map((id, index) =>
        this.prisma.creatorPlanDay.update({
          where: { id },
          data: { dayNumber: index + 1 },
        }),
      ),
    );

    return this.prisma.creatorPlanDay.findMany({
      where: { creatorPlanId },
      orderBy: { dayNumber: 'asc' },
      include: { steps: true },
    });
  }
}
