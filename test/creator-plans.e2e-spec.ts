import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { Request } from 'express';
import * as request from 'supertest';

import { IS_PUBLIC_KEY } from '../src/common/auth/decorators/public-route.decorator';
import { JwtAccessGuard } from '../src/common/auth/guards/jwt-access.guard';
import { RolesGuard } from '../src/common/auth/guards/roles.guard';
import { CreatorPlansController } from '../src/modules/creator-plans/creator-plans.controller';
import { CreatorPlansService } from '../src/modules/creator-plans/creator-plans.service';

describe('Creator Plans E2E (routing + roles)', () => {
  let app: INestApplication;
  let jwtGuardSpy: jest.SpyInstance;

  const creatorPlansServiceMock = {
    discover: jest.fn().mockResolvedValue({
      items: [],
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    }),
    findByShareCode: jest.fn().mockResolvedValue({ id: 'cp1', title: 'Plan' }),
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    publish: jest.fn(),
    archive: jest.fn(),
    getAnalytics: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [CreatorPlansController],
      providers: [
        { provide: CreatorPlansService, useValue: creatorPlansServiceMock },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    jwtGuardSpy = jest
      .spyOn(JwtAccessGuard.prototype, 'canActivate')
      .mockImplementation((context: ExecutionContext) => {
        const req = context
          .switchToHttp()
          .getRequest<Request & { user?: { id: string; role: UserRole } }>();
        const isPublic =
          Reflect.getMetadata(IS_PUBLIC_KEY, context.getHandler()) ||
          Reflect.getMetadata(IS_PUBLIC_KEY, context.getClass());
        if (isPublic) {
          return true;
        }
        const auth = req.header('authorization');
        if (!auth) {
          throw new UnauthorizedException('Invalid or expired token');
        }
        req.user = {
          id: 'user-1',
          role:
            auth === 'Bearer creator-token'
              ? UserRole.CREATOR
              : UserRole.CONSUMER,
        };
        return true;
      });

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('/api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    jwtGuardSpy.mockRestore();
    await app.close();
  });

  it('GET /api/v1/creator-plans/discover is public', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/creator-plans/discover')
      .expect(200);

    expect(creatorPlansServiceMock.discover).toHaveBeenCalled();
  });

  it('GET /api/v1/creator-plans/by-share-code/:code is public', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/creator-plans/by-share-code/abc12345')
      .expect(200);

    expect(creatorPlansServiceMock.findByShareCode).toHaveBeenCalledWith(
      'abc12345',
    );
  });

  it('POST /api/v1/creator-plans returns 403 for CONSUMER role', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/creator-plans')
      .set('Authorization', 'Bearer consumer-token')
      .send({
        title: 'My Plan',
        estimatedDays: 7,
        dailyMinutes: 30,
      })
      .expect(403);
  });

  it('POST /api/v1/creator-plans allows CREATOR role', async () => {
    creatorPlansServiceMock.create.mockResolvedValue({
      id: 'cp1',
      title: 'My Plan',
    });

    await request(app.getHttpServer())
      .post('/api/v1/creator-plans')
      .set('Authorization', 'Bearer creator-token')
      .send({
        title: 'My Plan',
        estimatedDays: 7,
        dailyMinutes: 30,
      })
      .expect(201);

    expect(creatorPlansServiceMock.create).toHaveBeenCalled();
  });
});
