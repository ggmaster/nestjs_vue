import { Module } from '@nestjs/common';
import { BillingService } from './billing.service';
import { BillingController } from './billing.controller';
import { SupabaseConfig } from '../common/utils/supabase.config';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule],
  controllers: [BillingController],
  providers: [BillingService, SupabaseConfig],
  exports: [BillingService],
}) export class BillingModule {}