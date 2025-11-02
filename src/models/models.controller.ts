import { Controller, Post, Body, Get, UseGuards, Req, Put, Delete, Param, Query } from '@nestjs/common';
import { ModelsService } from './models.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiResponse } from '../common/dto/api-response.dto';
import type { Request } from 'express';
import { User } from '../common/interfaces/user.interface';

@Controller('models')
export class ModelsController {
  constructor(private modelsService: ModelsService) {}

  // 创建模型配置（仅管理员）
  @UseGuards(JwtAuthGuard)
  @Post()
  async createModelConfig(
    @Req() req: Request,
    @Body() body: {
      type: 'asr' | 'llm' | 'tts';
      provider: string;
      modelName: string;
      apiKey: string;
      endpoint: string;
      parameters?: Record<string, any>;
      isDefault?: boolean;
      costPerUnit: number;
    },
  ): Promise<ApiResponse<any>> {
    const user = req.user as User;
    const config = await this.modelsService.createModelConfig(user, body);
    return ApiResponse.success('Model config created successfully', config);
  }

  // 获取模型配置列表
  @UseGuards(JwtAuthGuard)
  @Get()
  async getModelConfigs(
    @Req() req: Request,
    @Query('type') type?: 'asr' | 'llm' | 'tts',
  ): Promise<ApiResponse<any[]>> {
    const user = req.user as User;
    const configs = await this.modelsService.getAllModelConfigs(user, type);
    return ApiResponse.success('Model configs retrieved successfully', configs);
  }

  // 获取默认模型配置
  @UseGuards(JwtAuthGuard)
  @Get('default/:type')
  async getDefaultModelConfig(
    @Param('type') type: 'asr' | 'llm' | 'tts',
  ): Promise<ApiResponse<any>> {
    const config = await this.modelsService.getDefaultModelConfig(type);
    return ApiResponse.success('Default model config retrieved successfully', config);
  }

  // 更新模型配置（仅管理员）
  @UseGuards(JwtAuthGuard)
  @Put(':configId')
  async updateModelConfig(
    @Req() req: Request,
    @Param('configId') configId: string,
    @Body() body: Partial<{
      provider?: string;
      modelName?: string;
      apiKey?: string;
      endpoint?: string;
      parameters?: Record<string, any>;
      isDefault?: boolean;
      costPerUnit?: number;
    }>,
  ): Promise<ApiResponse<any>> {
    const user = req.user as User;
    const config = await this.modelsService.updateModelConfig(user, configId, body);
    return ApiResponse.success('Model config updated successfully', config);
  }

  // 删除模型配置（仅管理员）
  @UseGuards(JwtAuthGuard)
  @Delete(':configId')
  async deleteModelConfig(
    @Req() req: Request,
    @Param('configId') configId: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const user = req.user as User;
    await this.modelsService.deleteModelConfig(user, configId);
    return ApiResponse.success('Model config deleted successfully');
  }

  // 使用模型（仅供内部服务调用，这里提供API接口用于测试）
  @UseGuards(JwtAuthGuard)
  @Post('use')
  async useModel(
    @Req() req: Request,
    @Body() body: {
      type: 'asr' | 'llm' | 'tts';
      inputTokens?: number;
      outputTokens?: number;
      duration?: number;
    },
  ): Promise<ApiResponse<{
    modelConfig: any;
    cost: number;
  }>> {
    const user = req.user as User;
    const result = await this.modelsService.useModel(user.id, body.type, body);
    return ApiResponse.success('Model used successfully', result);
  }
}