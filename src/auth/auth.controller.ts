import { Controller, Post, Body, UnauthorizedException, Res, UseGuards, Req, Get } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateUserDto, ForgotPasswordDto, ResetPasswordDto } from '../users/users.dto';
import type { Response, Request } from 'express';
import { JwtRefreshGuard } from './jwt-refresh.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { User } from '../users/user.entity';

class LoginDto {
  email: string;
  password: string;
}

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(@Body() createUserDto: CreateUserDto, @Res({ passthrough: true }) response: Response) {
    return this.authService.register(createUserDto, response);
  }

  @Post('login')
  async login(@Body() loginDto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const user = await this.authService.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.authService.login(user, response);
  }

  @Post('refresh')
  @UseGuards(JwtRefreshGuard)
  async refresh(@Req() request: Request & { user: User }, @Res({ passthrough: true }) response: Response) {
    const user = request.user;
    return this.authService.refreshTokens(user, response);
  }

  @Post('logout')
  @UseGuards(JwtRefreshGuard)
  async logout(@Req() request: Request & { user: User }, @Res({ passthrough: true }) response: Response) {
    const user = request.user;
    return this.authService.logout(user, response);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() request: Request & { user: User }) {
    return {
      id: request.user.id,
      name: request.user.name,
      email: request.user.email,
      role: request.user.role,
    };
  }

  @Post('forgot-password')
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    return this.authService.forgotPassword(forgotPasswordDto.email);
  }

  @Post('reset-password')
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    return this.authService.resetPassword(resetPasswordDto.token, resetPasswordDto.newPassword);
  }
}
