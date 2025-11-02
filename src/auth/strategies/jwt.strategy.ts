import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { User } from '../../common/interfaces/user.interface';
import { SupabaseConfig } from '../../common/utils/supabase.config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private supabaseConfig: SupabaseConfig
  ) {
    // 从Supabase配置中获取JWT公钥
    const supabaseUrl = configService.get('SUPABASE_URL');
    const jwtSecret = configService.get('SUPABASE_JWT_SECRET') || configService.get('JWT_SECRET');
    
    // 解析Supabase URL以获取项目引用
    const projectRef = supabaseUrl?.split('.')[0]?.split('//')[1] || '';
    
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: jwtSecret,
      // 对于Supabase，通常不需要验证audience
      ignoreExpiration: false,
      // 验证issuer (Supabase JWT通常包含项目引用)
      issuer: `https://${projectRef}.supabase.co/auth/v1`,
      // 允许使用算法
      algorithms: ['HS256'],
    });
  }

  async validate(payload: any): Promise<User> {
    if (!payload) {
      throw new UnauthorizedException('Invalid token');
    }
    
    // Supabase JWT payload的标准字段
    const user: User = {
      id: payload.sub, // 这是用户的UUID
      username: payload.user_metadata?.username || payload.username,
      email: payload.email,
      phone: payload.phone,
      // 从user_metadata中获取角色和其他自定义字段
      role: payload.user_metadata?.role || 'app_user',
      // 这些字段可能需要从数据库中获取
      energyBalance: 0,
      status: 'active',
      createdAt: payload.created_at || new Date().toISOString(),
      updatedAt: payload.updated_at || new Date().toISOString(),
    };
    
    // 可以在这里查询数据库获取完整的用户信息
    let userInfo: User | null = null;
    try {
      const response = await this.supabaseConfig.getClient()
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();
      userInfo = response.data as User | null;
    } catch (error) {
      console.error('Error fetching user:', error);
      userInfo = null;
    }
    
    // 如果在数据库中找到用户，使用数据库中的信息
    return userInfo || user;
  }
}