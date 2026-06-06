import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { ChangePasswordDto } from './dtos/change-password.dto';
import { LoginDto } from './dtos/login.dto';
import { RegisterDto } from './dtos/register.dto';
import { UpdateMeDto } from './dtos/update-me.dto';
import { AuthTokenPayload } from '../../common/auth/interfaces/auth-token.interface';
import { PrismaService } from '../../common/database/prisma.service';

@Injectable()
export class CustomerService {
  private static readonly PASSWORD_SALT_ROUNDS = 12;

  private isRecordMissingError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === 'P2025'
    );
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const password = await bcrypt.hash(
      dto.password,
      CustomerService.PASSWORD_SALT_ROUNDS,
    );
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password,
        name: dto.name,
      },
    });

    const payload: Omit<AuthTokenPayload, 'type'> = {
      sub: user.id,
      email: user.email,
      role: user.role,
      actor: 'CUSTOMER',
    };

    return {
      accessToken: this.createAccessToken(payload),
      refreshToken: this.createRefreshToken(payload),
    };
  }

  async login(dto: LoginDto): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const ok = await bcrypt.compare(dto.password, user.password);
    if (!ok) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: Omit<AuthTokenPayload, 'type'> = {
      sub: user.id,
      email: user.email,
      role: user.role,
      actor: 'CUSTOMER',
    };

    return {
      accessToken: this.createAccessToken(payload),
      refreshToken: this.createRefreshToken(payload),
    };
  }

  async logout(_userId: string): Promise<void> {
    // Stateless V1 logout: client/cookie cleanup is enough.
    return Promise.resolve();
  }

  async refresh(
    token: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    let payload: AuthTokenPayload;

    try {
      payload = this.jwtService.verify<AuthTokenPayload>(token, {
        secret: this.configService.get<string>('auth.jwt.secret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh' || payload.actor !== 'CUSTOMER') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const commonPayload: Omit<AuthTokenPayload, 'type'> = {
      sub: user.id,
      email: user.email,
      role: user.role,
      actor: payload.actor,
    };

    return {
      accessToken: this.createAccessToken(commonPayload),
      refreshToken: this.createRefreshToken(commonPayload),
    };
  }

  async getMe(userId: string): Promise<{
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
    createdAt: Date;
    updatedAt: Date;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid or expired token');
    }
    return user;
  }

  async updateMe(
    userId: string,
    dto: UpdateMeDto,
  ): Promise<{
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
    updatedAt: Date;
  }> {
    if (dto.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });
      if (existing && existing.id !== userId) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
    }

    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.email !== undefined ? { email: dto.email } : {}),
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      if (this.isRecordMissingError(error)) {
        throw new UnauthorizedException('Invalid or expired token');
      }
      throw error;
    }
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    const validCurrentPassword = await bcrypt.compare(
      dto.currentPassword,
      user.password,
    );
    if (!validCurrentPassword) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const password = await bcrypt.hash(
      dto.newPassword,
      CustomerService.PASSWORD_SALT_ROUNDS,
    );
    await this.prisma.user.update({
      where: { id: userId },
      data: { password },
    });
  }

  async upgradeToCreator(userId: string): Promise<{
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
    message: string;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (user.role === UserRole.CREATOR) {
      return {
        ...user,
        message: 'Already a creator',
      };
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { role: UserRole.CREATOR },
      select: { id: true, email: true, name: true, role: true },
    });

    return {
      ...updated,
      message: 'Upgraded to creator. Refresh your token to update JWT role.',
    };
  }

  async deleteMe(userId: string): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          UPDATE "short_link"
          SET "deletedAt" = NOW()
          WHERE "createdBy" = ${userId}
            AND "deletedAt" IS NULL
        `;

        await tx.user.delete({
          where: { id: userId },
        });
      });
    } catch (error) {
      if (this.isRecordMissingError(error)) {
        throw new UnauthorizedException('Invalid or expired token');
      }
      throw error;
    }
  }

  private createAccessToken(payload: Omit<AuthTokenPayload, 'type'>): string {
    return this.jwtService.sign({ ...payload, type: 'access' });
  }

  private createRefreshToken(payload: Omit<AuthTokenPayload, 'type'>): string {
    return this.jwtService.sign(
      { ...payload, type: 'refresh' },
      {
        expiresIn: this.configService.get<string>('auth.jwt.refreshExpiration'),
      },
    );
  }
}
