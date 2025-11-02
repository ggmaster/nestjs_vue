import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { SupabaseConfig } from '../common/utils/supabase.config';
import { User } from '../common/interfaces/user.interface';
import { EnergyLog, BillingPeriod, UsageStat, ModelCostConfig } from '../common/interfaces/billing.interface';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class BillingService {
  private supabase;
  
  constructor(private supabaseConfig: SupabaseConfig) {
    this.supabase = this.supabaseConfig.getClient();
  }

  // 成本配置（每单位使用量的能量消耗）
  private costConfig: ModelCostConfig = {
    voiceRecognition: 0.1, // 每秒钟语音识别消耗0.1能量
    llm: 0.5, // 每1000个token消耗0.5能量
    tts: 0.2, // 每秒钟语音合成消耗0.2能量
    agentUsage: 1.0, // 每分钟智能体使用消耗1.0能量
  };

  // 验证管理员权限
  private validateAdminRole(user: User): void {
    if (user.role !== 'admin') {
      throw new ForbiddenException('Only admin can access this resource');
    }
  }

  // 记录能量消耗
  async recordEnergyConsumption(
    userId: string,
    changeType: EnergyLog['changeType'],
    usageData: any,
    deviceId?: string,
    agentId?: string
  ): Promise<EnergyLog> {
    // 计算消耗量
    let amount = 0;
    let usageDetails = '';

    switch (changeType) {
      case 'voice_recognition':
        const duration = usageData.duration || 0;
        amount = -Math.round(duration * this.costConfig.voiceRecognition * 100) / 100;
        usageDetails = `语音识别: ${duration}秒, 模型: ${usageData.model || 'default'}`;
        break;
      case 'llm':
        const tokens = usageData.tokens || 0;
        amount = -Math.round((tokens / 1000) * this.costConfig.llm * 100) / 100;
        usageDetails = `大模型调用: ${tokens} tokens, 模型: ${usageData.model || 'default'}`;
        break;
      case 'tts':
        const ttsDuration = usageData.duration || 0;
        amount = -Math.round(ttsDuration * this.costConfig.tts * 100) / 100;
        usageDetails = `语音合成: ${ttsDuration}秒, 模型: ${usageData.model || 'default'}`;
        break;
      case 'agent_usage':
        const agentMinutes = usageData.minutes || 0;
        amount = -Math.round(agentMinutes * this.costConfig.agentUsage * 100) / 100;
        usageDetails = `智能体使用: ${agentMinutes}分钟, 智能体ID: ${agentId}`;
        break;
      default:
        throw new BadRequestException('Invalid change type');
    }

    // 检查用户余额是否足够
    const { data: user } = await this.supabase
      .from('users')
      .select('energy_balance')
      .eq('id', userId)
      .single();

    if (!user || user.energy_balance < Math.abs(amount)) {
      throw new BadRequestException('Insufficient energy balance');
    }

    // 开始事务
    const transaction = await this.supabase.rpc('begin_transaction');

    try {
      // 扣除用户能量
      await this.supabase
        .from('users')
        .update({
          energyBalance: this.supabase.raw(`energy_balance + ${amount}`),
        })
        .eq('id', userId);

      // 获取更新后的余额
      const { data: updatedUser } = await this.supabase
        .from('users')
        .select('energy_balance')
        .eq('id', userId)
        .single();

      // 记录能量日志
      const logData = {
        id: uuidv4(),
        userId,
        deviceId,
        agentId,
        changeType,
        amount,
        usageDetails,
        balance: updatedUser.energy_balance,
        timestamp: new Date().toISOString(),
      };

      const { data: log } = await this.supabase
        .from('energy_logs')
        .insert(logData)
        .single();

      // 提交事务
      await this.supabase.rpc('commit_transaction');

      return log as EnergyLog;
    } catch (error) {
      // 回滚事务
      await this.supabase.rpc('rollback_transaction');
      throw new BadRequestException('Failed to record energy consumption');
    }
  }

  // 获取用户能量日志
  async getUserEnergyLogs(
    userId: string,
    page = 1,
    limit = 20,
    type?: EnergyLog['changeType']
  ): Promise<{
    logs: EnergyLog[];
    total: number;
  }> {
    const offset = (page - 1) * limit;
    let query = this.supabase.from('energy_logs').select('*').eq('userId', userId);

    if (type) {
      query = query.eq('changeType', type);
    }

    // 获取总数
    const { count } = await query.clone().select('*', { count: 'exact' });

    // 获取分页数据
    const { data, error } = await query
      .order('timestamp', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new BadRequestException('Failed to get energy logs');
    }

    return {
      logs: data as EnergyLog[],
      total: count || 0,
    };
  }

  // 创建或获取当前计费周期
  async getOrCreateCurrentBillingPeriod(userId: string): Promise<BillingPeriod> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

    // 查找当前月是否已有账单周期
    const { data: existingPeriod } = await this.supabase
      .from('billing_periods')
      .select('*')
      .eq('userId', userId)
      .eq('status', 'open')
      .gte('startDate', startOfMonth)
      .lte('endDate', endOfMonth)
      .single();

    if (existingPeriod) {
      // 更新账单数据
      await this.updateBillingPeriodData(existingPeriod.id);
      
      const { data: updatedPeriod } = await this.supabase
        .from('billing_periods')
        .select('*')
        .eq('id', existingPeriod.id)
        .single();
      
      return updatedPeriod as BillingPeriod;
    }

    // 创建新的账单周期
    const { data: newPeriod } = await this.supabase
      .from('billing_periods')
      .insert({
        id: uuidv4(),
        userId,
        startDate: startOfMonth,
        endDate: endOfMonth,
        totalConsumed: 0,
        voiceRecognitionCost: 0,
        llmCost: 0,
        ttsCost: 0,
        agentUsageCost: 0,
        status: 'open',
        createdAt: new Date().toISOString(),
      })
      .single();

    return newPeriod as BillingPeriod;
  }

  // 更新账单周期数据
  private async updateBillingPeriodData(periodId: string): Promise<void> {
    // 获取账单周期信息
    const { data: period } = await this.supabase
      .from('billing_periods')
      .select('userId, startDate, endDate')
      .eq('id', periodId)
      .single();

    if (!period) return;

    // 统计各类消耗
    const { data: logs } = await this.supabase
      .from('energy_logs')
      .select('changeType, amount')
      .eq('userId', period.userId)
      .gte('timestamp', period.startDate)
      .lte('timestamp', period.endDate)
      .lte('amount', 0); // 只统计消耗的能量（负数）

    if (!logs || logs.length === 0) return;

    // 计算各类消耗
    const stats = {
      voiceRecognitionCost: 0,
      llmCost: 0,
      ttsCost: 0,
      agentUsageCost: 0,
      totalConsumed: 0,
    };

    logs.forEach(log => {
      const cost = Math.abs(log.amount);
      stats.totalConsumed += cost;
      
      switch (log.changeType) {
        case 'voice_recognition':
          stats.voiceRecognitionCost += cost;
          break;
        case 'llm':
          stats.llmCost += cost;
          break;
        case 'tts':
          stats.ttsCost += cost;
          break;
        case 'agent_usage':
          stats.agentUsageCost += cost;
          break;
      }
    });

    // 更新账单周期
    await this.supabase
      .from('billing_periods')
      .update(stats)
      .eq('id', periodId);
  }

  // 获取用户账单历史
  async getUserBillingHistory(userId: string, page = 1, limit = 10): Promise<{
    periods: BillingPeriod[];
    total: number;
  }> {
    const offset = (page - 1) * limit;

    // 获取总数
    const { count } = await this.supabase
      .from('billing_periods')
      .select('*', { count: 'exact' })
      .eq('userId', userId);

    // 获取分页数据
    const { data, error } = await this.supabase
      .from('billing_periods')
      .select('*')
      .eq('userId', userId)
      .order('startDate', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new BadRequestException('Failed to get billing history');
    }

    return {
      periods: data as BillingPeriod[],
      total: count || 0,
    };
  }

  // 获取使用统计报告
  async getUsageStatistics(
    user: User,
    startDate?: string,
    endDate?: string
  ): Promise<UsageStat> {
    // 如果是普通用户，只能查看自己的数据
    const userId = user.role === 'admin' ? '*' : user.id;
    
    let query = this.supabase.from('energy_logs').select('changeType, amount');
    
    if (userId !== '*') {
      query = query.eq('userId', userId);
    }
    
    if (startDate) {
      query = query.gte('timestamp', startDate);
    }
    
    if (endDate) {
      query = query.lte('timestamp', endDate);
    }
    
    query = query.lte('amount', 0); // 只统计消耗

    const { data, error } = await query;
    
    if (error) {
      throw new BadRequestException('Failed to get usage statistics');
    }

    const stats: UsageStat = {
      period: startDate && endDate ? `${startDate} to ${endDate}` : 'All Time',
      voiceRecognitionCount: 0,
      voiceRecognitionCost: 0,
      llmCount: 0,
      llmCost: 0,
      ttsCount: 0,
      ttsCost: 0,
      agentUsageCount: 0,
      agentUsageCost: 0,
      totalCost: 0,
    };

    data?.forEach(log => {
      const cost = Math.abs(log.amount);
      stats.totalCost += cost;
      
      switch (log.changeType) {
        case 'voice_recognition':
          stats.voiceRecognitionCount++;
          stats.voiceRecognitionCost += cost;
          break;
        case 'llm':
          stats.llmCount++;
          stats.llmCost += cost;
          break;
        case 'tts':
          stats.ttsCount++;
          stats.ttsCost += cost;
          break;
        case 'agent_usage':
          stats.agentUsageCount++;
          stats.agentUsageCost += cost;
          break;
      }
    });

    return stats;
  }

  // 关闭过期的计费周期
  async closeExpiredBillingPeriods(): Promise<void> {
    const now = new Date().toISOString();
    
    const { data: expiredPeriods } = await this.supabase
      .from('billing_periods')
      .select('id')
      .eq('status', 'open')
      .lt('endDate', now);

    if (!expiredPeriods || expiredPeriods.length === 0) return;

    for (const period of expiredPeriods) {
      // 更新账单数据
      await this.updateBillingPeriodData(period.id);
      
      // 关闭账单周期
      await this.supabase
        .from('billing_periods')
        .update({
          status: 'closed',
          closedAt: now,
        })
        .eq('id', period.id);
    }
  }

  // 获取模型使用成本配置
  getModelCostConfig() {
    return this.costConfig;
  }

  // 更新模型使用成本配置（管理员）
  async updateModelCostConfig(user: User, config: Partial<typeof this.costConfig>): Promise<void> {
    this.validateAdminRole(user);
    this.costConfig = { ...this.costConfig, ...config };
    
    // 这里可以保存到数据库，当前简化处理
    // await this.saveCostConfigToDB(this.costConfig);
  }
}