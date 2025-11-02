import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseConfig } from '../common/utils/supabase.config';
import { Device } from '../common/interfaces/device.interface';

@Injectable()
export class DevicesService {
  private supabase;
  
  constructor(private supabaseConfig: SupabaseConfig) {
    this.supabase = this.supabaseConfig.getClient();
  }

  // 绑定设备到用户
  async bindDevice(userId: string, deviceData: {
    deviceId: string;
    name: string;
    type: string;
    model: string;
    firmwareVersion: string;
  }): Promise<Device> {
    // 检查设备是否已被绑定
    const { data: existingDevice } = await this.supabase
      .from('devices')
      .select('*')
      .eq('deviceId', deviceData.deviceId)
      .single();

    if (existingDevice) {
      throw new BadRequestException('Device already bound to another user');
    }

    // 创建新设备绑定
    const { data, error } = await this.supabase
      .from('devices')
      .insert({
        ...deviceData,
        userId,
        status: 'offline',
        lastActiveTime: new Date().toISOString(),
        batteryLevel: 0,
        volume: 50,
        networkStatus: 'disconnected',
      })
      .single();

    if (error) {
      throw new BadRequestException('Failed to bind device');
    }

    return data as Device;
  }

  // 解绑设备
  async unbindDevice(userId: string, deviceId: string): Promise<void> {
    const { error } = await this.supabase
      .from('devices')
      .delete()
      .eq('deviceId', deviceId)
      .eq('userId', userId);

    if (error) {
      throw new BadRequestException('Failed to unbind device');
    }
  }

  // 获取用户的所有设备
  async getUserDevices(userId: string): Promise<Device[]> {
    const { data, error } = await this.supabase
      .from('devices')
      .select('*')
      .eq('userId', userId);

    if (error) {
      throw new BadRequestException('Failed to get devices');
    }

    return data as Device[];
  }

  // 获取单个设备详情
  async getDeviceById(userId: string, deviceId: string): Promise<Device> {
    const { data, error } = await this.supabase
      .from('devices')
      .select('*')
      .eq('deviceId', deviceId)
      .eq('userId', userId)
      .single();

    if (error || !data) {
      throw new NotFoundException('Device not found');
    }

    return data as Device;
  }

  // 更新设备音量
  async updateDeviceVolume(userId: string, deviceId: string, volume: number): Promise<Device> {
    if (volume < 0 || volume > 100) {
      throw new BadRequestException('Volume must be between 0 and 100');
    }

    const { data, error } = await this.supabase
      .from('devices')
      .update({ volume })
      .eq('deviceId', deviceId)
      .eq('userId', userId)
      .single();

    if (error || !data) {
      throw new BadRequestException('Failed to update volume');
    }

    return data as Device;
  }

  // 上报设备状态
  async reportDeviceStatus(deviceId: string, statusData: {
    status: 'online' | 'offline' | 'error';
    batteryLevel?: number;
    networkStatus?: 'connected' | 'disconnected';
    firmwareVersion?: string;
  }): Promise<void> {
    const { error } = await this.supabase
      .from('devices')
      .update({
        ...statusData,
        lastActiveTime: new Date().toISOString(),
      })
      .eq('deviceId', deviceId);

    if (error) {
      throw new BadRequestException('Failed to report device status');
    }
  }

  // 控制设备（下发指令）
  async controlDevice(userId: string, deviceId: string, command: any): Promise<{ success: boolean; message: string }> {
    // 验证设备归属
    const device = await this.getDeviceById(userId, deviceId);
    
    if (device.status !== 'online') {
      throw new BadRequestException('Device is not online');
    }

    // TODO: 实现设备指令下发逻辑
    // 这里应该通过MQTT或其他协议向设备发送指令
    console.log(`Sending command to device ${deviceId}:`, command);

    // 记录操作日志
    await this.supabase.from('device_commands').insert({
      deviceId,
      userId,
      command: JSON.stringify(command),
      timestamp: new Date().toISOString(),
    });

    return { success: true, message: 'Command sent successfully' };
  }

  // 更新设备信息
  async updateDeviceInfo(userId: string, deviceId: string, updates: Partial<Device>): Promise<Device> {
    const { data, error } = await this.supabase
      .from('devices')
      .update(updates)
      .eq('deviceId', deviceId)
      .eq('userId', userId)
      .single();

    if (error || !data) {
      throw new BadRequestException('Failed to update device info');
    }

    return data as Device;
  }
}