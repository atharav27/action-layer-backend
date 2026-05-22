import { UserRole } from '@prisma/client';

export type AuthActor = 'CUSTOMER';

export type AuthTokenType = 'access' | 'refresh';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  actor: AuthActor;
  type: AuthTokenType;
  email?: string;
  phone?: string;
}

