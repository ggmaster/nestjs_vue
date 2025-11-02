import { Controller, Post, Body, Get, UseGuards, Req, Put, Delete, Param } from '@nestjs/common';
import { DevicesService } from './devices.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiResponse } from '../common/dto/api-response.dto';
import type { Request } from 'express';
import { Device } from '../common/interfaces/device.interface';

@Controller('devices')
export class DevicesController {
  constructor(private devicesService: DevicesService) {}

  // 绑定设备
  @UseGuards(JwtAuthGuard)
  @Post('bind')
  async bindDevice(
    @Req() req: Request,
    @Body() body: {
      deviceId: string;
      name: string;
      type: string;
      model: string;
      firmwareVersion: string;
    },
  ): Promise<ApiResponse<Device>> {
    const user = req.user as any;
    const device = await this.devicesService.bindDevice(user.id, body);
    return ApiResponse.success('Device bound successfully', device);
  }

  // 解绑设备
  @UseGuards(JwtAuthGuard)
  @Delete(':deviceId/unbind')
  async unbindDevice(
    @Req() req: Request,
    @Param('deviceId') deviceId: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const user = req.user as any;
    await this.devicesService.unbindDevice(user.id, deviceId);
    return ApiResponse.success('Device unbound successfully');
  }

  // 获取用户的所有设备
  @UseGuards(JwtAuthGuard)
  @Get()
  async getUserDevices(@Req() req: Request): Promise<ApiResponse<Device[]>> {
    const user = req.user as any;
    const devices = await this.devicesService.getUserDevices(user.id);
    return ApiResponse.success('Devices retrieved successfully', devices);
  }

  // 获取单个设备详情
  @UseGuards(JwtAuthGuard)
  @Get(':deviceId')
  async getDeviceById(
    @Req() req: Request,
    @Param('deviceId') deviceId: string,
  ): Promise<ApiResponse<Device>> {
    const user = req.user as any;
    const device = await this.devicesService.getDeviceById(user.id, deviceId);
    return ApiResponse.success('Device retrieved successfully', device);
  }

  // 更新设备音量
  @UseGuards(JwtAuthGuard)
  @Put(':deviceId/volume')
  async updateDeviceVolume(
    @Req() req: Request,
    @Param('deviceId') deviceId: string,
    @Body('volume') volume: number,
  ): Promise<ApiResponse<Device>> {
    const user = req.user as any;
    const device = await this.devicesService.updateDeviceVolume(user.id, deviceId, volume);
    return ApiResponse.success('Volume updated successfully', device);
  }

  // 控制设备
  @UseGuards(JwtAuthGuard)
  @Post(':deviceId/control')
  async controlDevice(
    @Req() req: Request,
    @Param('deviceId') deviceId: string,
    @Body() command: any,
  ): Promise<ApiResponse<{ success: boolean; message: string }>> {
    const user = req.user as any;
    const result = await this.devicesService.controlDevice(user.id, deviceId, command);
    return ApiResponse.success('Command sent successfully', result);
  }

  // 设备状态监控（获取设备网络和电量状态）
  @UseGuards(JwtAuthGuard)
  @Get(':deviceId/status')
  async getDeviceStatus(
    @Req() req: Request,
    @Param('deviceId') deviceId: string,
  ): Promise<ApiResponse<{
    status: string;
    batteryLevel: number;
    networkStatus: string;
    lastActiveTime: string;
  }>> {
    const user = req.user as any;
    const device = await this.devicesService.getDeviceById(user.id, deviceId);
    
    const statusInfo = {
      status: device.status,
      batteryLevel: device.batteryLevel,
      networkStatus: device.networkStatus,
      lastActiveTime: device.lastActiveTime,
    };

    return ApiResponse.success('Device status retrieved successfully', statusInfo);
  }

  // 设备上报接口（设备使用，无需认证）
  @Post(':deviceId/report')
  async reportDeviceStatus(
    @Param('deviceId') deviceId: string,
    @Body() body: {
      status: 'online' | 'offline' | 'error';
      batteryLevel?: number;
      networkStatus?: 'connected' | 'disconnected';
      firmwareVersion?: string;
    },
  ): Promise<ApiResponse<{ message: string }>> {
    await this.devicesService.reportDeviceStatus(deviceId, body);
    return ApiResponse.success('Status reported successfully');
  }

  // 更新设备信息
  @UseGuards(JwtAuthGuard)
  @Put(':deviceId')
  async updateDeviceInfo(
    @Req() req: Request,
    @Param('deviceId') deviceId: string,
    @Body() body: Partial<{
      name?: string;
      type?: string;
      model?: string;
    }>,
  ): Promise<ApiResponse<Device>> {
    const user = req.user as any;
    const device = await this.devicesService.updateDeviceInfo(user.id, deviceId, body);
    return ApiResponse.success('Device info updated successfully', device);
  }
}