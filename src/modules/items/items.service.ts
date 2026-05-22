import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContentType, ItemStatus, Prisma } from '@prisma/client';

import { CategoriesResponseDto } from './dtos/categories-response.dto';
import { CheckItemResponseDto } from './dtos/check-item-response.dto';
import { CreateItemFromShortlinkDto } from './dtos/create-item-from-shortlink.dto';
import { CreateItemDto } from './dtos/create-item.dto';
import { ItemCategoryUpdateResponseDto } from './dtos/item-category-update-response.dto';
import { ItemFavoriteUpdateResponseDto } from './dtos/item-favorite-update-response.dto';
import { ItemReminderUpdateResponseDto } from './dtos/item-reminder-update-response.dto';
import { ItemStatusUpdateResponseDto } from './dtos/item-status-update-response.dto';
import { ListItemsResponseDto } from './dtos/list-items-response.dto';
import { SavedItemResponseDto } from './dtos/saved-item-response.dto';
import { UpdateItemCategoryDto } from './dtos/update-item-category.dto';
import { UpdateItemReminderDto } from './dtos/update-item-reminder.dto';
import { UpdateItemStatusDto } from './dtos/update-item-status.dto';
import { PrismaService } from '../../common/database/prisma.service';
import { PaginationService } from '../../common/helper/services/pagination.service';
import { ItemsQueueService } from '../../common/queue/items-queue.service';
import { normalizeUrl } from '../../common/utils';
import { ShortLinkAnalyticsService } from '../shortlinks/shortlink-analytics.service';

type ListItemsQuery = {
  status?: string;
  contentType?: string;
  category?: string;
  isFavorite?: boolean;
  hasPlan?: boolean;
  search?: string;
  sortBy?: string;
  order?: string;
  page?: number;
  limit?: number;
};

@Injectable()
export class ItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paginationService: PaginationService,
    private readonly itemsQueueService: ItemsQueueService,
    private readonly shortLinkAnalyticsService: ShortLinkAnalyticsService,
  ) {}

  async create(
    userId: string,
    dto: CreateItemDto,
  ): Promise<SavedItemResponseDto> {
    const normalizedUrl = normalizeUrl(dto.originalUrl);
    const item = await this.prisma.savedItem.create({
      data: {
        userId,
        originalUrl: normalizedUrl,
        source: dto.source ?? null,
        category: dto.category ?? null,
        isProcessed: false,
        processingStatus: 'QUEUED',
        processingError: null,
        contentType: ContentType.BOOKMARK,
        status: ItemStatus.UNREAD,
      },
      include: { plan: true },
    });

    await this.itemsQueueService.enqueueMetadataJob(item.id);
    return item as unknown as SavedItemResponseDto;
  }

  async createFromShortlink(
    userId: string,
    dto: CreateItemFromShortlinkDto,
  ): Promise<SavedItemResponseDto> {
    const shortLink = await this.prisma.shortLink.findFirst({
      where: {
        code: dto.code,
        deletedAt: null,
      },
    });

    if (!shortLink) {
      throw new NotFoundException('Short link code not found');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.shortLink.update({
        where: { id: shortLink.id },
        data: {
          tapCount: { increment: 1 },
        },
      });

      // Increment short link save count
      await this.shortLinkAnalyticsService.incrementSaveCount(shortLink.code, tx);

      const normalizedUrl = normalizeUrl(shortLink.originalUrl);

      return tx.savedItem.create({
        data: {
          userId,
          originalUrl: normalizedUrl,
          title: shortLink.title,
          description: shortLink.description,
          thumbnailUrl: shortLink.thumbnail,
          contentType: shortLink.contentType,
          source: 'deep_link',
          shortLinkCode: shortLink.code,
          isProcessed: true,
          processingStatus: 'COMPLETED',
          processedAt: new Date(),
          status: ItemStatus.UNREAD,
        },
        include: {
          plan: true,
        },
      });
    });

    return result as unknown as SavedItemResponseDto;
  }


  async list(
    userId: string,
    query: ListItemsQuery,
  ): Promise<ListItemsResponseDto> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(50, Math.max(1, query.limit ?? 20));
    const sortBy = query.sortBy === 'updatedAt' ? 'updatedAt' : 'createdAt';
    const order: Prisma.SortOrder = query.order === 'asc' ? 'asc' : 'desc';

    const where: Prisma.SavedItemWhereInput = { userId };

    if (query.status) {
      if (!Object.values(ItemStatus).includes(query.status as ItemStatus)) {
        throw new BadRequestException('Invalid status value');
      }
      where.status = query.status as ItemStatus;
    }

    if (query.contentType) {
      if (
        !Object.values(ContentType).includes(query.contentType as ContentType)
      ) {
        throw new BadRequestException('Invalid content type value');
      }
      where.contentType = query.contentType as ContentType;
    }

    if (query.category) {
      where.category = query.category;
    }

    if (query.isFavorite !== undefined) {
      where.isFavorite = query.isFavorite;
    }

    if (query.hasPlan !== undefined) {
      where.plan = query.hasPlan ? { is: {} } : { is: null };
    }

    if (query.search) {
      where.OR = [
        {
          title: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
      ];
    }

    const result = await this.paginationService.paginate<any>(
      this.prisma.savedItem,
      where,
      {
        page,
        limit,
        orderBy: {
          [sortBy]: order,
        },
        select: {
          id: true,
          originalUrl: true,
          title: true,
          contentType: true,
          status: true,
          isProcessed: true,
          isFavorite: true,
          category: true,
          createdAt: true,
        },
      },
    );

    return {
      items: result.items,
      total: result.metadata.totalItems,
      page: result.metadata.currentPage,
      limit: result.metadata.itemsPerPage,
      totalPages: result.metadata.totalPages,
    };
  }

  async getOne(userId: string, id: string): Promise<SavedItemResponseDto> {
    const item = await this.prisma.savedItem.findFirst({
      where: { id, userId },
      include: {
        plan: {
          include: {
            days: {
              orderBy: { dayNumber: 'asc' },
              include: {
                steps: {
                  orderBy: { createdAt: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Item not found');
    }

    return item as unknown as SavedItemResponseDto;
  }

  async updateStatus(
    userId: string,
    id: string,
    dto: UpdateItemStatusDto,
  ): Promise<ItemStatusUpdateResponseDto> {
    await this.ensureOwned(userId, id);

    const item = await this.prisma.savedItem.update({
      where: { id },
      data: {
        status: dto.status,
      },
      select: {
        id: true,
        status: true,
        updatedAt: true,
      },
    });

    return item;
  }

  async toggleFavorite(
    userId: string,
    id: string,
  ): Promise<ItemFavoriteUpdateResponseDto> {
    const existing = await this.ensureOwned(userId, id);

    const item = await this.prisma.savedItem.update({
      where: { id },
      data: {
        isFavorite: !existing.isFavorite,
      },
      select: {
        id: true,
        isFavorite: true,
        updatedAt: true,
      },
    });

    return item;
  }

  async updateCategory(
    userId: string,
    id: string,
    dto: UpdateItemCategoryDto,
  ): Promise<ItemCategoryUpdateResponseDto> {
    await this.ensureOwned(userId, id);
    const item = await this.prisma.savedItem.update({
      where: { id },
      data: {
        category: dto.category ?? null,
      },
      select: {
        id: true,
        category: true,
        updatedAt: true,
      },
    });

    return item;
  }

  async updateReminder(
    userId: string,
    id: string,
    dto: UpdateItemReminderDto,
  ): Promise<ItemReminderUpdateResponseDto> {
    const existing = await this.ensureOwned(userId, id);

    let remindAt: Date | null = null;
    if (dto.remindAt) {
      remindAt = new Date(dto.remindAt);
      if (Number.isNaN(remindAt.getTime())) {
        throw new BadRequestException('Invalid datetime');
      }
    }

    const item = await this.prisma.savedItem.update({
      where: { id },
      data: {
        remindAt,
      },
      select: {
        id: true,
        remindAt: true,
        updatedAt: true,
      },
    });

    if (existing.reminderJobId) {
      await this.itemsQueueService.cancelReminderJob(existing.reminderJobId);
    }

    if (item.remindAt) {
      const reminderJobId = await this.itemsQueueService.enqueueReminderJob({
        itemId: id,
        userId,
        remindAt: item.remindAt,
      });
      await this.prisma.savedItem.update({
        where: { id },
        data: { reminderJobId },
      });
    } else {
      await this.prisma.savedItem.update({
        where: { id },
        data: { reminderJobId: null },
      });
    }

    return item;
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.ensureOwned(userId, id);
    await this.prisma.savedItem.delete({ where: { id } });
  }

  async categories(userId: string): Promise<CategoriesResponseDto> {
    const rows = await this.prisma.savedItem.findMany({
      where: {
        userId,
        category: { not: null },
      },
      distinct: ['category'],
      select: {
        category: true,
      },
      orderBy: {
        category: 'asc',
      },
    });

    return {
      categories: rows
        .map((r) => r.category)
        .filter((c): c is string => Boolean(c)),
    };
  }

  async checkUrl(userId: string, url: string): Promise<CheckItemResponseDto> {
    if (!url || !url.trim()) {
      throw new BadRequestException('url is required');
    }
    const normalized = normalizeUrl(url);

    let parsed: URL;
    try {
      parsed = new URL(normalized);
    } catch {
      throw new BadRequestException('Invalid url');
    }

    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      !parsed.hostname.includes('.')
    ) {
      throw new BadRequestException('Invalid url');
    }

    const item = await this.prisma.savedItem.findFirst({
      where: {
        userId,
        originalUrl: normalized,
      },

      select: {
        id: true,
        title: true,
        thumbnailUrl: true,
        contentType: true,
        status: true,
        isFavorite: true,
        category: true,
        createdAt: true,
      },
    });

    if (!item) {
      return {
        data: {
          exists: false,
          item: null,
        },
      };
    }

    return {
      data: {
        exists: true,
        item,
      },
    };
  }

  private async ensureOwned(
    userId: string,
    id: string,
  ): Promise<{
    id: string;
    isFavorite: boolean;
    reminderJobId: string | null;
  }> {
    const item = await this.prisma.savedItem.findFirst({
      where: { id, userId },
      select: {
        id: true,
        isFavorite: true,
        reminderJobId: true,
      },
    });

    if (!item) {
      throw new NotFoundException('Item not found');
    }

    return item;
  }
}
