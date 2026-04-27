import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PriorityScoreService } from './priority-score.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { TaskStatus, Prisma } from '@prisma/client';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly priorityScore: PriorityScoreService,
  ) {}

  async create(createTaskDto: CreateTaskDto, userId: string) {
    const task = await this.prisma.task.create({
      data: {
        ...createTaskDto,
        dueDate: createTaskDto.dueDate ? new Date(createTaskDto.dueDate) : null,
        startDate: createTaskDto.startDate ? new Date(createTaskDto.startDate) : null,
      },
      include: this.getTaskIncludes(),
    });

    // Calculate priority score
    const score = this.priorityScore.calculateScore({
      priority: task.priority,
      dueDate: task.dueDate,
      status: task.status,
      updatedAt: task.updatedAt,
    });

    await this.prisma.task.update({
      where: { id: task.id },
      data: { priorityScore: score },
    });

    // Create audit log
    await this.createAuditLog('task', task.id, 'CREATE', userId, { task: createTaskDto });

    return { ...task, priorityScore: score };
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    where?: Prisma.TaskWhereInput;
    orderBy?: Prisma.TaskOrderByWithRelationInput;
    userId?: string;
  }) {
    const { skip, take, where, orderBy, userId } = params;

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        skip,
        take,
        where,
        orderBy: orderBy || { priorityScore: 'desc' },
        include: this.getTaskIncludes(),
      }),
      this.prisma.task.count({ where }),
    ]);

    // Enrich with risk level
    const enrichedTasks = tasks.map((task) => ({
      ...task,
      riskLevel: this.priorityScore.getRiskLevel(task.priorityScore || 0),
      isAtRisk: this.priorityScore.isAtRisk({
        dueDate: task.dueDate,
        progressPercent: task.progressPercent,
      }),
    }));

    return { tasks: enrichedTasks, total };
  }

  async findById(id: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        ...this.getTaskIncludes(),
        checklist: { orderBy: { sortOrder: 'asc' } },
        comments: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
        },
        history: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        subtasks: {
          include: { owner: { select: { id: true, name: true } } },
        },
        dependencies: {
          include: { dependsOn: { select: { id: true, title: true, status: true } } },
        },
        dependents: {
          include: { task: { select: { id: true, title: true, status: true } } },
        },
        attachments: true,
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return {
      ...task,
      riskLevel: this.priorityScore.getRiskLevel(task.priorityScore || 0),
      isAtRisk: this.priorityScore.isAtRisk({
        dueDate: task.dueDate,
        progressPercent: task.progressPercent,
      }),
    };
  }

  async update(id: string, updateTaskDto: UpdateTaskDto, userId: string) {
    const existing = await this.prisma.task.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    const changes: Record<string, { from: any; to: any }> = {};

    // Track changes
    for (const [key, value] of Object.entries(updateTaskDto)) {
      if (existing[key as keyof typeof existing] !== value) {
        changes[key] = {
          from: existing[key as keyof typeof existing],
          to: value,
        };
      }
    }

    // Handle date fields: null means "remove", undefined means "don't change"
    const updateData: any = { ...updateTaskDto };

    if ('dueDate' in updateTaskDto) {
      updateData.dueDate = updateTaskDto.dueDate ? new Date(updateTaskDto.dueDate) : null;
    } else {
      delete updateData.dueDate;
    }

    if ('startDate' in updateTaskDto) {
      updateData.startDate = updateTaskDto.startDate ? new Date(updateTaskDto.startDate) : null;
    } else {
      delete updateData.startDate;
    }

    const task = await this.prisma.task.update({
      where: { id },
      data: updateData,
      include: this.getTaskIncludes(),
    });

    // Recalculate priority score
    const score = this.priorityScore.calculateScore({
      priority: task.priority,
      dueDate: task.dueDate,
      status: task.status,
      updatedAt: task.updatedAt,
    });

    await this.prisma.task.update({
      where: { id },
      data: { priorityScore: score },
    });

    // Create history entry if there are changes
    if (Object.keys(changes).length > 0) {
      await this.prisma.taskHistory.create({
        data: {
          taskId: id,
          userId,
          changes,
        },
      });

      await this.createAuditLog('task', id, 'UPDATE', userId, changes);
    }

    return { ...task, priorityScore: score };
  }

  async updateProgress(id: string, dto: UpdateProgressDto, userId: string) {
    const existing = await this.prisma.task.findUnique({
      where: { id },
      include: { checklist: true },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    // Validate status transition
    if (dto.status && !this.isValidStatusTransition(existing.status, dto.status)) {
      throw new BadRequestException(
        `Invalid status transition from ${existing.status} to ${dto.status}`,
      );
    }

    // If blocked, require reason
    if (dto.status === TaskStatus.BLOCKED && !dto.blockedReason) {
      throw new BadRequestException('Blocked status requires a reason');
    }

    const changes: Record<string, { from: any; to: any }> = {};

    if (dto.progressPercent !== undefined && dto.progressPercent !== existing.progressPercent) {
      changes.progressPercent = { from: existing.progressPercent, to: dto.progressPercent };
    }

    if (dto.status && dto.status !== existing.status) {
      changes.status = { from: existing.status, to: dto.status };
    }

    const updateData: any = {};

    if (dto.progressPercent !== undefined) {
      updateData.progressPercent = dto.progressPercent;
    }

    if (dto.status) {
      updateData.status = dto.status;

      if (dto.status === TaskStatus.COMPLETED || dto.status === TaskStatus.VERIFIED) {
        updateData.completedAt = new Date();
        updateData.progressPercent = 100;
      }

      if (dto.status === TaskStatus.BLOCKED) {
        updateData.blockedReason = dto.blockedReason;
        updateData.blockedOwnerId = dto.blockedOwnerId;
      } else {
        updateData.blockedReason = null;
        updateData.blockedOwnerId = null;
      }
    }

    if (dto.nextAction) {
      updateData.nextAction = dto.nextAction;
    }

    if (dto.nextActionDate) {
      updateData.nextActionDate = new Date(dto.nextActionDate);
    }

    const task = await this.prisma.task.update({
      where: { id },
      data: updateData,
      include: this.getTaskIncludes(),
    });

    // Create history entry
    await this.prisma.taskHistory.create({
      data: {
        taskId: id,
        userId,
        changes,
        comment: dto.comment,
      },
    });

    // Recalculate priority score
    const score = this.priorityScore.calculateScore({
      priority: task.priority,
      dueDate: task.dueDate,
      status: task.status,
      updatedAt: task.updatedAt,
    });

    await this.prisma.task.update({
      where: { id },
      data: { priorityScore: score },
    });

    await this.createAuditLog('task', id, 'PROGRESS_UPDATE', userId, {
      changes,
      comment: dto.comment,
    });

    return { ...task, priorityScore: score };
  }

  async addComment(taskId: string, userId: string, content: string) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return this.prisma.taskComment.create({
      data: {
        taskId,
        userId,
        content,
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });
  }

  async addChecklistItem(taskId: string, item: string, userId: string) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const maxOrder = await this.prisma.taskChecklist.aggregate({
      where: { taskId },
      _max: { sortOrder: true },
    });

    const checklistItem = await this.prisma.taskChecklist.create({
      data: {
        taskId,
        item,
        sortOrder: (maxOrder._max.sortOrder || 0) + 1,
      },
    });

    // Update progress if in checklist mode
    await this.updateChecklistProgress(taskId);

    return checklistItem;
  }

  async toggleChecklistItem(taskId: string, itemId: string, userId: string) {
    const item = await this.prisma.taskChecklist.findUnique({
      where: { id: itemId },
    });

    if (!item || item.taskId !== taskId) {
      throw new NotFoundException('Checklist item not found');
    }

    const updated = await this.prisma.taskChecklist.update({
      where: { id: itemId },
      data: {
        completed: !item.completed,
        completedAt: !item.completed ? new Date() : null,
      },
    });

    // Update task progress based on checklist
    await this.updateChecklistProgress(taskId);

    return updated;
  }

  async delete(id: string, userId: string) {
    const task = await this.prisma.task.findUnique({ where: { id } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.prisma.task.delete({ where: { id } });

    await this.createAuditLog('task', id, 'DELETE', userId, { task });

    return { message: 'Task deleted successfully' };
  }

  private async updateChecklistProgress(taskId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: { checklist: true },
    });

    if (!task || task.progressMode !== 'CHECKLIST') return;

    const total = task.checklist.length;
    const completed = task.checklist.filter((c) => c.completed).length;
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

    await this.prisma.task.update({
      where: { id: taskId },
      data: { progressPercent: progress },
    });
  }

  private isValidStatusTransition(from: TaskStatus, to: TaskStatus): boolean {
    const validTransitions: Record<TaskStatus, TaskStatus[]> = {
      BACKLOG: [TaskStatus.PLANNED, TaskStatus.IN_PROGRESS],
      PLANNED: [TaskStatus.BACKLOG, TaskStatus.IN_PROGRESS],
      IN_PROGRESS: [TaskStatus.WAITING, TaskStatus.BLOCKED, TaskStatus.COMPLETED],
      WAITING: [TaskStatus.IN_PROGRESS, TaskStatus.BLOCKED],
      BLOCKED: [TaskStatus.IN_PROGRESS, TaskStatus.WAITING],
      COMPLETED: [TaskStatus.VERIFIED, TaskStatus.IN_PROGRESS],
      VERIFIED: [],
    };

    return validTransitions[from]?.includes(to) ?? false;
  }

  private async createAuditLog(
    entityType: string,
    entityId: string,
    action: string,
    userId: string,
    changes: any,
  ) {
    await this.prisma.auditLog.create({
      data: {
        entityType,
        entityId,
        action,
        userId,
        changes,
      },
    });
  }

  private getTaskIncludes() {
    return {
      owner: { select: { id: true, name: true, email: true } },
      team: { select: { id: true, name: true } },
      collaborators: {
        include: { user: { select: { id: true, name: true } } },
      },
      _count: {
        select: { subtasks: true, comments: true, checklist: true },
      },
    };
  }
}
