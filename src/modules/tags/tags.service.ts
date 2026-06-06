import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../common/database/prisma.service';

@Injectable()
export class TagsService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: string) {
    if (!query || query.trim().length < 1) return { tags: [] };

    const tags = await this.prisma.tag.findMany({
      where: {
        name: {
          contains: query.toLowerCase().trim(),
          mode: 'insensitive',
        },
      },
      take: 10, // max 10 autocomplete suggestions
      orderBy: {
        // Sort by usage — most used tags first
        plans: {
          _count: 'desc',
        },
      },
      select: {
        id: true,
        name: true,
        _count: {
          select: { plans: true },
        },
      },
    });

    return { tags };
  }
}
