import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as compression from 'compression';
// cookie-parser is CJS `module.exports = fn`; default import → `.default()` and breaks in `node dist/main.js`.
import cookieParser = require('cookie-parser');
import helmet from 'helmet';
import { Logger as PinoLogger } from 'nestjs-pino';

import { AppModule } from './app/app.module';
import { AppEnvironment } from './app/enums/app.enum';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(PinoLogger));

  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  const env = configService.get<string>('app.env');
  const port = configService.get<number>('app.http.port') ?? 3000;
  const httpHost = configService.get<string>('app.http.host') ?? 'localhost';
  /** Hostname for URLs in logs (browsers on your machine use localhost when the app binds 0.0.0.0 in Docker). */
  const urlHost =
    httpHost === '0.0.0.0' || httpHost === '::' ? 'localhost' : httpHost;
  const origin = `http://${urlHost}:${port}`;

  app.use(compression());
  app.use(cookieParser());

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    }),
  );

  app.setGlobalPrefix('/api');

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const corsOrigins = configService.get<string[]>('app.cors.origins');
  const useWildcard = corsOrigins?.includes('*');

  app.enableCors({
    origin: useWildcard
      ? (_origin, callback) => callback(null, true)
      : corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    credentials: true,
  });

  if (env !== AppEnvironment.PRODUCTION) {
    const config = new DocumentBuilder()
      .setTitle('Action Layer API')
      .setDescription(
        'REST API for Action Layer. Access JWT is accepted via Authorization Bearer or HttpOnly cookie `{AUTH_COOKIE_PREFIX}_customer_access` (default prefix: actionlayer). Refresh uses `{AUTH_COOKIE_PREFIX}_customer_refresh`.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .addCookieAuth('actionlayer_customer_refresh', {
        type: 'apiKey',
        in: 'cookie',
        name: 'actionlayer_customer_refresh',
      })
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  app.enableShutdownHooks();

  await app.listen(port);

  logger.log(`Application listening on ${httpHost}:${port} [${env}]`);
  logger.log(`API base (v1)     ${origin}/api/v1`);
  logger.log(`Database URL      ${configService.get<string>('database.url')}`);
  if (env !== AppEnvironment.PRODUCTION) {
    logger.log(`Swagger UI        ${origin}/api/docs`);
  }
}

bootstrap();
