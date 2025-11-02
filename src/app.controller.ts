import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ApiResponse } from './common/dto/api-response.dto';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  async healthCheck() {
    return new ApiResponse(true, 'Service is healthy', {
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  }

  @Get('api')
  async getApiInfo() {
    return new ApiResponse(true, 'Voice Assistant API', {
      version: '1.0.0',
      modules: [
        { name: 'auth', path: '/auth', description: '用户认证和授权' },
        { name: 'devices', path: '/devices', description: '设备管理' },
        { name: 'agents', path: '/agents', description: '智能体管理' },
        { name: 'models', path: '/models', description: '大模型配置' },
        { name: 'payment', path: '/payment', description: '支付管理' },
        { name: 'billing', path: '/billing', description: '计费管理' },
      ],
      docs: '/api/docs',
    });
  }
}
