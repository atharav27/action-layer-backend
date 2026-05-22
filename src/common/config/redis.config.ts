import { registerAs } from '@nestjs/config';

export default registerAs('redis', () => {
  const host = process.env.REDIS_HOST ?? 'localhost';
  const port = parseInt(process.env.REDIS_PORT ?? '6379', 10);
  const password = process.env.REDIS_PASSWORD ?? '';
  const tls = process.env.REDIS_ENABLE_TLS === 'true';

  const protocol = tls ? 'rediss' : 'redis';
  const fallbackUrl = password
    ? `${protocol}://:${password}@${host}:${port}`
    : `${protocol}://${host}:${port}`;

  return {
    host,
    port,
    password,
    tls,
    url: process.env.REDIS_URL ?? fallbackUrl,
  };
});
