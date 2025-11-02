import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseConfig } from '../common/utils/supabase.config';
import { Agent } from '../common/interfaces/agent.interface';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AgentsService {
  private supabase;
  
  constructor(private supabaseConfig: SupabaseConfig) {
    this.supabase = this.supabaseConfig.getClient();
  }

  // 创建智能体
  async createAgent(userId: string, deviceId: string, agentData: {
    name: string;
    role: string;
    persona: string;
    memoryEnabled: boolean;
  }): Promise<Agent> {
    // 验证设备是否属于用户
    const { data: device } = await this.supabase
      .from('devices')
      .select('*')
      .eq('deviceId', deviceId)
      .eq('userId', userId)
      .single();

    if (!device) {
      throw new BadRequestException('Device not found or does not belong to user');
    }

    // 创建智能体
    const { data, error } = await this.supabase
      .from('agents')
      .insert({
        id: uuidv4(),
        ...agentData,
        deviceId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .single();

    if (error) {
      throw new BadRequestException('Failed to create agent');
    }

    return data as Agent;
  }

  // 获取设备的所有智能体
  async getDeviceAgents(userId: string, deviceId: string): Promise<Agent[]> {
    // 验证设备归属
    await this.validateDeviceOwnership(userId, deviceId);

    const { data, error } = await this.supabase
      .from('agents')
      .select('*')
      .eq('deviceId', deviceId);

    if (error) {
      throw new BadRequestException('Failed to get agents');
    }

    return data as Agent[];
  }

  // 获取单个智能体详情
  async getAgentById(userId: string, agentId: string): Promise<Agent> {
    const { data, error } = await this.supabase
      .from('agents')
      .select('*, devices(*)')
      .eq('id', agentId)
      .single();

    if (error || !data || !data.devices) {
      throw new NotFoundException('Agent not found');
    }

    // 验证智能体所属设备的用户权限
    if (data.devices.userId !== userId) {
      throw new BadRequestException('Access denied');
    }

    return data as Agent;
  }

  // 更新智能体信息
  async updateAgent(userId: string, agentId: string, updates: Partial<Agent>): Promise<Agent> {
    // 验证智能体归属
    const agent = await this.getAgentById(userId, agentId);

    const { data, error } = await this.supabase
      .from('agents')
      .update({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
      .eq('id', agentId)
      .single();

    if (error || !data) {
      throw new BadRequestException('Failed to update agent');
    }

    return data as Agent;
  }

  // 删除智能体
  async deleteAgent(userId: string, agentId: string): Promise<void> {
    // 验证智能体归属
    await this.getAgentById(userId, agentId);

    const { error } = await this.supabase
      .from('agents')
      .delete()
      .eq('id', agentId);

    if (error) {
      throw new BadRequestException('Failed to delete agent');
    }
  }

  // 更新智能体记忆设置
  async updateAgentMemory(userId: string, agentId: string, memoryEnabled: boolean): Promise<Agent> {
    return this.updateAgent(userId, agentId, { memoryEnabled });
  }

  // 为智能体添加记忆
  async addAgentMemory(userId: string, agentId: string, content: string): Promise<{
    id: string;
    agentId: string;
    content: string;
    timestamp: string;
  }> {
    // 验证智能体归属
    const agent = await this.getAgentById(userId, agentId);

    if (!agent.memoryEnabled) {
      throw new BadRequestException('Memory is disabled for this agent');
    }

    const memory = {
      id: uuidv4(),
      agentId,
      content,
      timestamp: new Date().toISOString(),
    };

    const { error } = await this.supabase
      .from('agent_memories')
      .insert(memory);

    if (error) {
      throw new BadRequestException('Failed to add memory');
    }

    return memory;
  }

  // 获取智能体记忆
  async getAgentMemories(userId: string, agentId: string): Promise<Array<{
    id: string;
    content: string;
    timestamp: string;
  }>> {
    // 验证智能体归属
    await this.getAgentById(userId, agentId);

    const { data, error } = await this.supabase
      .from('agent_memories')
      .select('id, content, timestamp')
      .eq('agentId', agentId)
      .order('timestamp', { ascending: false })
      .limit(100);

    if (error) {
      throw new BadRequestException('Failed to get memories');
    }

    return data;
  }

  // 私有方法：验证设备归属
  private async validateDeviceOwnership(userId: string, deviceId: string): Promise<void> {
    const { data: device } = await this.supabase
      .from('devices')
      .select('*')
      .eq('deviceId', deviceId)
      .eq('userId', userId)
      .single();

    if (!device) {
      throw new BadRequestException('Device not found or does not belong to user');
    }
  }
}