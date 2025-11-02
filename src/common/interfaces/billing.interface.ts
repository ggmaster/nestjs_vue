export interface EnergyLog {
  id: string;
  userId: string;
  deviceId?: string;
  agentId?: string;
  changeType: 'recharge' | 'voice_recognition' | 'llm' | 'tts' | 'agent_usage' | 'refund';
  amount: number;
  orderId?: string;
  usageDetails?: string;
  balance: number;
  timestamp: string;
}

export interface BillingPeriod {
  id: string;
  userId: string;
  startDate: string;
  endDate: string;
  totalConsumed: number;
  voiceRecognitionCost: number;
  llmCost: number;
  ttsCost: number;
  agentUsageCost: number;
  status: 'open' | 'closed';
  createdAt: string;
  closedAt?: string;
}

export interface UsageStat {
  period: string;
  voiceRecognitionCount: number;
  voiceRecognitionCost: number;
  llmCount: number;
  llmCost: number;
  ttsCount: number;
  ttsCost: number;
  agentUsageCount: number;
  agentUsageCost: number;
  totalCost: number;
}

export interface ModelCostConfig {
  voiceRecognition: number;
  llm: number;
  tts: number;
  agentUsage: number;
}
