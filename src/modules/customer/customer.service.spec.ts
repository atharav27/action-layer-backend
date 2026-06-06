import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';

import { CustomerService } from './customer.service';
import { PrismaService } from '../../common/database/prisma.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn(),
}));

describe('CustomerService', () => {
  let service: CustomerService;

  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  };

  const jwtMock = {
    sign: jest.fn().mockReturnValue('signed-token'),
    verify: jest.fn(),
  };

  const configMock = {
    get: jest.fn((key: string) => {
      const values: Record<string, string> = {
        'auth.jwt.secret': 'secret',
        'auth.jwt.refreshExpiration': '7d',
      };
      return values[key];
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        CustomerService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: JwtService, useValue: jwtMock },
        { provide: ConfigService, useValue: configMock },
      ],
    }).compile();

    service = moduleRef.get(CustomerService);
  });

  it('register creates user and returns tokens', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue({
      id: 'u1',
      email: 'a@b.com',
      password: 'hash',
      name: null,
      role: 'CONSUMER',
    });

    const result = await service.register({
      email: 'a@b.com',
      password: 'password12',
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('password12', 12);
    expect(prismaMock.user.create).toHaveBeenCalled();
    expect(result.accessToken).toBe('signed-token');
    expect(result.refreshToken).toBe('signed-token');
    expect(jwtMock.sign).toHaveBeenCalled();
  });

  it('register throws when email exists', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'x' });

    await expect(
      service.register({ email: 'a@b.com', password: 'password12' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('login returns tokens for valid credentials', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@b.com',
      password: '$2b$10$hashed',
      role: 'CONSUMER',
    });
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    const result = await service.login({
      email: 'a@b.com',
      password: 'password12',
    });

    expect(result.accessToken).toBeDefined();
  });

  it('issues tokens from valid customer refresh token', async () => {
    jwtMock.verify.mockReturnValue({
      sub: 'user-id',
      email: 'a@b.com',
      role: 'CONSUMER',
      actor: 'CUSTOMER',
      type: 'refresh',
    });
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-id',
      email: 'a@b.com',
      role: 'CONSUMER',
    });

    const result = await service.refresh('refresh-token');

    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      select: { id: true, email: true, role: true },
    });
    expect(result.accessToken).toBeDefined();
    expect(result.refreshToken).toBeDefined();
  });

  it('logout resolves without persistence work in stateless v1', async () => {
    await expect(service.logout('u1')).resolves.toBeUndefined();
  });

  it('throws unauthorized when refresh actor is invalid', async () => {
    jwtMock.verify.mockReturnValue({
      sub: 'user-id',
      role: 'CONSUMER',
      actor: 'CUSTOMER',
      type: 'access',
    });

    await expect(service.refresh('refresh-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('getMe returns current user profile', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@b.com',
      name: 'Ada',
      role: 'CONSUMER',
      createdAt: new Date('2026-04-24T10:00:00.000Z'),
      updatedAt: new Date('2026-04-24T10:00:00.000Z'),
    });

    const result = await service.getMe('u1');

    expect(result.id).toBe('u1');
    expect(result.email).toBe('a@b.com');
  });

  it('updateMe updates name and email', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.update.mockResolvedValue({
      id: 'u1',
      email: 'new@b.com',
      name: 'Ada Lovelace',
      role: 'CONSUMER',
      updatedAt: new Date('2026-04-24T11:00:00.000Z'),
    });

    const result = await service.updateMe('u1', {
      email: 'new@b.com',
      name: 'Ada Lovelace',
    });

    expect(result.email).toBe('new@b.com');
    expect(prismaMock.user.update).toHaveBeenCalled();
  });

  it('updateMe throws conflict when email is already used by another user', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u2',
      email: 'new@b.com',
    });

    await expect(
      service.updateMe('u1', { email: 'new@b.com' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('changePassword verifies current password and hashes with 12 rounds', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u1',
      password: 'old-hash',
    });
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    await service.changePassword('u1', {
      currentPassword: 'oldpass123',
      newPassword: 'newpass123',
    });

    expect(bcrypt.compare).toHaveBeenCalledWith('oldpass123', 'old-hash');
    expect(bcrypt.hash).toHaveBeenCalledWith('newpass123', 12);
    expect(prismaMock.user.update).toHaveBeenCalled();
  });

  it('changePassword throws unauthorized for wrong current password', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u1',
      password: 'old-hash',
    });
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(
      service.changePassword('u1', {
        currentPassword: 'wrong123',
        newPassword: 'newpass123',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('deleteMe soft-deletes short links and removes account in one transaction', async () => {
    prismaMock.$transaction.mockImplementation(async (cb) =>
      cb({
        $executeRaw: prismaMock.$executeRaw,
        user: { delete: prismaMock.user.delete },
      }),
    );
    prismaMock.$executeRaw.mockResolvedValue(2);
    prismaMock.user.delete.mockResolvedValue({ id: 'u1' });

    await service.deleteMe('u1');

    expect(prismaMock.$executeRaw).toHaveBeenCalled();
    expect(prismaMock.user.delete).toHaveBeenCalledWith({
      where: { id: 'u1' },
    });
  });

  it('deleteMe throws unauthorized when user is missing', async () => {
    prismaMock.$transaction.mockRejectedValue({ code: 'P2025' });

    await expect(service.deleteMe('missing')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('upgradeToCreator upgrades consumer to creator', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@test.com',
      name: 'Alex',
      role: 'CONSUMER',
    });
    prismaMock.user.update.mockResolvedValue({
      id: 'u1',
      email: 'a@test.com',
      name: 'Alex',
      role: 'CREATOR',
    });

    const result = await service.upgradeToCreator('u1');

    expect(result.role).toBe('CREATOR');
    expect(result.message).toContain('Refresh');
  });

  it('upgradeToCreator is idempotent for existing creators', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@test.com',
      name: 'Alex',
      role: 'CREATOR',
    });

    const result = await service.upgradeToCreator('u1');

    expect(result.message).toBe('Already a creator');
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });
});
