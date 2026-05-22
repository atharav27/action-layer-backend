import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';

@Injectable()
export class ShortLinkAnalyticsService {
  private readonly logger = new Logger(ShortLinkAnalyticsService.name);

  constructor(private readonly prisma: PrismaService) {}

  private getClient(tx?: any) {
    return tx || this.prisma;
  }

  async incrementSaveCount(code: string, tx?: any): Promise<void> {
    if (!code) return;
    try {
      const client = this.getClient(tx);
      await client.shortLink.update({
        where: { code },
        data: {
          saveCount: { increment: 1 },
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to increment saveCount for shortLink code: ${code}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async incrementPlanCount(code: string, tx?: any): Promise<void> {
    if (!code) return;
    try {
      const client = this.getClient(tx);
      await client.shortLink.update({
        where: { code },
        data: {
          planCount: { increment: 1 },
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to increment planCount for shortLink code: ${code}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async incrementCompleteCount(code: string, tx?: any): Promise<void> {
    if (!code) return;
    try {
      const client = this.getClient(tx);
      await client.shortLink.update({
        where: { code },
        data: {
          completeCount: { increment: 1 },
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to increment completeCount for shortLink code: ${code}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
