import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Request } from 'express';

import { CreatorPlansService } from './creator-plans.service';
import { CreateCreatorPlanDto } from './dtos/create-creator-plan.dto';
import {
  CreatorPlanAnalyticsResponseDto,
  CreatorPlanResponseDto,
  DiscoverCreatorPlansResponseDto,
} from './dtos/creator-plan-response.dto';
import { DiscoverCreatorPlansQueryDto } from './dtos/discover-creator-plans-query.dto';
import { SetTagsDto } from './dtos/set-tags.dto';
import { UpdateCreatorPlanDto } from './dtos/update-creator-plan.dto';
import { PublicRoute } from '../../common/auth/decorators/public-route.decorator';
import { Roles } from '../../common/auth/decorators/roles.decorator';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { RolesGuard } from '../../common/auth/guards/roles.guard';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';

type AuthRequest = Request & { user: { id: string; role: UserRole } };

@ApiTags('Creator Plans')
@Controller({ path: 'creator-plans', version: '1' })
@UseGuards(JwtAccessGuard, RolesGuard)
export class CreatorPlansController {
  constructor(private readonly creatorPlansService: CreatorPlansService) {}

  // ─── Public routes (must be before :id routes) ────────────────────────────

  @PublicRoute()
  @ApiOperation({ summary: 'Discover published creator plans' })
  @DocResponse(DiscoverCreatorPlansResponseDto)
  @Get('discover')
  discover(@Query() query: DiscoverCreatorPlansQueryDto) {
    return this.creatorPlansService.discover(query);
  }

  @PublicRoute()
  @ApiOperation({ summary: 'Get published creator plan by share code' })
  @DocResponse(CreatorPlanResponseDto)
  @Get('by-share-code/:code')
  findByShareCode(@Param('code') code: string) {
    return this.creatorPlansService.findByShareCode(code);
  }

  // ─── Creator-only routes ──────────────────────────────────────────────────

  @Roles(UserRole.CREATOR)
  @ApiOperation({ summary: 'Create a draft creator plan' })
  @DocResponse(CreatorPlanResponseDto, HttpStatus.CREATED)
  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateCreatorPlanDto) {
    return this.creatorPlansService.create(req.user.id, dto);
  }

  @Roles(UserRole.CREATOR)
  @ApiOperation({ summary: 'List creator plans for current user' })
  @DocResponse(CreatorPlanResponseDto)
  @Get()
  findAll(@Req() req: AuthRequest) {
    return this.creatorPlansService.findAll(req.user.id);
  }

  @Roles(UserRole.CREATOR)
  @ApiOperation({ summary: 'Get creator plan by id' })
  @DocResponse(CreatorPlanResponseDto)
  @Get(':id')
  findOne(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.creatorPlansService.findOne(id, req.user.id);
  }

  @Roles(UserRole.CREATOR)
  @ApiOperation({ summary: 'Update creator plan' })
  @DocResponse(CreatorPlanResponseDto)
  @Patch(':id')
  update(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateCreatorPlanDto,
  ) {
    return this.creatorPlansService.update(id, req.user.id, dto);
  }

  @Roles(UserRole.CREATOR)
  @ApiOperation({ summary: 'Delete draft creator plan' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  async remove(@Req() req: AuthRequest, @Param('id') id: string) {
    await this.creatorPlansService.remove(id, req.user.id);
  }

  @Roles(UserRole.CREATOR)
  @ApiOperation({ summary: 'Publish creator plan' })
  @DocResponse(CreatorPlanResponseDto)
  @Post(':id/publish')
  publish(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.creatorPlansService.publish(id, req.user.id);
  }

  @Roles(UserRole.CREATOR)
  @ApiOperation({ summary: 'Archive creator plan' })
  @DocResponse(CreatorPlanResponseDto)
  @Post(':id/archive')
  archive(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.creatorPlansService.archive(id, req.user.id);
  }

  @Roles(UserRole.CREATOR)
  @ApiOperation({
    summary: 'Set tags on a creator plan (replaces all existing tags)',
  })
  @HttpCode(HttpStatus.OK)
  @Post(':id/tags')
  setTags(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() dto: SetTagsDto,
  ) {
    return this.creatorPlansService.setTags(id, req.user.id, dto.tags);
  }

  @Roles(UserRole.CREATOR)
  @ApiOperation({ summary: 'Creator plan analytics' })
  @DocResponse(CreatorPlanAnalyticsResponseDto)
  @Get(':id/analytics')
  getAnalytics(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.creatorPlansService.getAnalytics(id, req.user.id);
  }
}
