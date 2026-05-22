import { Logger } from '@nestjs/common';

class Semaphore {
  private activeCount = 0;
  private queue: (() => void)[] = [];

  constructor(private readonly maxConcurrency: number) {}

  async acquire(): Promise<void> {
    if (this.activeCount < this.maxConcurrency) {
      this.activeCount++;
      return;
    }
    return new Promise<void>((resolve) => {
      this.queue.push(resolve);
    });
  }

  release(): void {
    if (this.queue.length > 0) {
      const next = this.queue.shift();
      if (next) {
        next();
      }
    } else {
      this.activeCount--;
    }
  }
}

const logger = new Logger('PuppeteerScraper');
const semaphore = new Semaphore(3);

export async function scrapeWithPuppeteer(url: string): Promise<{
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
}> {
  await semaphore.acquire();
  let browser: any = null;
  try {
    // Dynamic import to avoid crash if puppeteer is not installed or loaded
    const puppeteer = await import('puppeteer');
    
    browser = await puppeteer.launch({
      headless: 'new' as any,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    const page = await browser.newPage();
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
    );
    await page.setDefaultNavigationTimeout(15000);

    await page.goto(url, { waitUntil: 'domcontentloaded' });

    // Wait a brief moment for client-side JS rendering if needed
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1000)));

    const metadata = await page.evaluate(() => {
      const getMeta = (metaName: string) => {
        const metas = document.getElementsByTagName('meta');
        for (let i = 0; i < metas.length; i++) {
          if (
            metas[i].getAttribute('name') === metaName ||
            metas[i].getAttribute('property') === metaName
          ) {
            return metas[i].getAttribute('content');
          }
        }
        return null;
      };

      return {
        title: document.title || getMeta('og:title') || getMeta('twitter:title'),
        description:
          getMeta('description') ||
          getMeta('og:description') ||
          getMeta('twitter:description'),
        thumbnailUrl: getMeta('og:image') || getMeta('twitter:image'),
      };
    });

    return {
      title: metadata.title ? metadata.title.trim() : null,
      description: metadata.description ? metadata.description.trim() : null,
      thumbnailUrl: metadata.thumbnailUrl ? metadata.thumbnailUrl.trim() : null,
    };
  } catch (error) {
    logger.error(
      `Error scraping URL with Puppeteer: ${url}`,
      error instanceof Error ? error.stack : String(error),
    );
    return { title: null, description: null, thumbnailUrl: null };
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch (err) {
        logger.error(
          'Failed to close Puppeteer browser',
          err instanceof Error ? err.stack : String(err),
        );
      }
    }
    semaphore.release();
  }
}
