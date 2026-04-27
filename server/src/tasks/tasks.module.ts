import { Module } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { TasksController } from './tasks.controller';
import { PriorityScoreService } from './priority-score.service';

@Module({
  providers: [TasksService, PriorityScoreService],
  controllers: [TasksController],
  exports: [TasksService, PriorityScoreService],
})
export class TasksModule {}
