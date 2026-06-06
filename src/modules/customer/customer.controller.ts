import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';

import { ChangePasswordDto } from './dtos/change-password.dto';
import { CustomerAuthTokensResponseDto } from './dtos/customer-auth-tokens-response.dto';
import { LoginDto } from './dtos/login.dto';
import { LogoutResponseDto } from './dtos/logout-response.dto';
import { MeResponseDto } from './dtos/me-response.dto';
import { RegisterDto } from './dtos/register.dto';
import { UpdateMeResponseDto } from './dtos/update-me-response.dto';
import { UpdateMeDto } from './dtos/update-me.dto';
import { UpgradeToCreatorResponseDto } from './dtos/upgrade-to-creator-response.dto';
import {
  CUSTOMER_AUTH_SERVICE,
  ICustomerAuthService,
} from './interfaces/customer-auth.service.interface';
import { PublicRoute } from '../../common/auth/decorators/public-route.decorator';
import { JwtAccessGuard } from '../../common/auth/guards/jwt-access.guard';
import { AuthCookieService } from '../../common/auth/services/auth-cookie.service';
import { DocResponse } from '../../common/doc/decorators/doc-response.decorator';

type AuthenticatedRequest = Request & {
  user: {
    id: string;
  };
};

@ApiTags('Customer Auth')
@UseGuards(JwtAccessGuard)
@Controller({ path: 'customer', version: '1' })
export class CustomerController {
  constructor(
    @Inject(CUSTOMER_AUTH_SERVICE)
    private readonly customerService: ICustomerAuthService,
    private readonly authCookieService: AuthCookieService,
  ) {}

  @PublicRoute()
  @ApiOperation({
    summary: 'Register with email and password',
    description:
      'Sets HttpOnly `{AUTH_COOKIE_PREFIX}_customer_access` and `{AUTH_COOKIE_PREFIX}_customer_refresh` cookies.',
  })
  @HttpCode(HttpStatus.CREATED)
  @DocResponse(CustomerAuthTokensResponseDto, HttpStatus.CREATED)
  @Post('auth/register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.customerService.register(dto);
    this.authCookieService.setRoleCookies(
      res,
      AuthCookieService.CUSTOMER_ROLE_SLUG,
      result.accessToken,
      result.refreshToken,
    );
    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
  }

  @PublicRoute()
  @ApiOperation({
    summary: 'Log in with email and password',
    description:
      'Sets HttpOnly `{AUTH_COOKIE_PREFIX}_customer_access` and `{AUTH_COOKIE_PREFIX}_customer_refresh` cookies.',
  })
  @DocResponse(CustomerAuthTokensResponseDto, HttpStatus.OK)
  @Post('auth/login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.customerService.login(dto);
    this.authCookieService.setRoleCookies(
      res,
      AuthCookieService.CUSTOMER_ROLE_SLUG,
      result.accessToken,
      result.refreshToken,
    );
    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
  }

  @PublicRoute()
  @ApiCookieAuth('actionlayer_customer_refresh')
  @ApiOperation({
    summary: 'Refresh tokens using customer refresh cookie',
    description:
      'Re-sets HttpOnly access + refresh cookies. Response body includes both tokens.',
  })
  @DocResponse(CustomerAuthTokensResponseDto, HttpStatus.OK)
  @Post('auth/refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken =
      this.authCookieService.getCustomerRefreshFromRequest(req);
    if (!refreshToken) {
      throw new UnauthorizedException('Missing customer refresh cookie');
    }
    const result = await this.customerService.refresh(refreshToken);
    this.authCookieService.setRoleCookies(
      res,
      AuthCookieService.CUSTOMER_ROLE_SLUG,
      result.accessToken,
      result.refreshToken,
    );
    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
  }

  @ApiOperation({
    summary: 'Get current authenticated user profile',
  })
  @DocResponse(LogoutResponseDto, HttpStatus.OK)
  @HttpCode(HttpStatus.OK)
  @Post('auth/logout')
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LogoutResponseDto> {
    await this.customerService.logout(req.user.id);
    this.authCookieService.clearRoleCookies(
      res,
      AuthCookieService.CUSTOMER_ROLE_SLUG,
    );
    this.authCookieService.clearLegacyRefreshCookie(res);
    return { message: 'Logged out successfully' };
  }

  @ApiOperation({
    summary: 'Get current authenticated user profile',
  })
  @DocResponse(MeResponseDto, HttpStatus.OK)
  @Get('auth/me')
  async getMe(@Req() req: AuthenticatedRequest) {
    return this.customerService.getMe(req.user.id);
  }

  @ApiOperation({
    summary: 'Upgrade consumer account to creator role',
    description:
      'Self-serve V1 upgrade. Refresh tokens after upgrade so JWT includes role CREATOR.',
  })
  @DocResponse(UpgradeToCreatorResponseDto, HttpStatus.OK)
  @Post('auth/upgrade-to-creator')
  upgradeToCreator(@Req() req: AuthenticatedRequest) {
    return this.customerService.upgradeToCreator(req.user.id);
  }

  @ApiOperation({
    summary: 'Update current authenticated user profile',
  })
  @DocResponse(UpdateMeResponseDto, HttpStatus.OK)
  @Patch('auth/me')
  async updateMe(@Req() req: AuthenticatedRequest, @Body() dto: UpdateMeDto) {
    return this.customerService.updateMe(req.user.id, dto);
  }

  @ApiOperation({
    summary: 'Update current authenticated user password',
  })
  @Patch('auth/me/password')
  async updatePassword(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ChangePasswordDto,
  ) {
    await this.customerService.changePassword(req.user.id, dto);
    return { message: 'Password updated successfully' };
  }

  @ApiOperation({
    summary: 'Delete current authenticated user account',
  })
  @Delete('auth/me')
  async deleteMe(@Req() req: AuthenticatedRequest) {
    await this.customerService.deleteMe(req.user.id);
    return { message: 'Account deleted successfully' };
  }
}
