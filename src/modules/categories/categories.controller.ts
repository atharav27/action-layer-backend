import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { CategoriesService } from './categories.service';
import { PublicRoute } from '../../common/auth/decorators/public-route.decorator';

@ApiTags('Categories')
@Controller({ path: 'categories', version: '1' })
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @PublicRoute()
  @ApiOperation({ summary: 'List all categories with published plan counts' })
  @Get()
  findAll() {
    return this.categoriesService.findAll();
  }

  @PublicRoute()
  @ApiOperation({ summary: 'Get a category by slug' })
  @Get(':slug')
  findOne(@Param('slug') slug: string) {
    return this.categoriesService.findOne(slug);
  }
}
