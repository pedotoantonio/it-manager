import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  Min,
  Max,
  IsArray,
  IsDateString,
  ValidateIf,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TaskStatus, TaskPriority, ProgressMode } from '@prisma/client';

export class UpdateTaskDto {
  @ApiPropertyOptional({ example: 'Updated task title' })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ enum: TaskStatus })
  @IsEnum(TaskStatus)
  @IsOptional()
  status?: TaskStatus;

  @ApiPropertyOptional({ enum: TaskPriority })
  @IsEnum(TaskPriority)
  @IsOptional()
  priority?: TaskPriority;

  @ApiPropertyOptional({ enum: ProgressMode })
  @IsEnum(ProgressMode)
  @IsOptional()
  progressMode?: ProgressMode;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.dueDate !== null)
  @IsDateString()
  @IsOptional()
  dueDate?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.startDate !== null)
  @IsDateString()
  @IsOptional()
  startDate?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.ownerId !== null)
  @IsString()
  @IsOptional()
  ownerId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.teamId !== null)
  @IsString()
  @IsOptional()
  teamId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.estimatedHours !== null)
  @IsNumber()
  @Min(0)
  @IsOptional()
  estimatedHours?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.trackedHours !== null)
  @IsNumber()
  @Min(0)
  @IsOptional()
  trackedHours?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.category !== null)
  @IsString()
  @IsOptional()
  category?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.definitionOfDone !== null)
  @IsString()
  @IsOptional()
  definitionOfDone?: string | null;

  @ApiPropertyOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  progressPercent?: number;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o) => o.blockedReason !== null)
  @IsString()
  @IsOptional()
  blockedReason?: string | null;
}
