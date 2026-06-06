import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { TagsService } from './tags.service';
import { PublicRoute } from '../../common/auth/decorators/public-route.decorator';

@ApiTags('Tags')
@Controller({ path: 'tags', version: '1' })
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @PublicRoute()
  @ApiOperation({ summary: 'Search tags for autocomplete — public' })
  @ApiQuery({ name: 'q', required: true, description: 'Search query (partial tag name)' })
  @Get('search')
  search(@Query('q') query: string) {
    return this.tagsService.search(query);
  }
}
