# Authentication System Documentation

## Overview

The Action Layer backend implements a **JWT-based authentication system** with HttpOnly cookies for secure token storage. The system is built on NestJS with Passport.js and provides stateless authentication for customer users.

## Architecture

### Authentication Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                     Authentication Flow                          │
└─────────────────────────────────────────────────────────────────┘

1. Registration/Login
   ┌──────────┐         ┌──────────────┐         ┌─────────┐
   │  Client  │────────>│   Customer   │────────>│ Prisma  │
   │          │         │  Controller  │         │   DB    │
   │          │<────────│   Service    │<────────│         │
   └──────────┘         └──────────────┘         └─────────┘
        │                      │
        │   Set Cookies        │
        │<─────────────────────│
        │   - access_token     │
        │   - refresh_token    │
        │                      │

2. Protected Resource Access
   ┌──────────┐         ┌──────────────┐         ┌─────────────┐
   │  Client  │────────>│ JwtAccess    │────────>│   JWT       │
   │          │         │   Guard      │         │  Strategy   │
   │  Cookie/ │         │              │         │             │
   │  Bearer  │<────────│  Validates   │<────────│  Validates  │
   └──────────┘         └──────────────┘         └─────────────┘
        │                                                │
        │                                          Extract user
        │                                          from payload
        │                                                │
        V                                                V
   ┌──────────────────────────────────────────────────────┐
   │            Request continues to handler              │
   │            req.user = { id, email, role, actor }    │
   └──────────────────────────────────────────────────────┘

3. Token Refresh
   ┌──────────┐         ┌──────────────┐         ┌─────────┐
   │  Client  │────────>│   Refresh    │────────>│  Verify │
   │  Refresh │         │   Endpoint   │         │  Token  │
   │  Cookie  │<────────│              │<────────│         │
   └──────────┘         └──────────────┘         └─────────┘
        │                      │
        │   New Cookies        │
        │<─────────────────────│
        │   - access_token     │
        │   - refresh_token    │
```

## Core Components

### 1. Authentication Module (`src/common/auth/auth.module.ts`)

The central authentication module that configures:

- **PassportModule**: Registers JWT as the default strategy
- **JwtModule**: Configures JWT signing with:
  - Secret from environment configuration
  - Access token expiration (default: 3600s / 1 hour)
- **Providers**:
  - `JwtAccessStrategy`: Validates JWT tokens
  - `JwtAccessGuard`: Guards protected routes
  - `RolesGuard`: Enforces role-based access control
  - `AuthCookieService`: Manages HttpOnly cookies

### 2. JWT Access Strategy (`src/common/auth/strategies/jwt-access.strategy.ts`)

Implements Passport JWT strategy with dual token extraction:

```typescript
Token Extraction Order:
1. HttpOnly Cookie: `{prefix}_customer_access`
   - Default: `actionlayer_customer_access`
   - Secure, cannot be accessed by JavaScript

2. Authorization Header: Bearer token
   - Fallback for non-browser clients
   - Format: `Authorization: Bearer <token>`
```

**Token Validation Process**:
1. Extract JWT from cookie or header
2. Verify signature using `AUTH_JWT_SECRET`
3. Check expiration timestamp
4. Extract payload and return user object:
   ```typescript
   {
     id: string,
     email: string,
     phone?: string,
     role: UserRole,
     actor: 'CUSTOMER'
   }
   ```

### 3. JWT Access Guard (`src/common/auth/guards/jwt-access.guard.ts`)

Global guard that protects all routes by default:

- **Default Behavior**: All routes require authentication
- **Public Routes**: Use `@PublicRoute()` decorator to bypass authentication
- **Integration**: Applied globally via `APP_GUARD` provider in `app.module.ts`

```typescript
// Protected route (default)
@Get('profile')
async getProfile() { ... }

// Public route
@PublicRoute()
@Post('auth/login')
async login() { ... }
```

### 4. Roles Guard (`src/common/auth/guards/roles.guard.ts`)

Enforces role-based access control:

```typescript
@Roles(UserRole.ADMIN)
@Get('admin/users')
async listUsers() { ... }
```

- Checks if authenticated user's role matches required roles
- Returns `false` (403 Forbidden) if role doesn't match
- Allows access if no roles specified

### 5. Auth Cookie Service (`src/common/auth/services/auth-cookie.service.ts`)

Manages HttpOnly authentication cookies:

**Cookie Naming Convention**:
```
{prefix}_{roleSlug}_{tokenType}

Examples:
- actionlayer_customer_access
- actionlayer_customer_refresh
```

**Key Methods**:

- `setRoleCookies()`: Sets both access and refresh cookies
  - Access cookie: 1 hour max-age (default)
  - Refresh cookie: 7 days max-age (default)
  - HttpOnly: `true` (JavaScript cannot access)
  - Secure: Based on `AUTH_REFRESH_COOKIE_SECURE` env var
  - SameSite: `lax` (default) or configurable

- `clearRoleCookies()`: Removes authentication cookies on logout

- `getCustomerRefreshFromRequest()`: Extracts refresh token from cookie

**Security Features**:
- HttpOnly prevents XSS attacks
- Secure flag for HTTPS-only transmission (production)
- SameSite protection against CSRF attacks
- Path: `/` (accessible across entire domain)

## Authentication Endpoints

### Customer Authentication (`src/modules/customer/customer.controller.ts`)

Base path: `/api/v1/customer/auth`

#### 1. Register

**Endpoint**: `POST /api/v1/customer/auth/register`

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "John Doe"
}
```

**Process**:
1. Validate email uniqueness
2. Hash password with bcrypt (12 salt rounds)
3. Create user in database
4. Generate access and refresh tokens
5. Set HttpOnly cookies
6. Return tokens in response body

**Response** (201 Created):
```json
{
  "accessToken": "eyJhbGc...",
  "refreshToken": "eyJhbGc..."
}
```

**Cookies Set**:
- `actionlayer_customer_access` (1 hour)
- `actionlayer_customer_refresh` (7 days)

#### 2. Login

**Endpoint**: `POST /api/v1/customer/auth/login`

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Process**:
1. Find user by email
2. Verify password with bcrypt
3. Generate new access and refresh tokens
4. Set HttpOnly cookies
5. Return tokens in response body

**Response** (200 OK):
```json
{
  "accessToken": "eyJhbGc...",
  "refreshToken": "eyJhbGc..."
}
```

#### 3. Refresh Token

**Endpoint**: `POST /api/v1/customer/auth/refresh`

**Requirements**: `actionlayer_customer_refresh` cookie

**Process**:
1. Extract refresh token from cookie
2. Verify token signature and expiration
3. Validate token type is 'refresh' and actor is 'CUSTOMER'
4. Verify user still exists in database
5. Generate new access and refresh tokens
6. Update HttpOnly cookies
7. Return new tokens

**Response** (200 OK):
```json
{
  "accessToken": "eyJhbGc...",
  "refreshToken": "eyJhbGc..."
}
```

#### 4. Logout

**Endpoint**: `POST /api/v1/customer/auth/logout`

**Authentication**: Required (JwtAccessGuard)

**Process**:
1. Validate user authentication
2. Clear both access and refresh cookies
3. Clear legacy refresh cookie (if exists)
4. Return success message

**Response** (200 OK):
```json
{
  "message": "Logged out successfully"
}
```

**Note**: This is a stateless logout - the server doesn't invalidate tokens. Tokens remain valid until expiration, but cookies are cleared from the client.

#### 5. Get Current User

**Endpoint**: `GET /api/v1/customer/auth/me`

**Authentication**: Required

**Response** (200 OK):
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "role": "USER",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

#### 6. Update Profile

**Endpoint**: `PATCH /api/v1/customer/auth/me`

**Authentication**: Required

**Request Body**:
```json
{
  "name": "Jane Doe",
  "email": "newemail@example.com"
}
```

**Response** (200 OK):
```json
{
  "id": "uuid",
  "email": "newemail@example.com",
  "name": "Jane Doe",
  "role": "USER",
  "updatedAt": "2024-01-02T00:00:00.000Z"
}
```

#### 7. Change Password

**Endpoint**: `PATCH /api/v1/customer/auth/me/password`

**Authentication**: Required

**Request Body**:
```json
{
  "currentPassword": "oldPassword123",
  "newPassword": "newSecurePassword456"
}
```

**Process**:
1. Verify current password
2. Hash new password with bcrypt
3. Update password in database

**Response** (200 OK):
```json
{
  "message": "Password updated successfully"
}
```

#### 8. Delete Account

**Endpoint**: `DELETE /api/v1/customer/auth/me`

**Authentication**: Required

**Process**:
1. Soft-delete all user's short links (set `deletedAt`)
2. Hard-delete user account

**Response** (200 OK):
```json
{
  "message": "Account deleted successfully"
}
```

## Token Structure

### JWT Payload Interface

```typescript
interface AuthTokenPayload {
  sub: string;           // User ID (subject)
  role: UserRole;        // USER | ADMIN | etc.
  actor: 'CUSTOMER';     // Authentication context
  type: 'access' | 'refresh';
  email?: string;        // Optional email
  phone?: string;        // Optional phone
  iat: number;          // Issued at (Unix timestamp)
  exp: number;          // Expiration (Unix timestamp)
}
```

### Token Types

1. **Access Token**:
   - Type: `access`
   - Expiration: 1 hour (configurable via `AUTH_JWT_ACCESS_EXPIRATION`)
   - Used for: API request authentication
   - Storage: HttpOnly cookie + response body

2. **Refresh Token**:
   - Type: `refresh`
   - Expiration: 7 days (configurable via `AUTH_JWT_REFRESH_EXPIRATION`)
   - Used for: Obtaining new access tokens
   - Storage: HttpOnly cookie + response body

## Configuration

### Environment Variables

```bash
# JWT Configuration
AUTH_JWT_SECRET=your-secret-key-here
AUTH_JWT_ACCESS_EXPIRATION=3600s    # 1 hour
AUTH_JWT_REFRESH_EXPIRATION=7d      # 7 days

# Cookie Configuration
AUTH_COOKIE_PREFIX=actionlayer
AUTH_REFRESH_COOKIE_SECURE=true     # HTTPS only (production)
AUTH_REFRESH_COOKIE_SAME_SITE=lax   # lax | strict | none
```

### Duration Format

The system supports duration strings in `auth.config.ts`:
- `s` - seconds (e.g., `3600s`)
- `m` - minutes (e.g., `60m`)
- `h` - hours (e.g., `1h`)
- `d` - days (e.g., `7d`)

## Security Features

### 1. Password Security

- **Hashing**: bcrypt with 12 salt rounds
- **Validation**: Enforced via DTOs (class-validator)
- **Password Changes**: Require current password verification

### 2. Token Security

- **Signed JWTs**: Cryptographically signed with `AUTH_JWT_SECRET`
- **Expiration**: Both access and refresh tokens expire
- **Type Validation**: Tokens validated for correct type (access/refresh)
- **Actor Validation**: Tokens validated for correct actor context

### 3. Cookie Security

- **HttpOnly**: Prevents JavaScript access (XSS protection)
- **Secure**: HTTPS-only transmission in production
- **SameSite**: CSRF protection
- **Path**: Scoped to `/` (entire application)

### 4. CORS Configuration

```typescript
// main.ts
app.enableCors({
  origin: configuredOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  credentials: true  // Required for cookies
});
```

### 5. API Security Headers

Helmet middleware provides:
- Content Security Policy
- X-Frame-Options
- X-Content-Type-Options
- Strict-Transport-Security (HSTS)

## Authentication Decorators

### @PublicRoute()

Makes an endpoint publicly accessible without authentication:

```typescript
import { PublicRoute } from '@/common/auth/decorators/public-route.decorator';

@PublicRoute()
@Post('auth/login')
async login() { ... }
```

### @Roles()

Restricts access to specific user roles:

```typescript
import { Roles } from '@/common/auth/decorators/roles.decorator';

@Roles(UserRole.ADMIN)
@Get('admin/dashboard')
async adminDashboard() { ... }
```

## Request Authentication Flow

### Protected Route Example

```typescript
@Controller('items')
export class ItemsController {
  // JwtAccessGuard applied globally
  @Get(':id')
  async getItem(@Req() req: AuthenticatedRequest) {
    // req.user is populated by JwtAccessStrategy
    const userId = req.user.id;
    const userEmail = req.user.email;
    const userRole = req.user.role;

    // Business logic here
  }
}
```

### Authentication Sequence

1. **Request Received**: Client sends request with cookie or Authorization header
2. **Guard Activation**: `JwtAccessGuard` intercepts request
3. **Public Check**: Checks if route has `@PublicRoute()` decorator
4. **Token Extraction**: `JwtAccessStrategy` extracts token from:
   - Cookie: `actionlayer_customer_access`, or
   - Header: `Authorization: Bearer <token>`
5. **Token Validation**: Verifies signature and expiration
6. **Payload Extraction**: Extracts user data from token
7. **User Injection**: Attaches user object to `req.user`
8. **Role Check**: `RolesGuard` validates user role (if `@Roles()` used)
9. **Handler Execution**: Request continues to controller method

## Error Handling

### Common Authentication Errors

1. **401 Unauthorized**:
   - Invalid credentials (login/register)
   - Invalid or expired token
   - Missing refresh cookie
   - User not found

2. **403 Forbidden**:
   - Insufficient role permissions
   - `RolesGuard` rejection

3. **409 Conflict**:
   - Email already exists (registration/update)

### Error Response Format

```json
{
  "statusCode": 401,
  "message": "Invalid email or password",
  "error": "Unauthorized"
}
```

## Best Practices

### For Developers

1. **Always use HttpOnly cookies** for web clients (prevents XSS)
2. **Use Bearer tokens** only for non-browser clients (mobile apps, CLI tools)
3. **Apply `@PublicRoute()`** to public endpoints explicitly
4. **Use `@Roles()`** for role-based access control
5. **Validate user ownership** of resources in business logic
6. **Never log or expose** JWT secrets or tokens
7. **Rotate JWT secrets** regularly in production
8. **Use HTTPS** in production (set `AUTH_REFRESH_COOKIE_SECURE=true`)

### For Frontend Clients

1. **Include credentials** in fetch/axios requests:
   ```javascript
   fetch('/api/v1/items', {
     credentials: 'include'  // Send cookies
   })
   ```

2. **Handle 401 errors** by redirecting to login or refreshing token

3. **Implement token refresh** before access token expires:
   ```javascript
   // Refresh 5 minutes before expiration
   setInterval(() => {
     fetch('/api/v1/customer/auth/refresh', {
       method: 'POST',
       credentials: 'include'
     })
   }, 55 * 60 * 1000);
   ```

4. **Clear local state** on logout

5. **Don't store tokens** in localStorage (XSS vulnerability)

## Testing Authentication

### Using cURL

```bash
# Register
curl -X POST http://localhost:3000/api/v1/customer/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123","name":"Test User"}' \
  -c cookies.txt

# Login
curl -X POST http://localhost:3000/api/v1/customer/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}' \
  -c cookies.txt

# Access protected route with cookie
curl -X GET http://localhost:3000/api/v1/customer/auth/me \
  -b cookies.txt

# Access protected route with Bearer token
curl -X GET http://localhost:3000/api/v1/customer/auth/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"

# Refresh token
curl -X POST http://localhost:3000/api/v1/customer/auth/refresh \
  -b cookies.txt \
  -c cookies.txt

# Logout
curl -X POST http://localhost:3000/api/v1/customer/auth/logout \
  -b cookies.txt
```

### Using Swagger UI

Available in development at: `http://localhost:3000/api/docs`

1. Navigate to "Customer Auth" section
2. Use "Register" or "Login" endpoint
3. Copy the `accessToken` from response
4. Click "Authorize" button (top right)
5. Enter: `Bearer YOUR_ACCESS_TOKEN`
6. Test protected endpoints

## Troubleshooting

### Issue: "Unauthorized" on protected routes

**Possible Causes**:
- Token expired (access tokens expire after 1 hour)
- Invalid token signature
- Missing cookie or Authorization header
- Cookie not sent due to CORS misconfiguration

**Solutions**:
- Refresh token using `/auth/refresh` endpoint
- Check browser cookies (should have `actionlayer_customer_access`)
- Verify `credentials: 'include'` in frontend requests
- Check CORS configuration allows credentials

### Issue: Cookies not being set

**Possible Causes**:
- CORS not configured properly
- Frontend not sending `credentials: 'include'`
- Secure flag set but using HTTP

**Solutions**:
- Add `credentials: true` to CORS config
- Add `credentials: 'include'` to fetch/axios
- Use HTTPS or set `AUTH_REFRESH_COOKIE_SECURE=false` in development

### Issue: Token refresh fails

**Possible Causes**:
- Refresh token expired (7 days default)
- Refresh cookie missing
- Token type mismatch

**Solutions**:
- Login again to get new tokens
- Check browser has `actionlayer_customer_refresh` cookie
- Verify refresh token hasn't been tampered with

## Future Enhancements

Potential improvements to the authentication system:

1. **Token Revocation**: Implement Redis-based token blacklist for immediate logout
2. **Multi-Factor Authentication**: Add TOTP or SMS-based 2FA
3. **OAuth Integration**: Support Google, GitHub, Facebook login
4. **Session Management**: Track active sessions and allow revocation
5. **Rate Limiting**: Prevent brute-force attacks on login endpoint
6. **Password Reset**: Email-based password recovery flow
7. **Email Verification**: Require email verification after registration
8. **Device Tracking**: Track and manage logged-in devices
9. **Refresh Token Rotation**: Issue new refresh token on each refresh
10. **Audit Logging**: Log authentication events for security monitoring

## Additional Resources

- [NestJS Authentication Documentation](https://docs.nestjs.com/security/authentication)
- [Passport.js Documentation](http://www.passportjs.org/)
- [JWT Best Practices](https://datatracker.ietf.org/doc/html/rfc8725)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
