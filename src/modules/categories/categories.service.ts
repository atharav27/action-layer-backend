import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../common/database/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
        _count: {
          select: {
            // Only count plans that are PUBLISHED and PUBLIC
            creatorPlans: {
              where: {
                status: 'PUBLISHED',
                visibility: 'PUBLIC',
              },
            },
          },
        },
      },
    });
  }

  async findOne(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
        createdAt: true,
        _count: {
          select: {
            creatorPlans: {
              where: {
                status: 'PUBLISHED',
                visibility: 'PUBLIC',
              },
            },
          },
        },
      },
    });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }
}
