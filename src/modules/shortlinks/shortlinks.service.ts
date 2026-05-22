import { randomBytes } from 'crypto';

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContentType } from '@prisma/client';
import * as cheerio from 'cheerio';

import { CreateShortLinkDto } from './dtos/create-shortlink.dto';
import {
  ListShortLinksResponseDto,
  ResolveShortLinkResponseDto,
  ShortLinkResponseDto,
} from './dtos/shortlink-response.dto';
import { UpdateShortLinkDto } from './dtos/update-shortlink.dto';
import { PrismaService } from '../../common/database/prisma.service';
import { normalizeUrl } from '../../common/utils';

@Injectable()
export class ShortLinksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async create(
    dto: CreateShortLinkDto,
    createdBy: string | null,
  ): Promise<ShortLinkResponseDto> {
    const normalizedUrl = normalizeUrl(dto.originalUrl);
    const code = await this.generateUniqueCode();

    const metadata = await this.tryExtractMetadata(normalizedUrl);
    const contentType = await this.tryDetectType({
      originalUrl: normalizedUrl,
      title: metadata.title,
      description: metadata.description,
    });

    const record = await this.prisma.shortLink.create({
      data: {
        code,
        originalUrl: normalizedUrl,
        title: metadata.title,
        description: metadata.description,
        thumbnail: metadata.thumbnail,
        contentType,
        customTitle: dto.customTitle ?? null,
        customDescription: dto.customDescription ?? null,
        createdBy,
      },
    });

    return this.toShortLinkResponse(record);
  }


  async resolve(code: string): Promise<ResolveShortLinkResponseDto> {
    const link = await this.prisma.shortLink.findFirst({
      where: { code, deletedAt: null },
    });
    if (!link) {
      throw new NotFoundException('Short link code not found');
    }

    const updated = await this.prisma.shortLink.update({
      where: { id: link.id },
      data: { tapCount: { increment: 1 } },
      select: {
        code: true,
        originalUrl: true,
        title: true,
        description: true,
        thumbnail: true,
        contentType: true,
        customTitle: true,
        customDescription: true,
        tapCount: true,
      },
    });

    return updated;
  }

  async resolveRedirect(code: string): Promise<string> {
    const link = await this.prisma.shortLink.findFirst({
      where: { code, deletedAt: null },
      select: { id: true, originalUrl: true },
    });
    if (!link) {
      throw new NotFoundException('Short link code not found');
    }

    await this.prisma.shortLink.update({
      where: { id: link.id },
      data: { tapCount: { increment: 1 } },
    });

    return link.originalUrl;
  }

  async list(userId: string): Promise<ListShortLinksResponseDto> {
    const [shortLinks, total] = await this.prisma.$transaction([
      this.prisma.shortLink.findMany({
        where: { createdBy: userId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.shortLink.count({
        where: { createdBy: userId, deletedAt: null },
      }),
    ]);

    return {
      shortLinks: shortLinks.map((link) => this.toShortLinkResponse(link)),
      total,
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    const link = await this.prisma.shortLink.findUnique({
      where: { id },
      select: { id: true, createdBy: true, deletedAt: true },
    });

    if (!link || link.deletedAt) {
      throw new NotFoundException('Short link not found');
    }

    if (!link.createdBy || link.createdBy !== userId) {
      throw new ForbiddenException('Short link does not belong to you');
    }

    await this.prisma.shortLink.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateShortLinkDto,
  ): Promise<ShortLinkResponseDto> {
    const link = await this.prisma.shortLink.findUnique({
      where: { id },
      select: { id: true, createdBy: true, deletedAt: true },
    });

    if (!link || link.deletedAt) {
      throw new NotFoundException('Short link not found');
    }

    if (!link.createdBy || link.createdBy !== userId) {
      throw new ForbiddenException('Short link does not belong to you');
    }

    const updated = await this.prisma.shortLink.update({
      where: { id },
      data: {
        ...(dto.customTitle !== undefined
          ? { customTitle: this.normalizeEditableField(dto.customTitle) }
          : {}),
        ...(dto.customDescription !== undefined
          ? {
              customDescription: this.normalizeEditableField(
                dto.customDescription,
              ),
            }
          : {}),
      },
    });

    return this.toShortLinkResponse(updated);
  }

  private toShortLinkResponse(link: {
    id: string;
    code: string;
    originalUrl: string;
    title: string | null;
    description: string | null;
    thumbnail: string | null;
    contentType: ContentType;
    customTitle: string | null;
    customDescription: string | null;
    tapCount: number;
    saveCount: number;
    planCount: number;
    completeCount: number;
    createdAt: Date;
  }): ShortLinkResponseDto {
    const shortLinkBase =
      this.configService.get<string>('shortlink.baseUrl') ??
      'https://go.actionlayer.app';
    const normalized = shortLinkBase.replace(/\/+$/, '');

    return {
      ...link,
      shortUrl: `${normalized}/s/${link.code}`,
    };
  }


  private async generateUniqueCode(): Promise<string> {
    for (let i = 0; i < 10; i += 1) {
      const code = randomBytes(6).toString('base64url').slice(0, 6);
      const exists = await this.prisma.shortLink.findFirst({
        where: { code },
        select: { id: true },
      });
      if (!exists) {
        return code;
      }
    }
    throw new Error('Unable to generate a unique short code');
  }

  private async tryExtractMetadata(url: string): Promise<{
    title: string | null;
    description: string | null;
    thumbnail: string | null;
  }> {
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'User-Agent': 'ActionLayerBot/1.0' },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        return { title: null, description: null, thumbnail: null };
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      const title =
        this.cleanMeta($('meta[property="og:title"]').attr('content')) ??
        this.cleanMeta($('title').text()) ??
        null;
      const description =
        this.cleanMeta($('meta[property="og:description"]').attr('content')) ??
        this.cleanMeta($('meta[name="description"]').attr('content')) ??
        null;
      const thumbnail =
        this.cleanMeta($('meta[property="og:image"]').attr('content')) ?? null;

      return { title, description, thumbnail };
    } catch {
      return { title: null, description: null, thumbnail: null };
    }
  }

  private async tryDetectType(item: {
    originalUrl: string;
    title: string | null;
    description: string | null;
  }): Promise<ContentType> {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return ContentType.BOOKMARK;
      }

      const model =
        this.configService.get<string>('queue.geminiModel') ??
        'gemini-2.5-flash';
      const prompt = [
        'Classify this resource into one of: ARTICLE, VIDEO, PLAYLIST, PDF, AUDIO, BOOKMARK.',
        'Return exactly one token from that list.',
        `URL: ${item.originalUrl}`,
        `Title: ${item.title ?? ''}`,
        `Description: ${item.description ?? ''}`,
      ].join('\n');

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0, maxOutputTokens: 10 },
          }),
        },
      );

      if (!response.ok) {
        return ContentType.BOOKMARK;
      }

      const payload = (await response.json()) as any;
      const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text as
        | string
        | undefined;
      if (!text) {
        return ContentType.BOOKMARK;
      }

      const normalized = text.toUpperCase();
      if (normalized.includes('ARTICLE')) return ContentType.ARTICLE;
      if (normalized.includes('VIDEO')) return ContentType.VIDEO;
      if (normalized.includes('PLAYLIST')) return ContentType.PLAYLIST;
      if (normalized.includes('PDF')) return ContentType.PDF;
      if (normalized.includes('AUDIO')) return ContentType.AUDIO;
      return ContentType.BOOKMARK;
    } catch {
      return ContentType.BOOKMARK;
    }
  }

  private cleanMeta(value: string | undefined): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private normalizeEditableField(value: string | null): string | null {
    if (value === null) return null;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
}
