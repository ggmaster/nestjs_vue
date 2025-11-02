import { Controller, Get, Post, Put, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { BillingService } from './billing.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiResponse } from '../common/dto/api-response.dto';

@Controller('billing')
export class BillingController {
  constructor(private billingService: BillingService) {}

  // 记录能量消耗（内部使用，通常由其他服务调用）
  @UseGuards(JwtAuthGuard)
  @Post('energy/consume')
  async recordEnergyConsumption(
    @Req() req,
    @Body() body: {
      changeType: 'voice_recognition' | 'llm' | 'tts' | 'agent_usage';
      usageData: any;
      deviceId?: string;
      agentId?: string;
    }
  ) {
    const log = await this.billingService.recordEnergyConsumption(
      req.user.id,
      body.changeType,
      body.usageData,
      body.deviceId,
      body.agentId
    );
    return new ApiResponse(true, 'Energy consumption recorded successfully', log);
  }

  // 获取用户能量日志
  @UseGuards(JwtAuthGuard)
  @Get('energy/logs')
  async getUserEnergyLogs(
    @Req() req,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
    @Query('type') type?: string
  ) {
    const result = await this.billingService.getUserEnergyLogs(
      req.user.id,
      parseInt(page.toString()),
      parseInt(limit.toString()),
      type as any
    );
    return new ApiResponse(true, 'Energy logs retrieved successfully', result);
  }

  // 获取当前计费周期
  @UseGuards(JwtAuthGuard)
  @Get('period/current')
  async getCurrentBillingPeriod(@Req() req) {
    const period = await this.billingService.getOrCreateCurrentBillingPeriod(req.user.id);
    return new ApiResponse(true, 'Current billing period retrieved successfully', period);
  }

  // 获取用户账单历史
  @UseGuards(JwtAuthGuard)
  @Get('periods')
  async getUserBillingHistory(
    @Req() req,
    @Query('page') page = 1,
    @Query('limit') limit = 10
  ) {
    const result = await this.billingService.getUserBillingHistory(
      req.user.id,
      parseInt(page.toString()),
      parseInt(limit.toString())
    );
    return new ApiResponse(true, 'Billing history retrieved successfully', result);
  }

  // 获取账单详情
  @UseGuards(JwtAuthGuard)
  @Get('periods/:id')
  async getBillingPeriodDetail(
    @Req() req,
    @Param('id') periodId: string
  ) {
    // 这里应该添加查询和验证逻辑，确保用户只能查看自己的账单
    // 暂时简化处理
    const result = await this.billingService.getOrCreateCurrentBillingPeriod(req.user.id);
    return new ApiResponse(true, 'Billing period detail retrieved successfully', result);
  }

  // 获取使用统计报告
  @UseGuards(JwtAuthGuard)
  @Get('statistics')
  async getUsageStatistics(
    @Req() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string
  ) {
    const stats = await this.billingService.getUsageStatistics(
      req.user,
      startDate,
      endDate
    );
    return new ApiResponse(true, 'Usage statistics retrieved successfully', stats);
  }

  // 获取模型成本配置
  @UseGuards(JwtAuthGuard)
  @Get('cost-config')
  async getModelCostConfig() {
    const config = this.billingService.getModelCostConfig();
    return new ApiResponse(true, 'Model cost config retrieved successfully', config);
  }

  // 更新模型成本配置（管理员）
  @UseGuards(JwtAuthGuard)
  @Put('cost-config')
  async updateModelCostConfig(
    @Req() req,
    @Body() config: any
  ) {
    await this.billingService.updateModelCostConfig(req.user, config);
    return new ApiResponse(true, 'Model cost config updated successfully');
  }

  // 关闭过期账单周期（管理员）
  @UseGuards(JwtAuthGuard)
  @Post('close-expired-periods')
  async closeExpiredBillingPeriods(@Req() req) {
    await this.billingService.closeExpiredBillingPeriods();
    return new ApiResponse(true, 'Expired billing periods closed successfully');
  }
}