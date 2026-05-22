import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ContentType, ItemStatus } from '@prisma/client';

import { ItemsService } from './items.service';
import { PrismaService } from '../../common/database/prisma.service';
import { PaginationService } from '../../common/helper/services/pagination.service';
import { ItemsQueueService } from '../../common/queue/items-queue.service';
import { ShortLinkAnalyticsService } from '../shortlinks/shortlink-analytics.service';

describe('ItemsService', () => {
  let service: ItemsService;

  const prismaMock = {
    savedItem: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    shortLink: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const paginationMock = {
    paginate: jest.fn(),
  };

  const queueMock = {
    enqueueMetadataJob: jest.fn(),
    cancelReminderJob: jest.fn(),
    enqueueReminderJob: jest.fn(),
  };

  const shortLinkAnalyticsMock = {
    incrementSaveCount: jest.fn(),
    incrementPlanCount: jest.fn(),
    incrementCompleteCount: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ItemsService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: PaginationService, useValue: paginationMock },
        { provide: ItemsQueueService, useValue: queueMock },
        { provide: ShortLinkAnalyticsService, useValue: shortLinkAnalyticsMock },
      ],
    }).compile();

    service = moduleRef.get(ItemsService);
  });

  it('create saves item and enqueues metadata job', async () => {
    prismaMock.savedItem.create.mockResolvedValue({
      id: 'item1',
      userId: 'u1',
      originalUrl: 'https://x.com',
      plan: null,
    });

    await service.create('u1', {
      originalUrl: 'https://x.com',
      source: 'share_sheet',
      category: 'Coding',
    });

    expect(prismaMock.savedItem.create).toHaveBeenCalled();
    expect(queueMock.enqueueMetadataJob).toHaveBeenCalledWith('item1');
  });

  it('createFromShortlink throws when code is missing', async () => {
    prismaMock.shortLink.findFirst.mockResolvedValue(null);

    await expect(
      service.createFromShortlink('u1', { code: 'abc123' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('list throws on invalid status filter', async () => {
    await expect(
      service.list('u1', { status: 'INVALID' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('list uses pagination helper and returns flattened payload', async () => {
    paginationMock.paginate.mockResolvedValue({
      items: [{ id: 'item1' }],
      metadata: {
        currentPage: 1,
        itemsPerPage: 20,
        totalItems: 1,
        totalPages: 1,
      },
    });

    const result = await service.list('u1', {
      page: 1,
      limit: 20,
      status: ItemStatus.UNREAD,
      contentType: ContentType.BOOKMARK,
    });

    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
  });

  it('updateStatus enforces ownership then updates', async () => {
    prismaMock.savedItem.findFirst.mockResolvedValue({
      id: 'item1',
      isFavorite: false,
      reminderJobId: null,
    });
    prismaMock.savedItem.update.mockResolvedValue({
      id: 'item1',
      status: ItemStatus.COMPLETED,
      updatedAt: new Date(),
    });

    const result = await service.updateStatus('u1', 'item1', {
      status: ItemStatus.COMPLETED,
    });

    expect(result.status).toBe(ItemStatus.COMPLETED);
  });

  it('categories returns distinct non-null categories', async () => {
    prismaMock.savedItem.findMany.mockResolvedValue([
      { category: 'Coding' },
      { category: 'Fitness' },
      { category: null },
    ]);

    const result = await service.categories('u1');
    expect(result.categories).toEqual(['Coding', 'Fitness']);
  });

  it('checkUrl returns exists=false when item does not exist', async () => {
    prismaMock.savedItem.findFirst.mockResolvedValue(null);

    const result = await service.checkUrl('u1', 'https://example.com/read');

    expect(result).toEqual({
      data: {
        exists: false,
        item: null,
      },
    });
  });

  it('checkUrl returns exists=true with preview when item exists', async () => {
    const createdAt = new Date('2026-04-28T00:00:00.000Z');
    prismaMock.savedItem.findFirst.mockResolvedValue({
      id: 'item1',
      title: 'Example title',
      thumbnailUrl: 'https://img.example.com/1.jpg',
      contentType: ContentType.ARTICLE,
      status: ItemStatus.UNREAD,
      isFavorite: false,
      category: 'Coding',
      createdAt,
    });

    const result = await service.checkUrl('u1', 'https://example.com/read');

    expect(result.data.exists).toBe(true);
    expect(result.data.item?.id).toBe('item1');
  });

  it('checkUrl throws on invalid url', async () => {
    await expect(service.checkUrl('u1', 'not-a-url')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
