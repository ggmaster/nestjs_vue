import { Injectable, ConflictException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseConfig } from '../common/utils/supabase.config';
import { User } from '../common/interfaces/user.interface';

@Injectable()
export class AuthService {
  private supabase;
  private authClient;
  
  constructor(
    private configService: ConfigService,
    private supabaseConfig: SupabaseConfig,
  ) {
    this.supabase = this.supabaseConfig.getClient();
    this.authClient = this.supabaseConfig.getAuthClient();
  }

  // 使用Supabase发送验证码（通过email或phone）
  async sendVerificationCode(contact: string): Promise<{ message: string }> {
    // 检查是邮箱还是手机号
    const isEmail = contact.includes('@');
    
    if (isEmail) {
      const { error } = await this.authClient.resetPasswordForEmail(contact);
      if (error) {
        throw new BadRequestException(`Failed to send verification email: ${error.message}`);
      }
      return { message: 'Verification email sent successfully' };
    } else {
      // 对于手机号，需要先检查是否已注册
      const { data, error } = await this.supabase
        .from('user_profiles')
        .select('phone')
        .eq('phone', contact)
        .single();
      
      if (!data || error) {
        throw new BadRequestException('Phone number not registered');
      }
      
      // 注意：Supabase需要额外配置短信服务才能发送短信验证码
      throw new BadRequestException('Phone verification requires SMS provider configuration');
    }
  }

  // 使用Supabase原生注册
  async register(data: {
    username?: string;
    email?: string;
    password: string;
    role?: 'user' | 'app_user';
  }): Promise<{ user: User; accessToken: string }> {
    const { username, email, password, role = 'app_user' } = data;

    if (!email) {
      throw new BadRequestException('Email is required for registration');
    }

    // 使用Supabase原生注册
    const { data: authData, error } = await this.authClient.signUp({
      email,
      password,
      options: {
        data: {
          username,
          role,
        },
      },
    });

    if (error) {
      if (error.code === '23505') {
        throw new ConflictException('User already exists');
      }
      throw new BadRequestException(`Registration failed: ${error.message}`);
    }

    if (!authData.user) {
      throw new BadRequestException('Registration succeeded but user not created');
    }

    // 在user_profiles表中创建用户记录
    const { data: userData, error: dbError } = await this.supabase
      .from('user_profiles')
      .insert({
        id: authData.user.id,
        username,
        email,
        energy_balance: 0,
        status: 'active',
        role,
      })
      .single();

    if (dbError) {
      // 如果数据库插入失败，尝试删除认证用户
      await this.authClient.admin.deleteUser(authData.user.id);
      throw new BadRequestException('User created but failed to save in database');
    }

    // 获取访问令牌
    const { data: tokenData } = await this.authClient.getSession();
    const accessToken = tokenData.session?.access_token || '';

    return {
      user: userData as User,
      accessToken,
    };
  }

  // 使用Supabase原生密码登录
  async loginWithPassword(email: string, password: string): Promise<{ user: User; accessToken: string }> {
    // 使用Supabase原生登录
    const { data, error } = await this.authClient.signInWithPassword({
      email,
      password,
    });

    if (error) {
      if (error.code === 'InvalidCredentials') {
        throw new UnauthorizedException('Invalid email or password');
      }
      throw new BadRequestException(`Login failed: ${error.message}`);
    }

    if (!data.user) {
      throw new UnauthorizedException('Login succeeded but user not found');
    }

    // 获取用户在自定义users表中的详细信息
    const userInfo = await this.getUserInfo(data.user.id);
    if (!userInfo || userInfo.status !== 'active') {
      throw new UnauthorizedException('User account is not active');
    }

    return {
      user: userInfo,
      accessToken: data.session?.access_token || '',
    };
  }

  // 使用验证码登录（通过Supabase的magic link或OTP）
  async loginWithCode(email: string): Promise<{ message: string }> {
    const { error } = await this.authClient.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false, // 不自动创建用户
      },
    });

    if (error) {
      throw new BadRequestException(`Failed to send login code: ${error.message}`);
    }

    return { message: 'Verification code sent to your email' };
  }

  // 验证magic link或OTP令牌
  async verifyOtp(token: string, type: 'email' | 'phone'): Promise<{ user: User; accessToken: string }> {
    const { data, error } = await this.authClient.verifyOtp({
      token,
      type,
    });

    if (error) {
      throw new UnauthorizedException(`Invalid verification token: ${error.message}`);
    }

    if (!data.user || !data.session) {
      throw new UnauthorizedException('Verification succeeded but session not created');
    }

    const userInfo = await this.getUserInfo(data.user.id);
    if (!userInfo) {
      throw new UnauthorizedException('User not found in database');
    }

    return {
      user: userInfo,
      accessToken: data.session.access_token,
    };
  }

  // 使用Supabase重置密码
  async resetPassword(newPassword: string): Promise<void> {
    // 注意：在Supabase中，重置密码通常通过发送重置链接完成
    // 这里实现的是已验证用户直接修改密码
    const { error } = await this.authClient.updateUser({
      password: newPassword,
    });

    if (error) {
      throw new BadRequestException(`Failed to reset password: ${error.message}`);
    }
  }

  // 发送密码重置链接
  async sendPasswordResetLink(email: string): Promise<{ message: string }> {
    const { error } = await this.authClient.resetPasswordForEmail(email);
    
    if (error) {
      throw new BadRequestException(`Failed to send reset link: ${error.message}`);
    }
    
    return { message: 'Password reset link sent to your email' };
  }

  // 更新用户信息
  async updateUser(userId: string, data: Partial<User>): Promise<User> {
    // 转换字段名（从camelCase到snake_case）
    const updateData: any = {};
    
    // 复制除了energyBalance之外的所有字段
    Object.keys(data).forEach(key => {
      if (key !== 'energyBalance') {
        updateData[key] = (data as any)[key];
      }
    });
    
    // 处理energyBalance字段
    if (data.energyBalance !== undefined) {
      updateData.energy_balance = data.energyBalance;
    }

    const { error, data: updatedUser } = await this.supabase
      .from('user_profiles')
      .update(updateData)
      .eq('id', userId)
      .single();

    if (error) {
      throw new BadRequestException('Failed to update user');
    }

    // 转换回camelCase
    const result = { ...updatedUser } as any;
    if (result && result.energy_balance !== undefined) {
      result.energyBalance = result.energy_balance;
      delete result.energy_balance;
    }

    return result as User;
  }

  // 删除用户（注销）
  async deleteUser(userId: string): Promise<void> {
    const { error } = await this.supabase
      .from('user_profiles')
      .update({ status: 'disabled' })
      .eq('id', userId);

    if (error) {
      throw new BadRequestException('Failed to delete user');
    }
  }

  // 根据邮箱查找用户
  async findUserByEmail(email: string): Promise<User | null> {
    // 注意：email现在存储在Supabase Auth中，我们需要先通过email找到用户ID
    try {
      const { data: users, error: authError } = await this.supabase
        .from('auth.users')
        .select('id')
        .eq('email', email)
        .single();
      
      if (authError || !users) {
        return null;
      }
      
      // 然后通过ID查找用户资料
      const { data, error } = await this.supabase
        .from('user_profiles')
        .select('*')
        .eq('id', users.id)
        .single();

      if (error || !data) {
        return null;
      }

      return data as User;
    } catch (error) {
      console.error('Error finding user by email:', error);
      return null;
    }
  }

  // 退出登录
  async logout(): Promise<void> {
    const { error } = await this.authClient.signOut();
    if (error) {
      throw new BadRequestException(`Logout failed: ${error.message}`);
    }
  }

  // 获取当前认证用户
  async getCurrentUser(): Promise<any> {
    const { data } = await this.authClient.getSession();
    return data.session?.user || null;
  }

  // 获取用户信息
  async getUserInfo(userId: string): Promise<User | null> {
    try {
      const { data, error } = await this.supabase
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error || !data) {
        return null;
      }

      // 转换字段名（从snake_case到camelCase）
      const userData = { ...data };
      if (userData.energy_balance !== undefined) {
        userData.energyBalance = userData.energy_balance;
        delete userData.energy_balance;
      }

      return userData as User;
    } catch (error) {
      console.error('Error getting user info:', error);
      return null;
    }
  }

  // 刷新令牌
  async refreshToken(): Promise<{ accessToken: string }> {
    const { data, error } = await this.authClient.refreshSession();
    
    if (error) {
      throw new UnauthorizedException('Failed to refresh token');
    }
    
    return {
      accessToken: data.session?.access_token || '',
    };
  }
}