import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConnectionOptions, JobsOptions, Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

import { QueueProcessingService } from './queue-processing.service';
import {
  DetectTypeJobData,
  MetadataJobData,
  ReminderJobData,
} from './queue.types';

@Injectable()
export class ItemsQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ItemsQueueService.name);
  private readonly connection: IORedis;

  private metadataQueue: Queue<MetadataJobData>;
  private detectTypeQueue: Queue<DetectTypeJobData>;
  private reminderQueue: Queue<ReminderJobData>;

  private metadataWorker: Worker<MetadataJobData>;
  private detectTypeWorker: Worker<DetectTypeJobData>;
  private reminderWorker: Worker<ReminderJobData>;

  constructor(
    private readonly configService: ConfigService,
    private readonly queueProcessingService: QueueProcessingService,
  ) {
    const redisUrl =
      configService.get<string>('redis.url') ?? 'redis://localhost:6379';
    this.connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  }

  async onModuleInit(): Promise<void> {
    const prefix =
      this.configService.get<string>('queue.prefix') ?? 'actionlayer';
    const metadataQueueName =
      this.configService.get<string>('queue.metadataQueueName') ??
      'items:metadata';
    const detectTypeQueueName =
      this.configService.get<string>('queue.detectTypeQueueName') ??
      'items:detect-type';
    const reminderQueueName =
      this.configService.get<string>('queue.reminderQueueName') ??
      'items:reminder';

    const connection = this.connection as unknown as ConnectionOptions;
    const defaultJobOptions: JobsOptions = {
      removeOnComplete: 100,
      removeOnFail: 1000,
      backoff: {
        type: 'exponential',
        delay: this.configService.get<number>('queue.backoffMs') ?? 3000,
      },
    };

    this.metadataQueue = new Queue(metadataQueueName, {
      connection,
      prefix,
      defaultJobOptions,
    });
    this.detectTypeQueue = new Queue(detectTypeQueueName, {
      connection,
      prefix,
      defaultJobOptions,
    });
    this.reminderQueue = new Queue(reminderQueueName, {
      connection,
      prefix,
      defaultJobOptions,
    });

    this.metadataWorker = new Worker<MetadataJobData>(
      metadataQueueName,
      async (job) => {
        await this.queueProcessingService.processMetadata(job.data.itemId);
        await this.enqueueDetectTypeJob(job.data.itemId);
      },
      {
        connection,
        prefix,
        concurrency:
          this.configService.get<number>('queue.metadataConcurrency') ?? 3,
      },
    );

    this.detectTypeWorker = new Worker<DetectTypeJobData>(
      detectTypeQueueName,
      async (job) => {
        await this.queueProcessingService.processDetectType(job.data.itemId);
      },
      {
        connection,
        prefix,
        concurrency:
          this.configService.get<number>('queue.detectTypeConcurrency') ?? 2,
      },
    );

    this.reminderWorker = new Worker<ReminderJobData>(
      reminderQueueName,
      async (job) => {
        await this.queueProcessingService.processReminder(job.data);
      },
      {
        connection,
        prefix,
        concurrency:
          this.configService.get<number>('queue.reminderConcurrency') ?? 2,
      },
    );

    this.registerFailureHandler(this.metadataWorker);
    this.registerFailureHandler(this.detectTypeWorker);

    this.logger.log('BullMQ queues and workers initialized');
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([
      this.metadataWorker?.close(),
      this.detectTypeWorker?.close(),
      this.reminderWorker?.close(),
      this.metadataQueue?.close(),
      this.detectTypeQueue?.close(),
      this.reminderQueue?.close(),
    ]);
    await this.connection.quit();
  }

  async enqueueMetadataJob(itemId: string): Promise<void> {
    await this.metadataQueue.add(
      'fetch-metadata',
      { itemId },
      {
        attempts: this.configService.get<number>('queue.metadataAttempts') ?? 3,
      },
    );
  }

  async enqueueDetectTypeJob(itemId: string): Promise<void> {
    await this.detectTypeQueue.add(
      'detect-type',
      { itemId },
      {
        attempts:
          this.configService.get<number>('queue.detectTypeAttempts') ?? 3,
      },
    );
  }

  async enqueueReminderJob(data: ReminderJobData): Promise<string> {
    const delayMs = Math.max(0, data.remindAt.getTime() - Date.now());
    const job = await this.reminderQueue.add('send-reminder', data, {
      delay: delayMs,
      attempts: this.configService.get<number>('queue.reminderAttempts') ?? 3,
    });
    return job.id ?? `${data.itemId}:${data.remindAt.toISOString()}`;
  }

  async cancelReminderJob(jobId: string): Promise<void> {
    const job = await this.reminderQueue.getJob(jobId);
    if (job) {
      await job.remove();
    }
  }

  private registerFailureHandler(worker: Worker<any>): void {
    worker.on('failed', async (job, error) => {
      if (!job?.data?.itemId) return;

      const attempts = job.attemptsMade ?? 0;
      const configuredAttempts = job.opts.attempts ?? 1;
      if (attempts >= configuredAttempts) {
        await this.queueProcessingService.markProcessingFailed(
          job.data.itemId,
          error?.message ?? 'Processing failed',
          attempts,
        );
      }
    });
  }
}
