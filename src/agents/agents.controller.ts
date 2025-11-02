import { Controller, Post, Body, Get, UseGuards, Req, Put, Delete, Param } from '@nestjs/common';
import { AgentsService } from './agents.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiResponse } from '../common/dto/api-response.dto';
import type { Request } from 'express';
import { Agent } from '../common/interfaces/agent.interface';

@Controller('agents')
export class AgentsController {
  constructor(private agentsService: AgentsService) {}

  // 创建智能体
  @UseGuards(AuthGuard('jwt'))
  @Post()
  async createAgent(
    @Req() req: Request,
    @Body() body: {
      deviceId: string;
      name: string;
      role: string;
      persona: string;
      memoryEnabled: boolean;
    },
  ): Promise<ApiResponse<Agent>> {
    const user = req.user as any;
    const agent = await this.agentsService.createAgent(user.id, body.deviceId, body);
    return ApiResponse.success('Agent created successfully', agent);
  }

  // 获取设备的所有智能体
  @UseGuards(AuthGuard('jwt'))
  @Get('device/:deviceId')
  async getDeviceAgents(
    @Req() req: Request,
    @Param('deviceId') deviceId: string,
  ): Promise<ApiResponse<Agent[]>> {
    const user = req.user as any;
    const agents = await this.agentsService.getDeviceAgents(user.id, deviceId);
    return ApiResponse.success('Agents retrieved successfully', agents);
  }

  // 获取智能体详情
  @UseGuards(AuthGuard('jwt'))
  @Get(':agentId')
  async getAgentById(
    @Req() req: Request,
    @Param('agentId') agentId: string,
  ): Promise<ApiResponse<Agent>> {
    const user = req.user as any;
    const agent = await this.agentsService.getAgentById(user.id, agentId);
    return ApiResponse.success('Agent retrieved successfully', agent);
  }

  // 更新智能体信息
  @UseGuards(AuthGuard('jwt'))
  @Put(':agentId')
  async updateAgent(
    @Req() req: Request,
    @Param('agentId') agentId: string,
    @Body() body: Partial<{
      name?: string;
      role?: string;
      persona?: string;
      memoryEnabled?: boolean;
    }>,
  ): Promise<ApiResponse<Agent>> {
    const user = req.user as any;
    const agent = await this.agentsService.updateAgent(user.id, agentId, body);
    return ApiResponse.success('Agent updated successfully', agent);
  }

  // 删除智能体
  @UseGuards(AuthGuard('jwt'))
  @Delete(':agentId')
  async deleteAgent(
    @Req() req: Request,
    @Param('agentId') agentId: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const user = req.user as any;
    await this.agentsService.deleteAgent(user.id, agentId);
    return ApiResponse.success('Agent deleted successfully');
  }

  // 更新智能体记忆设置
  @UseGuards(AuthGuard('jwt'))
  @Put(':agentId/memory')
  async updateAgentMemory(
    @Req() req: Request,
    @Param('agentId') agentId: string,
    @Body('memoryEnabled') memoryEnabled: boolean,
  ): Promise<ApiResponse<Agent>> {
    const user = req.user as any;
    const agent = await this.agentsService.updateAgentMemory(user.id, agentId, memoryEnabled);
    return ApiResponse.success('Memory setting updated successfully', agent);
  }

  // 为智能体添加记忆
  @UseGuards(AuthGuard('jwt'))
  @Post(':agentId/memories')
  async addAgentMemory(
    @Req() req: Request,
    @Param('agentId') agentId: string,
    @Body('content') content: string,
  ): Promise<ApiResponse<{
    id: string;
    agentId: string;
    content: string;
    timestamp: string;
  }>> {
    const user = req.user as any;
    const memory = await this.agentsService.addAgentMemory(user.id, agentId, content);
    return ApiResponse.success('Memory added successfully', memory);
  }

  // 获取智能体记忆
  @UseGuards(AuthGuard('jwt'))
  @Get(':agentId/memories')
  async getAgentMemories(
    @Req() req: Request,
    @Param('agentId') agentId: string,
  ): Promise<ApiResponse<Array<{
    id: string;
    content: string;
    timestamp: string;
  }>>> {
    const user = req.user as any;
    const memories = await this.agentsService.getAgentMemories(user.id, agentId);
    return ApiResponse.success('Memories retrieved successfully', memories);
  }
}