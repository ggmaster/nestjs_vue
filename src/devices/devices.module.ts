import { Module } from '@nestjs/common';
import { DevicesService } from './devices.service';
import { DevicesController } from './devices.controller';
import { SupabaseConfig } from '../common/utils/supabase.config';

@Module({
  controllers: [DevicesController],
  providers: [DevicesService, SupabaseConfig],
  exports: [DevicesService],
}) export class DevicesModule {}