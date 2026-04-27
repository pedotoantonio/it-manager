import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  Min,
  Max,
  IsDateString,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TaskStatus } from '@prisma/client';

export class UpdateProgressDto {
  @ApiPropertyOptional({ example: 75, minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  progressPercent?: number;

  @ApiPropertyOptional({ enum: TaskStatus })
  @IsEnum(TaskStatus)
  @IsOptional()
  status?: TaskStatus;

  @ApiPropertyOptional({ example: 'Completed phase 2, starting phase 3' })
  @IsString()
  @IsOptional()
  comment?: string;

  @ApiPropertyOptional({ example: 'Waiting for approval from manager' })
  @IsString()
  @IsOptional()
  blockedReason?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  blockedOwnerId?: string;

  @ApiPropertyOptional({ example: 'Review with stakeholders' })
  @IsString()
  @IsOptional()
  nextAction?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  nextActionDate?: string;
}
