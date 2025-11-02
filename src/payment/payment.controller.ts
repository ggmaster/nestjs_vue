import { Controller, Post, Get, Put, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiResponse } from '../common/dto/api-response.dto';

@Controller('payment')
export class PaymentController {
  constructor(private paymentService: PaymentService) {}

  // 创建充值套餐（管理员）
  @UseGuards(JwtAuthGuard)
  @Post('packages')
  async createPaymentPackage(
    @Req() req,
    @Body() body: {
      name: string;
      price: number;
      energy: number;
      description?: string;
      isActive?: boolean;
    }
  ) {
    const result = await this.paymentService.createPaymentPackage(req.user, body);
    return new ApiResponse(true, 'Payment package created successfully', result);
  }

  // 获取充值套餐列表
  @Get('packages')
  async getPaymentPackages(@Query('includeInactive') includeInactive?: string | boolean) {
    const includeInactiveBool = includeInactive === 'true' || includeInactive === true;
    const packages = await this.paymentService.getPaymentPackages(includeInactiveBool);
    return new ApiResponse(true, 'Payment packages retrieved successfully', packages);
  }

  // 更新充值套餐（管理员）
  @UseGuards(JwtAuthGuard)
  @Put('packages/:id')
  async updatePaymentPackage(
    @Req() req,
    @Param('id') packageId: string,
    @Body() updates: any
  ) {
    const result = await this.paymentService.updatePaymentPackage(req.user, packageId, updates);
    return new ApiResponse(true, 'Payment package updated successfully', result);
  }

  // 创建支付订单
  @UseGuards(JwtAuthGuard)
  @Post('orders')
  async createPaymentOrder(
    @Req() req,
    @Body() body: {
      packageId: string;
      paymentMethod: 'alipay' | 'wechat';
    }
  ) {
    const { order, paymentUrl } = await this.paymentService.createPaymentOrder(
      req.user.id,
      body.packageId,
      body.paymentMethod
    );
    return new ApiResponse(true, 'Payment order created successfully', {
      order,
      paymentUrl,
    });
  }

  // 处理支付回调
  @Post('callback')
  async handlePaymentCallback(
    @Query('orderNo') orderNo: string,
    @Body() paymentData: any
  ) {
    await this.paymentService.handlePaymentCallback(orderNo, paymentData);
    return new ApiResponse(true, 'Payment callback processed successfully');
  }

  // 获取用户订单列表
  @UseGuards(JwtAuthGuard)
  @Get('orders')
  async getUserOrders(
    @Req() req,
    @Query('page') page = 1,
    @Query('limit') limit = 10
  ) {
    const result = await this.paymentService.getUserOrders(
      req.user.id,
      parseInt(page.toString()),
      parseInt(limit.toString())
    );
    return new ApiResponse(true, 'Orders retrieved successfully', result);
  }

  // 获取订单详情
  @UseGuards(JwtAuthGuard)
  @Get('orders/:id')
  async getOrderDetail(
    @Req() req,
    @Param('id') orderId: string
  ) {
    const order = await this.paymentService.getOrderDetail(req.user.id, orderId);
    return new ApiResponse(true, 'Order retrieved successfully', order);
  }
}