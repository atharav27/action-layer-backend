import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ContentType } from '@prisma/client';

import { ShortLinksService } from './shortlinks.service';
import { PrismaService } from '../../common/database/prisma.service';

describe('ShortLinksService', () => {
  let service: ShortLinksService;

  const prismaMock = {
    shortLink: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const configMock = {
    get: jest.fn((key: string) => {
      if (key === 'shortlink.baseUrl') return 'https://go.actionlayer.app';
      if (key === 'queue.geminiModel') return 'gemini-2.5-flash';
      return undefined;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaMock.$transaction.mockResolvedValue([[], 0]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ShortLinksService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: ConfigService, useValue: configMock },
      ],
    }).compile();

    service = moduleRef.get(ShortLinksService);
  });

  it('resolve increments tapCount and returns metadata', async () => {
    prismaMock.shortLink.findFirst.mockResolvedValue({
      id: 'sl1',
      code: 'abc123',
    });
    prismaMock.shortLink.update.mockResolvedValue({
      code: 'abc123',
      originalUrl: 'https://example.com',
      title: 'Example',
      description: null,
      thumbnail: null,
      contentType: ContentType.BOOKMARK,
      customTitle: null,
      customDescription: null,
      tapCount: 3,
    });

    const res = await service.resolve('abc123');
    expect(res.tapCount).toBe(3);
    expect(prismaMock.shortLink.update).toHaveBeenCalled();
  });

  it('resolve throws 404 when code not found', async () => {
    prismaMock.shortLink.findFirst.mockResolvedValue(null);
    await expect(service.resolve('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('remove throws 403 when link not owned by user', async () => {
    prismaMock.shortLink.findUnique.mockResolvedValue({
      id: 'sl1',
      createdBy: 'other',
      deletedAt: null,
    });

    await expect(service.remove('u1', 'sl1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('update throws 404 when short link is missing', async () => {
    prismaMock.shortLink.findUnique.mockResolvedValue(null);

    await expect(
      service.update('u1', 'missing', {
        customTitle: 'New',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('update throws 403 when short link belongs to another user', async () => {
    prismaMock.shortLink.findUnique.mockResolvedValue({
      id: 'sl1',
      createdBy: 'other-user',
      deletedAt: null,
    });

    await expect(
      service.update('u1', 'sl1', {
        customDescription: 'New description',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('update trims and persists editable fields', async () => {
    prismaMock.shortLink.findUnique.mockResolvedValue({
      id: 'sl1',
      createdBy: 'u1',
      deletedAt: null,
    });
    prismaMock.shortLink.update.mockResolvedValue({
      id: 'sl1',
      code: 'abc123',
      originalUrl: 'https://example.com',
      title: 'Example',
      description: null,
      thumbnail: null,
      contentType: ContentType.BOOKMARK,
      customTitle: 'My custom title',
      customDescription: null,
      tapCount: 1,
      createdAt: new Date('2026-04-28T00:00:00.000Z'),
    });

    const result = await service.update('u1', 'sl1', {
      customTitle: '  My custom title  ',
      customDescription: '   ',
    });

    expect(prismaMock.shortLink.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          customTitle: 'My custom title',
          customDescription: null,
        }),
      }),
    );
    expect(result.id).toBe('sl1');
  });
});
