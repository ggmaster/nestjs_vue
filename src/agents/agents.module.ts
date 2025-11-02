import { Module } from '@nestjs/common';
import { AgentsService } from './agents.service';
import { AgentsController } from './agents.controller';
import { SupabaseConfig } from '../common/utils/supabase.config';

@Module({
  controllers: [AgentsController],
  providers: [AgentsService, SupabaseConfig],
  exports: [AgentsService],
}) export class AgentsModule {}