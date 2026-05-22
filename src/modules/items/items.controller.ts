import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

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
import { ItemsService } from './items.service';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';

type AuthenticatedRequest = Request & {
  user: {
    id: string;
  };
};

@ApiTags('Saved Items')
@UseGuards(JwtAccessGuard)
@Controller({ path: 'items', version: '1' })
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @ApiOperation({ summary: 'Save a new URL as item' })
  @DocResponse(SavedItemResponseDto, 201)
  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateItemDto,
  ): Promise<SavedItemResponseDto> {
    return this.itemsService.create(req.user.id, dto);
  }

  @ApiOperation({ summary: 'Save item from ActionLayer shortlink code' })
  @DocResponse(SavedItemResponseDto, 201)
  @Post('from-shortlink')
  createFromShortlink(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateItemFromShortlinkDto,
  ): Promise<SavedItemResponseDto> {
    return this.itemsService.createFromShortlink(req.user.id, dto);
  }

  @ApiOperation({ summary: 'List current user saved items' })
  @DocResponse(ListItemsResponseDto, 200)
  @Get()
  list(
    @Req() req: AuthenticatedRequest,
    @Query('status') status?: string,
    @Query('contentType') contentType?: string,
    @Query('category') category?: string,
    @Query('isFavorite', new ParseBoolPipe({ optional: true }))
    isFavorite?: boolean,
    @Query('hasPlan', new ParseBoolPipe({ optional: true })) hasPlan?: boolean,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: string,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ): Promise<ListItemsResponseDto> {
    return this.itemsService.list(req.user.id, {
      status,
      contentType,
      category,
      isFavorite,
      hasPlan,
      search,
      sortBy,
      order,
      page,
      limit,
    });
  }

  @ApiOperation({ summary: 'Get a saved item by id' })
  @DocResponse(SavedItemResponseDto, 200)
  @Get('categories')
  categories(@Req() req: AuthenticatedRequest): Promise<CategoriesResponseDto> {
    return this.itemsService.categories(req.user.id);
  }

  @ApiOperation({ summary: 'Check whether URL already exists in library' })
  @DocResponse(CheckItemResponseDto, 200)
  @Get('check')
  checkUrl(
    @Req() req: AuthenticatedRequest,
    @Query('url') url?: string,
  ): Promise<CheckItemResponseDto> {
    return this.itemsService.checkUrl(req.user.id, url ?? '');
  }

  @ApiOperation({ summary: 'Update item status' })
  @DocResponse(ItemStatusUpdateResponseDto, 200)
  @Patch(':id/status')
  updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateItemStatusDto,
  ): Promise<ItemStatusUpdateResponseDto> {
    return this.itemsService.updateStatus(req.user.id, id, dto);
  }

  @ApiOperation({ summary: 'Toggle item favorite' })
  @DocResponse(ItemFavoriteUpdateResponseDto, 200)
  @Patch(':id/favorite')
  toggleFavorite(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<ItemFavoriteUpdateResponseDto> {
    return this.itemsService.toggleFavorite(req.user.id, id);
  }

  @ApiOperation({ summary: 'Update item category' })
  @DocResponse(ItemCategoryUpdateResponseDto, 200)
  @Patch(':id/category')
  updateCategory(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateItemCategoryDto,
  ): Promise<ItemCategoryUpdateResponseDto> {
    return this.itemsService.updateCategory(req.user.id, id, dto);
  }

  @ApiOperation({ summary: 'Update item reminder' })
  @DocResponse(ItemReminderUpdateResponseDto, 200)
  @Patch(':id/reminder')
  updateReminder(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateItemReminderDto,
  ): Promise<ItemReminderUpdateResponseDto> {
    return this.itemsService.updateReminder(req.user.id, id, dto);
  }

  @ApiOperation({ summary: 'Delete item permanently' })
  @Delete(':id')
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<{ message: string }> {
    await this.itemsService.remove(req.user.id, id);
    return { message: 'Item deleted successfully' };
  }

  @ApiOperation({ summary: 'Get a saved item by id' })
  @DocResponse(SavedItemResponseDto, 200)
  @Get(':id')
  getOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<SavedItemResponseDto> {
    return this.itemsService.getOne(req.user.id, id);
  }
}
