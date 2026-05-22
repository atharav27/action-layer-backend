import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContentType } from '@prisma/client';
import * as cheerio from 'cheerio';

import { PrismaService } from '../database/prisma.service';
import { detectIsPlanRequired, scrapeWithPuppeteer } from '../utils';

@Injectable()
export class QueueProcessingService {
  private readonly logger = new Logger(QueueProcessingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async processMetadata(itemId: string): Promise<void> {
    const item = await this.prisma.savedItem.findUnique({
      where: { id: itemId },
      select: { id: true, originalUrl: true },
    });

    if (!item) {
      throw new NotFoundException('Item not found for metadata processing');
    }

    await this.updateProcessingState(item.id, 'PROCESSING_METADATA', null);

    let title: string | null = null;
    let description: string | null = null;
    let thumbnail: string | null = null;

    try {
      const html = await this.fetchText(item.originalUrl);
      const $ = cheerio.load(html);

      title =
        this.cleanMeta($('meta[property="og:title"]').attr('content')) ??
        this.cleanMeta($('title').text()) ??
        null;
      description =
        this.cleanMeta($('meta[property="og:description"]').attr('content')) ??
        this.cleanMeta($('meta[name="description"]').attr('content')) ??
        null;
      thumbnail =
        this.cleanMeta($('meta[property="og:image"]').attr('content')) ?? null;
    } catch (e) {
      this.logger.warn(
        `Cheerio fetch/parse failed for URL: ${item.originalUrl}. Error: ${
          e instanceof Error ? e.message : String(e)
        }`,
      );
    }

    const puppeteerEnabled =
      this.configService.get<boolean>('queue.puppeteerEnabled') ?? true;
    if (!title && puppeteerEnabled) {
      this.logger.log(
        `Title not resolved via Cheerio. Falling back to Puppeteer for: ${item.originalUrl}`,
      );
      try {
        const puppeteerMeta = await scrapeWithPuppeteer(item.originalUrl);
        title = puppeteerMeta.title;
        description = puppeteerMeta.description;
        thumbnail = puppeteerMeta.thumbnailUrl;
      } catch (e) {
        this.logger.error(
          `Puppeteer fallback failed for URL: ${item.originalUrl}`,
          e instanceof Error ? e.stack : String(e),
        );
      }
    }

    // Hostname fallback if title is still missing
    if (!title) {
      try {
        const urlObj = new URL(item.originalUrl);
        title = urlObj.hostname;
      } catch {
        title = 'Untitled Resource';
      }
    }

    await this.prisma.savedItem.update({
      where: { id: item.id },
      data: {
        title,
        description,
        thumbnailUrl: thumbnail,
      },
    });
  }

  async processDetectType(itemId: string): Promise<void> {
    const item = await this.prisma.savedItem.findUnique({
      where: { id: itemId },
      select: {
        id: true,
        originalUrl: true,
        title: true,
        description: true,
      },
    });

    if (!item) {
      throw new NotFoundException('Item not found for content type detection');
    }

    await this.updateProcessingState(item.id, 'PROCESSING_DETECT_TYPE', null);

    const contentType = await this.detectContentType(item);
    const isPlanRequired = detectIsPlanRequired(item.title, contentType);

    await this.prisma.savedItem.update({
      where: { id: item.id },
      data: {
        contentType,
        isPlanRequired,
        isProcessed: true,
        processingStatus: 'COMPLETED',
        processingError: null,
        processedAt: new Date(),
      },
    });
  }


  async markProcessingFailed(
    itemId: string,
    errorMessage: string,
    attempts: number,
  ): Promise<void> {
    await this.prisma.savedItem.updateMany({
      where: { id: itemId },
      data: {
        isProcessed: false,
        processingStatus: 'FAILED',
        processingError: errorMessage.slice(0, 1000),
        processingAttempts: attempts,
      },
    });
  }

  async processReminder(jobData: {
    itemId: string;
    userId: string;
  }): Promise<void> {
    this.logger.log(
      `Reminder triggered for item=${jobData.itemId} user=${jobData.userId}`,
    );
  }

  private async detectContentType(item: {
    originalUrl: string;
    title: string | null;
    description: string | null;
  }): Promise<ContentType> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is required for content type detection');
    }

    const model =
      this.configService.get<string>('queue.geminiModel') ?? 'gemini-2.5-flash';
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
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 10,
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error(
        `Gemini detect-type failed: ${response.status} ${response.statusText}`,
      );
    }

    const payload = (await response.json()) as any;
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text as
      | string
      | undefined;

    if (!text) {
      throw new Error('Gemini detect-type returned empty response');
    }

    const normalized = text.toUpperCase();
    if (normalized.includes('ARTICLE')) return ContentType.ARTICLE;
    if (normalized.includes('VIDEO')) return ContentType.VIDEO;
    if (normalized.includes('PLAYLIST')) return ContentType.PLAYLIST;
    if (normalized.includes('PDF')) return ContentType.PDF;
    if (normalized.includes('AUDIO')) return ContentType.AUDIO;
    return ContentType.BOOKMARK;
  }

  private async fetchText(url: string): Promise<string> {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'ActionLayerBot/1.0',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch metadata URL: ${response.status}`);
    }

    return response.text();
  }

  private cleanMeta(value: string | undefined): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private async updateProcessingState(
    itemId: string,
    status: string,
    error: string | null,
  ): Promise<void> {
    await this.prisma.savedItem.updateMany({
      where: { id: itemId },
      data: {
        processingStatus: status,
        processingError: error,
      },
    });
  }
}
