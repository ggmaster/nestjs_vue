import { Module } from '@nestjs/common';
import { ModelsService } from './models.service';
import { ModelsController } from './models.controller';
import { SupabaseConfig } from '../common/utils/supabase.config';

@Module({
  controllers: [ModelsController],
  providers: [ModelsService, SupabaseConfig],
  exports: [ModelsService],
}) export class ModelsModule {}