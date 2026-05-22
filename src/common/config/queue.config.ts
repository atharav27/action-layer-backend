import { registerAs } from '@nestjs/config';

export default registerAs('queue', () => ({
  prefix: process.env.QUEUE_PREFIX ?? 'actionlayer',
  metadataQueueName: process.env.QUEUE_METADATA_NAME ?? 'items:metadata',
  detectTypeQueueName:
    process.env.QUEUE_DETECT_TYPE_NAME ?? 'items:detect-type',
  reminderQueueName: process.env.QUEUE_REMINDER_NAME ?? 'items:reminder',
  metadataAttempts: parseInt(process.env.QUEUE_METADATA_ATTEMPTS ?? '3', 10),
  detectTypeAttempts: parseInt(process.env.QUEUE_DETECT_ATTEMPTS ?? '3', 10),
  reminderAttempts: parseInt(process.env.QUEUE_REMINDER_ATTEMPTS ?? '3', 10),
  backoffMs: parseInt(process.env.QUEUE_BACKOFF_MS ?? '3000', 10),
  metadataConcurrency: parseInt(
    process.env.QUEUE_METADATA_CONCURRENCY ?? '3',
    10,
  ),
  detectTypeConcurrency: parseInt(
    process.env.QUEUE_DETECT_CONCURRENCY ?? '2',
    10,
  ),
  reminderConcurrency: parseInt(
    process.env.QUEUE_REMINDER_CONCURRENCY ?? '2',
    10,
  ),
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  puppeteerEnabled: process.env.PUPPETEER_ENABLED !== 'false',
}));

