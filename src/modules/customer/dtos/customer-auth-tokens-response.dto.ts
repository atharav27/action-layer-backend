import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

/** Register / login / refresh: tokens in body plus HttpOnly cookies. */
export class CustomerAuthTokensResponseDto {
  @ApiProperty({
    description:
      'JWT access token. Also set as HttpOnly cookie `{AUTH_COOKIE_PREFIX}_customer_access`.',
  })
  @Expose()
  accessToken: string;

  @ApiProperty({
    description:
      'JWT refresh token. Also set as HttpOnly cookie `{AUTH_COOKIE_PREFIX}_customer_refresh`. Prefer cookies in browsers.',
  })
  @Expose()
  refreshToken: string;
}
