import { Module } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { PaymentController } from './payment.controller';
import { SupabaseConfig } from '../common/utils/supabase.config';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule],
  controllers: [PaymentController],
  providers: [PaymentService, SupabaseConfig],
  exports: [PaymentService],
}) export class PaymentModule {}