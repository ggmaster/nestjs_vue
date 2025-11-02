import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { SupabaseConfig } from '../common/utils/supabase.config';
import { User } from '../common/interfaces/user.interface';

interface ModelConfig {
  id: string;
  type: 'asr' | 'llm' | 'tts';
  provider: string;
  modelName: string;
  apiKey: string;
  endpoint: string;
  parameters: Record<string, any>;
  isDefault: boolean;
  costPerUnit: number;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class ModelsService {
  private supabase;
  
  constructor(private supabaseConfig: SupabaseConfig) {
    this.supabase = this.supabaseConfig.getClient();
  }

  // 验证用户是否为管理员
  private validateAdminRole(user: User): void {
    if (user.role !== 'admin') {
      throw new ForbiddenException('Only admin can configure models');
    }
  }

  // 创建模型配置
  async createModelConfig(user: User, configData: {
    type: 'asr' | 'llm' | 'tts';
    provider: string;
    modelName: string;
    apiKey: string;
    endpoint: string;
    parameters?: Record<string, any>;
    isDefault?: boolean;
    costPerUnit: number;
  }): Promise<ModelConfig> {
    this.validateAdminRole(user);

    const { type, provider, modelName, apiKey, endpoint, parameters = {}, isDefault = false, costPerUnit } = configData;

    // 如果设置为默认，先将同类型的其他模型设为非默认
    if (isDefault) {
      await this.supabase
        .from('model_configs')
        .update({ isDefault: false })
        .eq('type', type);
    }

    const { data, error } = await this.supabase
      .from('model_configs')
      .insert({
        type,
        provider,
        modelName,
        apiKey,
        endpoint,
        parameters,
        isDefault,
        costPerUnit,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .single();

    if (error) {
      throw new BadRequestException('Failed to create model config');
    }

    return data as ModelConfig;
  }

  // 获取所有模型配置
  async getAllModelConfigs(user: User, type?: 'asr' | 'llm' | 'tts'): Promise<ModelConfig[]> {
    // 普通用户只能获取默认模型配置
    const query = this.supabase.from('model_configs').select('*');
    
    if (type) {
      query.eq('type', type);
    }

    if (user.role !== 'admin') {
      query.eq('isDefault', true);
    }

    const { data, error } = await query;

    if (error) {
      throw new BadRequestException('Failed to get model configs');
    }

    return data as ModelConfig[];
  }

  // 获取默认模型配置
  async getDefaultModelConfig(type: 'asr' | 'llm' | 'tts'): Promise<ModelConfig> {
    const { data, error } = await this.supabase
      .from('model_configs')
      .select('*')
      .eq('type', type)
      .eq('isDefault', true)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Default ${type} model not found`);
    }

    return data as ModelConfig;
  }

  // 更新模型配置
  async updateModelConfig(user: User, configId: string, updates: Partial<ModelConfig>): Promise<ModelConfig> {
    this.validateAdminRole(user);

    // 如果设置为默认，先将同类型的其他模型设为非默认
    if (updates.isDefault) {
      const { data: currentConfig } = await this.supabase
        .from('model_configs')
        .select('type')
        .eq('id', configId)
        .single();

      if (currentConfig) {
        await this.supabase
          .from('model_configs')
          .update({ isDefault: false })
          .eq('type', currentConfig.type)
          .neq('id', configId);
      }
    }

    const { data, error } = await this.supabase
      .from('model_configs')
      .update({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
      .eq('id', configId)
      .single();

    if (error || !data) {
      throw new NotFoundException('Model config not found');
    }

    return data as ModelConfig;
  }

  // 删除模型配置
  async deleteModelConfig(user: User, configId: string): Promise<void> {
    this.validateAdminRole(user);

    // 检查是否为默认模型
    const { data: config } = await this.supabase
      .from('model_configs')
      .select('*')
      .eq('id', configId)
      .single();

    if (!config) {
      throw new NotFoundException('Model config not found');
    }

    if (config.isDefault) {
      throw new BadRequestException('Cannot delete default model');
    }

    const { error } = await this.supabase
      .from('model_configs')
      .delete()
      .eq('id', configId);

    if (error) {
      throw new BadRequestException('Failed to delete model config');
    }
  }

  // 使用模型（内部方法）
  async useModel(userId: string, modelType: 'asr' | 'llm' | 'tts', usageData: {
    inputTokens?: number;
    outputTokens?: number;
    duration?: number;
  }): Promise<{
    modelConfig: ModelConfig;
    cost: number;
  }> {
    // 获取默认模型
    const modelConfig = await this.getDefaultModelConfig(modelType);
    
    // 计算成本（根据不同模型类型使用不同的计费单位）
    let cost = 0;
    switch (modelType) {
      case 'llm':
        // LLM按token计费
        const totalTokens = (usageData.inputTokens || 0) + (usageData.outputTokens || 0);
        cost = (totalTokens / 1000) * modelConfig.costPerUnit;
        break;
      case 'asr':
      case 'tts':
        // ASR和TTS按时长计费
        cost = (usageData.duration || 0) * modelConfig.costPerUnit;
        break;
    }

    // TODO: 调用计费服务扣除用户能量
    // await this.billingService.deductEnergy(userId, Math.ceil(cost));

    return { modelConfig, cost };
  }
}