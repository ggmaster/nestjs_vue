export interface PaymentPackage {
  id: string;
  name: string;
  price: number;
  energy: number;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentOrder {
  id: string;
  userId: string;
  packageId: string;
  amount: number;
  energy: number;
  paymentMethod: 'alipay' | 'wechat';
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  orderNo: string;
  paymentNo?: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}
