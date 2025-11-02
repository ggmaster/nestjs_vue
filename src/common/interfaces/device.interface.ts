export interface Device {
  id: string;
  deviceId: string;
  name: string;
  type: string;
  model: string;
  status: 'online' | 'offline' | 'error';
  firmwareVersion: string;
  lastActiveTime: string;
  batteryLevel: number;
  volume: number;
  networkStatus: 'connected' | 'disconnected';
  userId: string;
  createdAt: string;
  updatedAt: string;
}