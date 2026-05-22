import {
  Body,
  Patch,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';

import { CreateShortLinkDto } from './dtos/create-shortlink.dto';
import {
  ListShortLinksResponseDto,
  ResolveShortLinkResponseDto,
  ShortLinkResponseDto,
} from './dtos/shortlink-response.dto';
import { UpdateShortLinkDto } from './dtos/update-shortlink.dto';
import { ShortLinksService } from './shortlinks.service';
import { PublicRoute } from '../../common/auth/decorators/public-route.decorator';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { AuthTokenPayload } from '../../common/auth/interfaces/auth-token.interface';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Short Links')
@Controller({ path: 'shortlinks', version: '1' })
export class ShortLinksController {
  constructor(
    private readonly shortLinksService: ShortLinksService,
    private readonly jwtService: JwtService,
  ) {}

  @PublicRoute()
  @ApiOperation({ summary: 'Create a new short link' })
  @DocResponse(ShortLinkResponseDto, HttpStatus.CREATED)
  @Post()
  create(
    @Req() req: Request,
    @Body() dto: CreateShortLinkDto,
  ): Promise<ShortLinkResponseDto> {
    const userId = this.extractOptionalUserId(req);
    return this.shortLinksService.create(dto, userId);
  }

  @UseGuards(JwtAccessGuard)
  @ApiOperation({ summary: 'List current user short links' })
  @DocResponse(ListShortLinksResponseDto)
  @Get()
  list(@Req() req: AuthenticatedRequest): Promise<ListShortLinksResponseDto> {
    return this.shortLinksService.list(req.user.id);
  }

  @PublicRoute()
  @ApiOperation({ summary: 'Redirect short link by code' })
  @HttpCode(HttpStatus.FOUND)
  @Get(':code/redirect')
  async redirect(
    @Param('code') code: string,
    @Res() res: Response,
  ): Promise<void> {
    const originalUrl = await this.shortLinksService.resolveRedirect(code);
    res.redirect(HttpStatus.FOUND, originalUrl);
  }

  @PublicRoute()
  @ApiOperation({ summary: 'Resolve short link by code' })
  @DocResponse(ResolveShortLinkResponseDto)
  @Get(':code')
  resolve(@Param('code') code: string): Promise<ResolveShortLinkResponseDto> {
    return this.shortLinksService.resolve(code);
  }

  @UseGuards(JwtAccessGuard)
  @ApiOperation({ summary: 'Update user-owned short link metadata by id' })
  @DocResponse(ShortLinkResponseDto)
  @Patch(':id')
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateShortLinkDto,
  ): Promise<ShortLinkResponseDto> {
    return this.shortLinksService.update(req.user.id, id, dto);
  }

  @UseGuards(JwtAccessGuard)
  @ApiOperation({ summary: 'Delete user-owned short link by id' })
  @Delete(':id')
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<{ message: string }> {
    await this.shortLinksService.remove(req.user.id, id);
    return { message: 'Short link deleted successfully' };
  }

  private extractOptionalUserId(req: Request): string | null {
    const authHeader = req.header('authorization');
    if (!authHeader) {
      return null;
    }

    const [scheme, token] = authHeader.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Invalid bearer token');
    }

    try {
      const payload = this.jwtService.verify<AuthTokenPayload>(token);
      if (payload.type !== 'access' || payload.actor !== 'CUSTOMER') {
        throw new UnauthorizedException('Invalid bearer token');
      }
      return payload.sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
