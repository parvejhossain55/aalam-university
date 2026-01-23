import { Injectable, UnauthorizedException, BadRequestException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import * as nodemailer from 'nodemailer';
import { UsersService } from '../users/users.service';
import { User } from '../users/user.entity';
import { Response } from 'express';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async validateUser(email: string, password: string): Promise<User | null> {
    try {
      if (!email || !password) {
        throw new BadRequestException('Email and password are required');
      }

      const user = await this.usersService.findByEmail(email);
      if (!user) {
        return null;
      }

      if (!user.is_active) {
        throw new UnauthorizedException('Account is deactivated');
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return null;
      }

      return user;
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof UnauthorizedException) {
        throw error;
      }
      throw new InternalServerErrorException('Authentication failed');
    }
  }

  async login(user: User, response: Response) {
    try {
      if (!user || !user.id) {
        throw new BadRequestException('Invalid user data');
      }

      const payload = { email: user.email, sub: user.id, role: user.role };

      const accessToken = this.jwtService.sign(payload, {
        secret: this.configService.get('JWT_ACCESS_SECRET') || 'accessSecret',
        expiresIn: '15m',
      });

      const refreshToken = this.jwtService.sign(payload, {
        secret: this.configService.get('JWT_REFRESH_SECRET') || 'refreshSecret',
        expiresIn: '7d',
      });

      const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);
      await this.usersService.updateRefreshToken(user.id, hashedRefreshToken);

      response.cookie('access_token', accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 15 * 60 * 1000, // 15 minutes
      });

      response.cookie('refresh_token', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException('Login failed');
    }
  }

  async register(createUserDto: any, response: Response) {
    try {
      if (!createUserDto || !createUserDto.email || !createUserDto.password) {
        throw new BadRequestException('Email and password are required');
      }

      const user = await this.usersService.create(createUserDto);
      return this.login(user, response);
    } catch (error) {
      if (error.code === '23505') {
        throw new BadRequestException('User with this email already exists');
      }
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException('Registration failed');
    }
  }

  async refreshTokens(user: User, response: Response) {
    try {
      if (!user || !user.id) {
        throw new BadRequestException('Invalid user data');
      }

      const payload = { email: user.email, sub: user.id, role: user.role };

      const accessToken = this.jwtService.sign(payload, {
        secret: this.configService.get('JWT_ACCESS_SECRET') || 'accessSecret',
        expiresIn: '15m',
      });

      const refreshToken = this.jwtService.sign(payload, {
        secret: this.configService.get('JWT_REFRESH_SECRET') || 'refreshSecret',
        expiresIn: '7d',
      });

      const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);
      await this.usersService.updateRefreshToken(user.id, hashedRefreshToken);

      response.cookie('access_token', accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 15 * 60 * 1000,
      });

      response.cookie('refresh_token', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException('Token refresh failed');
    }
  }

  async logout(user: User, response: Response) {
    try {
      if (!user || !user.id) {
        throw new BadRequestException('Invalid user data');
      }

      await this.usersService.updateRefreshToken(user.id, null);
      response.clearCookie('access_token');
      response.clearCookie('refresh_token');
      return { message: 'Logged out successfully' };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException('Logout failed');
    }
  }

  async forgotPassword(email: string) {
    try {
      if (!email) {
        throw new BadRequestException('Email is required');
      }

      const user = await this.usersService.findByEmail(email);
      // Always return the same message for security (don't reveal if email exists)

      if (user) {
        const resetToken = crypto.randomBytes(32).toString('hex');
        const expiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

        await this.usersService.setResetToken(user.id, resetToken, expiry);

        try {
          // Send email (simplified - in production, use proper email service)
          const transporter = nodemailer.createTransport({
            host: this.configService.get('SMTP_HOST') || 'smtp.gmail.com',
            port: 587,
            secure: false,
            auth: {
              user: this.configService.get('SMTP_USER'),
              pass: this.configService.get('SMTP_PASS'),
            },
          });

          const resetUrl = `${this.configService.get('FRONTEND_URL') || 'http://localhost:3000'}/reset-password?token=${resetToken}`;

          await transporter.sendMail({
            from: this.configService.get('SMTP_USER'),
            to: email,
            subject: 'Password Reset',
            html: `Click <a href="${resetUrl}">here</a> to reset your password. This link expires in 15 minutes.`,
          });
        } catch (emailError) {
          // Log email error but don't fail the request
          console.error('Failed to send password reset email:', emailError);
        }
      }

      return { message: 'If an account with that email exists, a password reset link has been sent.' };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException('Password reset request failed');
    }
  }

  async resetPassword(token: string, newPassword: string) {
    try {
      if (!token || !newPassword) {
        throw new BadRequestException('Token and new password are required');
      }

      if (newPassword.length < 8) {
        throw new BadRequestException('Password must be at least 8 characters long');
      }

      const user = await this.usersService.findByResetToken(token);
      if (!user || !user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
        throw new BadRequestException('Invalid or expired reset token');
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await this.usersService.update(user.id, { password: hashedPassword });
      await this.usersService.clearResetToken(user.id);

      return { message: 'Password reset successfully' };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException('Password reset failed');
    }
  }
}
