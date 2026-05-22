import { registerAs } from '@nestjs/config';

export default registerAs('shortlink', () => ({
  baseUrl: process.env.SHORTLINK_BASE_URL ?? 'https://go.actionlayer.app',
}));
