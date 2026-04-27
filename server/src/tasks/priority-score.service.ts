import { Injectable } from '@nestjs/common';
import { Task, TaskPriority, TaskStatus } from '@prisma/client';

export interface PriorityWeights {
  sla: number;
  deadline: number;
  impact: number;
  severity: number;
  aging: number;
  dependency: number;
}

export interface ScoreableItem {
  priority: TaskPriority;
  dueDate: Date | null;
  status: TaskStatus;
  updatedAt: Date;
  blocksOthers?: boolean;
  slaViolated?: boolean;
  slaAtRisk?: boolean;
}

@Injectable()
export class PriorityScoreService {
  private readonly defaultWeights: PriorityWeights = {
    sla: 0.30,
    deadline: 0.25,
    impact: 0.20,
    severity: 0.15,
    aging: 0.05,
    dependency: 0.05,
  };

  calculateScore(item: ScoreableItem, weights?: Partial<PriorityWeights>): number {
    const w = { ...this.defaultWeights, ...weights };

    const slaFactor = this.calculateSlaFactor(item);
    const deadlineFactor = this.calculateDeadlineFactor(item.dueDate);
    const impactFactor = this.calculateImpactFactor(item.priority);
    const severityFactor = this.calculateSeverityFactor(item.priority);
    const agingFactor = this.calculateAgingFactor(item.updatedAt);
    const dependencyFactor = item.blocksOthers ? 100 : 0;

    const score =
      w.sla * slaFactor +
      w.deadline * deadlineFactor +
      w.impact * impactFactor +
      w.severity * severityFactor +
      w.aging * agingFactor +
      w.dependency * dependencyFactor;

    return Math.round(score * 100) / 100;
  }

  private calculateSlaFactor(item: ScoreableItem): number {
    if (item.slaViolated) return 100;
    if (item.slaAtRisk) return 70;
    return 20;
  }

  private calculateDeadlineFactor(dueDate: Date | null): number {
    if (!dueDate) return 10;

    const now = new Date();
    const hoursUntilDue = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursUntilDue < 0) return 100; // Overdue
    if (hoursUntilDue <= 24) return 90; // Due today
    if (hoursUntilDue <= 48) return 70; // Due tomorrow
    if (hoursUntilDue <= 168) return 40; // Due this week
    if (hoursUntilDue <= 720) return 20; // Due this month
    return 10;
  }

  private calculateImpactFactor(priority: TaskPriority): number {
    const impactMap: Record<TaskPriority, number> = {
      P1_CRITICAL: 100,
      P2_HIGH: 70,
      P3_MEDIUM: 40,
      P4_LOW: 10,
    };
    return impactMap[priority] || 40;
  }

  private calculateSeverityFactor(priority: TaskPriority): number {
    const severityMap: Record<TaskPriority, number> = {
      P1_CRITICAL: 100,
      P2_HIGH: 70,
      P3_MEDIUM: 40,
      P4_LOW: 10,
    };
    return severityMap[priority] || 40;
  }

  private calculateAgingFactor(updatedAt: Date): number {
    const now = new Date();
    const daysSinceUpdate = (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60 * 24);
    return Math.min(daysSinceUpdate * 5, 100);
  }

  getRiskLevel(score: number): 'critical' | 'high' | 'medium' | 'low' {
    if (score >= 75) return 'critical';
    if (score >= 50) return 'high';
    if (score >= 25) return 'medium';
    return 'low';
  }

  isAtRisk(task: { dueDate: Date | null; progressPercent: number }): boolean {
    if (!task.dueDate) return false;

    const now = new Date();
    const hoursUntilDue = (task.dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);
    const expectedProgress = Math.max(0, 100 - (hoursUntilDue / 168) * 100);

    return task.progressPercent < expectedProgress - 20;
  }
}
