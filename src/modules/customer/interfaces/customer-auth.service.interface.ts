import { UserRole } from '@prisma/client';

import { ChangePasswordDto } from '../dtos/change-password.dto';
import { LoginDto } from '../dtos/login.dto';
import { RegisterDto } from '../dtos/register.dto';
import { UpdateMeDto } from '../dtos/update-me.dto';

export const CUSTOMER_AUTH_SERVICE = Symbol('CUSTOMER_AUTH_SERVICE');

export interface ICustomerAuthService {
  register(dto: RegisterDto): Promise<{
    accessToken: string;
    refreshToken: string;
  }>;
  login(dto: LoginDto): Promise<{
    accessToken: string;
    refreshToken: string;
  }>;
  logout(userId: string): Promise<void>;
  refresh(
    token: string,
  ): Promise<{ accessToken: string; refreshToken: string }>;
  getMe(userId: string): Promise<{
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
    createdAt: Date;
    updatedAt: Date;
  }>;
  updateMe(
    userId: string,
    dto: UpdateMeDto,
  ): Promise<{
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
    updatedAt: Date;
  }>;
  changePassword(userId: string, dto: ChangePasswordDto): Promise<void>;
  deleteMe(userId: string): Promise<void>;
  upgradeToCreator(userId: string): Promise<{
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
    message: string;
  }>;
}
