import { Controller, Post, Body, Get, UseGuards, Req, Put, Delete, NotFoundException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiResponse } from '../common/dto/api-response.dto';
import type { Request } from 'express';
import { User } from '../common/interfaces/user.interface';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  // 发送验证码
  @Post('send-code')
  async sendVerificationCode(
    @Body('contact') contact: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const result = await this.authService.sendVerificationCode(contact);
    return ApiResponse.success(result.message);
  }

  // 使用Supabase注册
  @Post('register')
  async register(
    @Body() body: {
      username?: string;
      email: string;
      password: string;
    },
  ): Promise<ApiResponse<{ user: User; accessToken: string }>> {
    const { username, email, password } = body;
    
    const result = await this.authService.register({
      username,
      email,
      password,
      role: 'app_user',
    });

    return ApiResponse.success('User registered successfully', result);
  }

  // 发送登录验证码（Magic Link/OTP）
  @Post('login/code/send')
  async sendLoginCode(
    @Body('email') email: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const result = await this.authService.loginWithCode(email);
    return ApiResponse.success(result.message);
  }
  
  // 验证登录令牌
  @Post('login/code/verify')
  async verifyLoginToken(
    @Body('token') token: string,
    @Body('type') type: 'email' | 'phone' = 'email',
  ): Promise<ApiResponse<{ user: User; accessToken: string }>> {
    const result = await this.authService.verifyOtp(token, type);
    return ApiResponse.success('Login successful', result);
  }

  // 密码登录
  @Post('login/password')
  async loginWithPassword(
    @Body('email') email: string,
    @Body('password') password: string,
  ): Promise<ApiResponse<{ user: User; accessToken: string }>> {
    const result = await this.authService.loginWithPassword(email, password);
    return ApiResponse.success('Login successful', result);
  }

  // 发送密码重置链接
  @Post('reset-password/link')
  async sendPasswordResetLink(
    @Body('email') email: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const result = await this.authService.sendPasswordResetLink(email);
    return ApiResponse.success(result.message);
  }
  
  // 重置密码（已验证用户）
  @UseGuards(AuthGuard('jwt'))
  @Post('reset-password')
  async resetPassword(
    @Body('newPassword') newPassword: string,
  ): Promise<ApiResponse<{ message: string }>> {
    await this.authService.resetPassword(newPassword);
    return ApiResponse.success('Password reset successfully');
  }

  // 退出登录
  @UseGuards(AuthGuard('jwt'))
  @Post('logout')
  async logout(): Promise<ApiResponse<{ message: string }>> {
    await this.authService.logout();
    return ApiResponse.success('Logged out successfully');
  }
  
  // 刷新令牌
  @UseGuards(AuthGuard('jwt'))
  @Post('refresh')
  async refreshToken(): Promise<ApiResponse<{ accessToken: string }>> {
    const result = await this.authService.refreshToken();
    return ApiResponse.success('Token refreshed successfully', result);
  }
  
  // 获取当前用户信息
  @UseGuards(AuthGuard('jwt'))
  @Get('me')
  async getProfile(@Req() req: Request): Promise<ApiResponse<User>> {
    const user = req.user as User;
    const userInfo = await this.authService.getUserInfo(user.id);
    if (!userInfo) {
      throw new NotFoundException('User not found');
    }
    return ApiResponse.success('User info retrieved successfully', userInfo);
  }

  // 更新用户信息
  @UseGuards(AuthGuard('jwt'))
  @Put('me')
  async updateProfile(
    @Req() req: Request,
    @Body() body: Partial<{
      username?: string;
      email?: string;
      phone?: string;
    }>,
  ): Promise<ApiResponse<User>> {
    const user = req.user as User;
    const updatedUser = await this.authService.updateUser(user.id, body);
    return ApiResponse.success('User info updated successfully', updatedUser);
  }

  // 注销用户
  @UseGuards(AuthGuard('jwt'))
  @Delete('me')
  async deleteAccount(@Req() req: Request): Promise<ApiResponse<{ message: string }>> {
    const user = req.user as User;
    await this.authService.deleteUser(user.id);
    return ApiResponse.success('Account deleted successfully');
  }
}