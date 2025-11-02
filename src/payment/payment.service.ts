import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { SupabaseConfig } from '../common/utils/supabase.config';
import { ConfigService } from '@nestjs/config';
import { User } from '../common/interfaces/user.interface';
import { PaymentPackage, PaymentOrder } from '../common/interfaces/payment.interface';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class PaymentService {
  private supabase;
  
  constructor(
    private supabaseConfig: SupabaseConfig,
    private configService: ConfigService
  ) {
    this.supabase = this.supabaseConfig.getClient();
  }

  // 验证管理员权限
  private validateAdminRole(user: User): void {
    if (user.role !== 'admin') {
      throw new ForbiddenException('Only admin can manage payment packages');
    }
  }

  // 创建充值套餐
  async createPaymentPackage(user: User, packageData: {
    name: string;
    price: number;
    energy: number;
    description?: string;
    isActive?: boolean;
  }): Promise<PaymentPackage> {
    this.validateAdminRole(user);

    const { name, price, energy, description = '', isActive = true } = packageData;

    // 验证价格和能量的比例（1元 = 100能量）
    const expectedEnergy = Math.floor(price * 100);
    if (energy < expectedEnergy * 0.9 || energy > expectedEnergy * 1.1) {
      throw new BadRequestException(`Energy should be around ${expectedEnergy} for price ${price}`);
    }

    const { data, error } = await this.supabase
      .from('payment_packages')
      .insert({
        id: uuidv4(),
        name,
        price,
        energy,
        description,
        isActive,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .single();

    if (error) {
      throw new BadRequestException('Failed to create payment package');
    }

    return data as PaymentPackage;
  }

  // 获取所有充值套餐
  async getPaymentPackages(includeInactive = false): Promise<PaymentPackage[]> {
    const query = this.supabase.from('payment_packages').select('*');
    
    if (!includeInactive) {
      query.eq('is_active', true);
    }

    const { data, error } = await query.order('price', { ascending: true });

    if (error) {
      throw new BadRequestException(`Failed to get payment packages: ${JSON.stringify(error)}`);
    }

    return data as PaymentPackage[];
  }

  // 更新充值套餐
  async updatePaymentPackage(user: User, packageId: string, updates: Partial<PaymentPackage>): Promise<PaymentPackage> {
    this.validateAdminRole(user);

    // 如果更新价格，需要验证能量比例
    if (updates.price && updates.energy) {
      const expectedEnergy = Math.floor(updates.price * 100);
      if (updates.energy < expectedEnergy * 0.9 || updates.energy > expectedEnergy * 1.1) {
        throw new BadRequestException(`Energy should be around ${expectedEnergy} for price ${updates.price}`);
      }
    }

    const { data, error } = await this.supabase
      .from('payment_packages')
      .update({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
      .eq('id', packageId)
      .single();

    if (error || !data) {
      throw new NotFoundException('Payment package not found');
    }

    return data as PaymentPackage;
  }

  // 创建支付订单
  async createPaymentOrder(userId: string, packageId: string, paymentMethod: 'alipay' | 'wechat'): Promise<{
    order: PaymentOrder;
    paymentUrl?: string;
  }> {
    // 获取套餐信息
    const { data: packageInfo } = await this.supabase
      .from('payment_packages')
      .select('*')
      .eq('id', packageId)
      .single();

    if (!packageInfo || !packageInfo.isActive) {
      throw new NotFoundException('Payment package not found or inactive');
    }

    // 生成订单号
    const orderNo = `ORDER${Date.now()}${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    // 创建订单
    const orderData = {
      id: uuidv4(),
      userId,
      packageId,
      amount: packageInfo.price,
      energy: packageInfo.energy,
      paymentMethod,
      status: 'pending' as const,
      orderNo,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const { data: order, error } = await this.supabase
      .from('payment_orders')
      .insert(orderData)
      .single();

    if (error || !order) {
      throw new BadRequestException('Failed to create payment order');
    }

    // 生成支付链接（模拟）
    let paymentUrl = '';
    if (paymentMethod === 'alipay') {
      paymentUrl = await this.generateAlipayUrl(order);
    } else if (paymentMethod === 'wechat') {
      paymentUrl = await this.generateWechatPayUrl(order);
    }

    return { order: order as PaymentOrder, paymentUrl };
  }

  // 处理支付回调
  async handlePaymentCallback(orderNo: string, paymentData: any): Promise<void> {
    // 查找订单
    const { data: order } = await this.supabase
      .from('payment_orders')
      .select('*')
      .eq('orderNo', orderNo)
      .single();

    if (!order || order.status !== 'pending') {
      throw new BadRequestException('Order not found or already processed');
    }

    // TODO: 验证支付数据的真实性（这里简化处理）
    const isPaymentValid = true;

    if (isPaymentValid) {
      // 更新订单状态
      await this.supabase
        .from('payment_orders')
        .update({
          status: 'paid',
          paymentNo: paymentData.transactionId || 'PAY' + Date.now(),
          paidAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .eq('id', order.id);

      // 增加用户能量
      await this.supabase
        .from('users')
        .update({
          energyBalance: { $add: ['energy_balance', order.energy] },
        })
        .eq('id', order.userId);

      // 记录能量变更日志
      await this.supabase.from('energy_logs').insert({
        id: uuidv4(),
        userId: order.userId,
        changeType: 'recharge',
        amount: order.energy,
        orderId: order.id,
        balance: 'energy_balance',
        timestamp: new Date().toISOString(),
      });
    }
  }

  // 获取用户订单列表
  async getUserOrders(userId: string, page = 1, limit = 10): Promise<{
    orders: PaymentOrder[];
    total: number;
  }> {
    const offset = (page - 1) * limit;

    // 获取总数
    const { count } = await this.supabase
      .from('payment_orders')
      .select('*', { count: 'exact' })
      .eq('userId', userId);

    // 获取分页数据
    const { data, error } = await this.supabase
      .from('payment_orders')
      .select('*')
      .eq('userId', userId)
      .order('createdAt', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new BadRequestException('Failed to get orders');
    }

    return {
      orders: data as PaymentOrder[],
      total: count || 0,
    };
  }

  // 获取订单详情
  async getOrderDetail(userId: string, orderId: string): Promise<PaymentOrder> {
    const { data, error } = await this.supabase
      .from('payment_orders')
      .select('*')
      .eq('id', orderId)
      .eq('userId', userId)
      .single();

    if (error || !data) {
      throw new NotFoundException('Order not found');
    }

    return data as PaymentOrder;
  }

  // 生成支付宝支付链接（模拟）
  private async generateAlipayUrl(order: any): Promise<string> {
    // 实际应用中，这里应该调用支付宝SDK生成真实的支付链接
    const gateway = this.configService.get('ALIPAY_GATEWAY') || 'https://openapi.alipaydev.com/gateway.do';
    return `${gateway}?orderNo=${order.orderNo}&amount=${order.amount}`;
  }

  // 生成微信支付链接（模拟）
  private async generateWechatPayUrl(order: any): Promise<string> {
    // 实际应用中，这里应该调用微信支付SDK生成真实的支付链接
    return `weixin://wxpay/bizpayurl?pr=NwY5Mz9&orderNo=${order.orderNo}`;
  }
}