import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import * as request from 'supertest';

import { JwtAccessGuard } from '../src/common/auth/guards/jwt-access.guard';
import { AuthCookieService } from '../src/common/auth/services/auth-cookie.service';
import { CustomerController } from '../src/modules/customer/customer.controller';
import { CUSTOMER_AUTH_SERVICE } from '../src/modules/customer/interfaces/customer-auth.service.interface';
import { ItemsController } from '../src/modules/items/items.controller';
import { ItemsService } from '../src/modules/items/items.service';
import { ShortLinksController } from '../src/modules/shortlinks/shortlinks.controller';
import { ShortLinksService } from '../src/modules/shortlinks/shortlinks.service';

describe('Missing Endpoints E2E (Controller + Routing)', () => {
  let app: INestApplication;
  let jwtGuardSpy: jest.SpyInstance;

  const customerAuthServiceMock = {
    register: jest.fn(),
    login: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn().mockResolvedValue(undefined),
    getMe: jest.fn(),
    updateMe: jest.fn(),
    changePassword: jest.fn(),
    deleteMe: jest.fn(),
  };

  const authCookieServiceMock = {
    setRoleCookies: jest.fn(),
    clearRoleCookies: jest.fn(),
    clearLegacyRefreshCookie: jest.fn(),
    getCustomerRefreshFromRequest: jest.fn(),
  };

  const itemsServiceMock = {
    create: jest.fn(),
    createFromShortlink: jest.fn(),
    list: jest.fn(),
    categories: jest.fn(),
    checkUrl: jest.fn(),
    updateStatus: jest.fn(),
    toggleFavorite: jest.fn(),
    updateCategory: jest.fn(),
    updateReminder: jest.fn(),
    remove: jest.fn(),
    getOne: jest.fn(),
  };

  const shortLinksServiceMock = {
    create: jest.fn(),
    resolve: jest.fn(),
    resolveRedirect: jest.fn(),
    list: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const jwtServiceMock = {
    verify: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [CustomerController, ItemsController, ShortLinksController],
      providers: [
        {
          provide: CUSTOMER_AUTH_SERVICE,
          useValue: customerAuthServiceMock,
        },
        {
          provide: AuthCookieService,
          useValue: authCookieServiceMock,
        },
        {
          provide: ItemsService,
          useValue: itemsServiceMock,
        },
        {
          provide: ShortLinksService,
          useValue: shortLinksServiceMock,
        },
        {
          provide: JwtService,
          useValue: jwtServiceMock,
        },
      ],
    }).compile();

    jwtGuardSpy = jest
      .spyOn(JwtAccessGuard.prototype, 'canActivate')
      .mockImplementation((context: ExecutionContext) => {
        const req = context
          .switchToHttp()
          .getRequest<Request & { user?: { id: string } }>();
        const auth = req.header('authorization');
        if (!auth || auth !== 'Bearer test-access-token') {
          throw new UnauthorizedException('Invalid or expired token');
        }
        req.user = { id: 'u1' };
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
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    jwtGuardSpy.mockRestore();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/v1/customer/auth/logout', () => {
    it('returns 401 when auth header is missing', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/customer/auth/logout')
        .expect(401);
    });

    it('returns success payload and clears cookies', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/customer/auth/logout')
        .set('Authorization', 'Bearer test-access-token')
        .expect(200);

      expect(response.body).toEqual({ message: 'Logged out successfully' });
      expect(customerAuthServiceMock.logout).toHaveBeenCalledWith('u1');
      expect(authCookieServiceMock.clearRoleCookies).toHaveBeenCalled();
      expect(authCookieServiceMock.clearLegacyRefreshCookie).toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/items/check', () => {
    it('returns 401 when auth header is missing', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/items/check')
        .query({ url: 'https://example.com' })
        .expect(401);
    });

    it('routes to checkUrl (not getOne) for /check path', async () => {
      itemsServiceMock.checkUrl.mockResolvedValue({
        data: { exists: false, item: null },
      });

      await request(app.getHttpServer())
        .get('/api/v1/items/check')
        .set('Authorization', 'Bearer test-access-token')
        .query({ url: 'https://example.com' })
        .expect(200);

      expect(itemsServiceMock.checkUrl).toHaveBeenCalledWith(
        'u1',
        'https://example.com',
      );
      expect(itemsServiceMock.getOne).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /api/v1/shortlinks/:id', () => {
    it('returns 401 when auth header is missing', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/shortlinks/sl1')
        .send({ customTitle: 'Updated title' })
        .expect(401);
    });

    it('returns 400 for dto validation failure', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/shortlinks/sl1')
        .set('Authorization', 'Bearer test-access-token')
        .send({ customTitle: 123 })
        .expect(400);
    });

    it('updates metadata with valid payload', async () => {
      shortLinksServiceMock.update.mockResolvedValue({
        id: 'sl1',
        code: 'abc123',
        originalUrl: 'https://example.com',
        title: 'Example',
        description: null,
        thumbnail: null,
        contentType: 'BOOKMARK',
        customTitle: 'Updated',
        customDescription: null,
        tapCount: 0,
        createdAt: '2026-04-28T00:00:00.000Z',
        shortUrl: 'https://go.actionlayer.app/s/abc123',
      });

      await request(app.getHttpServer())
        .patch('/api/v1/shortlinks/sl1')
        .set('Authorization', 'Bearer test-access-token')
        .send({ customTitle: 'Updated' })
        .expect(200);

      expect(shortLinksServiceMock.update).toHaveBeenCalledWith('u1', 'sl1', {
        customTitle: 'Updated',
      });
    });
  });

  describe('Shortlinks route-order regression', () => {
    it('routes /:code/redirect to redirect handler, not resolve handler', async () => {
      shortLinksServiceMock.resolveRedirect.mockResolvedValue(
        'https://example.com',
      );

      await request(app.getHttpServer())
        .get('/api/v1/shortlinks/abc123/redirect')
        .expect(302);

      expect(shortLinksServiceMock.resolveRedirect).toHaveBeenCalledWith(
        'abc123',
      );
      expect(shortLinksServiceMock.resolve).not.toHaveBeenCalled();
    });
  });
});
