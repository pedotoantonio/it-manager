import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TicketStatus, TaskPriority, Prisma } from '@prisma/client';

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    title: string;
    description: string;
    priority?: TaskPriority;
    category?: string;
    teamId?: string;
    requesterId: string;
  }) {
    // Find matching SLA based on priority
    const priority = data.priority || TaskPriority.P3_MEDIUM;
    const sla = await this.prisma.sLA.findFirst({
      where: { priority, isActive: true },
    });

    // Calculate SLA deadline
    let slaDeadline: Date | undefined;
    if (sla) {
      slaDeadline = new Date();
      slaDeadline.setHours(slaDeadline.getHours() + sla.resolutionHours);
    }

    const ticket = await this.prisma.ticket.create({
      data: {
        title: data.title,
        description: data.description,
        priority,
        category: data.category,
        sla: sla ? { connect: { id: sla.id } } : undefined,
        slaDeadline,
        requester: { connect: { id: data.requesterId } },
        team: data.teamId ? { connect: { id: data.teamId } } : undefined,
      },
      include: this.getIncludes(),
    });

    // Calculate priority score
    await this.updatePriorityScore(ticket.id);

    return ticket;
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    status?: TicketStatus;
    priority?: TaskPriority;
    assigneeId?: string;
    requesterId?: string;
    teamId?: string;
    category?: string;
  }) {
    const { skip = 0, take = 20, search, status, priority, assigneeId, requesterId, teamId, category } = params;

    const where: Prisma.TicketWhereInput = {};

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (assigneeId) where.assigneeId = assigneeId;
    if (requesterId) where.requesterId = requesterId;
    if (teamId) where.teamId = teamId;
    if (category) where.category = category;

    const [tickets, total] = await Promise.all([
      this.prisma.ticket.findMany({
        skip,
        take,
        where,
        orderBy: [
          { priorityScore: 'desc' },
          { createdAt: 'desc' },
        ],
        include: this.getIncludes(),
      }),
      this.prisma.ticket.count({ where }),
    ]);

    return { tickets, total, skip, take };
  }

  async findById(id: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: {
        ...this.getIncludes(),
        comments: {
          include: { user: { select: { id: true, name: true, avatar: true } } },
          orderBy: { createdAt: 'asc' },
        },
        attachments: true,
        linkedTasks: {
          include: {
            task: {
              select: { id: true, title: true, status: true, priority: true },
            },
          },
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket non trovato');
    }

    return ticket;
  }

  async update(id: string, data: {
    title?: string;
    description?: string;
    priority?: TaskPriority;
    category?: string;
    resolution?: string;
  }) {
    const ticket = await this.prisma.ticket.update({
      where: { id },
      data,
      include: this.getIncludes(),
    });

    // Recalculate priority score if priority changed
    if (data.priority) {
      await this.updatePriorityScore(id);
    }

    return ticket;
  }

  async assign(id: string, assigneeId: string, userId: string) {
    const ticket = await this.findById(id);

    const updated = await this.prisma.ticket.update({
      where: { id },
      data: {
        assigneeId,
        status: ticket.status === TicketStatus.NEW ? TicketStatus.ASSIGNED : ticket.status,
      },
      include: this.getIncludes(),
    });

    // Add internal comment
    await this.addComment(id, userId, `Ticket assegnato a ${updated.assignee?.name}`, true);

    return updated;
  }

  async updateStatus(id: string, status: TicketStatus, userId: string, resolution?: string) {
    const ticket = await this.findById(id);

    // Validate status transition
    const validTransitions: Record<TicketStatus, TicketStatus[]> = {
      NEW: [TicketStatus.ASSIGNED, TicketStatus.IN_ANALYSIS, TicketStatus.CLOSED],
      ASSIGNED: [TicketStatus.IN_ANALYSIS, TicketStatus.IN_PROGRESS, TicketStatus.CLOSED],
      IN_ANALYSIS: [TicketStatus.IN_PROGRESS, TicketStatus.WAITING_USER, TicketStatus.RESOLVED],
      IN_PROGRESS: [TicketStatus.WAITING_USER, TicketStatus.RESOLVED, TicketStatus.IN_ANALYSIS],
      WAITING_USER: [TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED, TicketStatus.CLOSED],
      RESOLVED: [TicketStatus.IN_PROGRESS, TicketStatus.CLOSED],
      CLOSED: [],
    };

    if (!validTransitions[ticket.status].includes(status)) {
      throw new BadRequestException(
        `Transizione non valida da ${ticket.status} a ${status}`,
      );
    }

    const updateData: Prisma.TicketUpdateInput = { status };

    if (status === TicketStatus.RESOLVED) {
      updateData.resolvedAt = new Date();
      if (resolution) {
        updateData.resolution = resolution;
      }
    }
    if (status === TicketStatus.CLOSED) {
      updateData.closedAt = new Date();
    }

    const updated = await this.prisma.ticket.update({
      where: { id },
      data: updateData,
      include: this.getIncludes(),
    });

    // Add status change comment
    await this.addComment(id, userId, `Stato cambiato da ${ticket.status} a ${status}`, true);

    await this.updatePriorityScore(id);

    return updated;
  }

  async updateProgress(id: string, progressPercent: number, userId: string) {
    if (progressPercent < 0 || progressPercent > 100) {
      throw new BadRequestException('Progress deve essere tra 0 e 100');
    }

    const ticket = await this.prisma.ticket.update({
      where: { id },
      data: { progressPercent },
      include: this.getIncludes(),
    });

    return ticket;
  }

  async addComment(id: string, userId: string, content: string, isInternal = false) {
    await this.findById(id); // Verify ticket exists

    return this.prisma.ticketComment.create({
      data: {
        ticketId: id,
        userId,
        content,
        isInternal,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
      },
    });
  }

  async getComments(id: string, includeInternal = false) {
    const where: Prisma.TicketCommentWhereInput = { ticketId: id };
    if (!includeInternal) {
      where.isInternal = false;
    }

    return this.prisma.ticketComment.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async linkToTask(ticketId: string, taskId: string) {
    return this.prisma.taskTicketLink.create({
      data: { ticketId, taskId },
    });
  }

  async unlinkFromTask(ticketId: string, taskId: string) {
    return this.prisma.taskTicketLink.deleteMany({
      where: { ticketId, taskId },
    });
  }

  async getStatistics() {
    const [
      total,
      byStatus,
      byPriority,
      avgResolutionTime,
      slaViolations,
    ] = await Promise.all([
      this.prisma.ticket.count(),
      this.prisma.ticket.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
      this.prisma.ticket.groupBy({
        by: ['priority'],
        _count: { id: true },
      }),
      this.prisma.ticket.aggregate({
        where: { resolvedAt: { not: null } },
        _avg: {
          progressPercent: true,
        },
      }),
      this.prisma.ticket.count({
        where: { slaViolated: true },
      }),
    ]);

    return {
      total,
      byStatus: byStatus.reduce((acc, s) => ({ ...acc, [s.status]: s._count.id }), {}),
      byPriority: byPriority.reduce((acc, p) => ({ ...acc, [p.priority]: p._count.id }), {}),
      slaViolations,
    };
  }

  async checkSlaViolations() {
    const now = new Date();

    // Find tickets with violated SLAs
    const violatedTickets = await this.prisma.ticket.findMany({
      where: {
        slaDeadline: { lt: now },
        slaViolated: false,
        status: { notIn: [TicketStatus.RESOLVED, TicketStatus.CLOSED] },
      },
    });

    // Update violated tickets
    for (const ticket of violatedTickets) {
      await this.prisma.ticket.update({
        where: { id: ticket.id },
        data: { slaViolated: true },
      });
      await this.updatePriorityScore(ticket.id);
    }

    return violatedTickets.length;
  }

  private async updatePriorityScore(ticketId: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { sla: true },
    });

    if (!ticket) return;

    const now = new Date();
    const slaAtRisk = ticket.slaDeadline
      ? ticket.slaDeadline.getTime() - now.getTime() < 2 * 60 * 60 * 1000 // 2 hours
      : false;

    // Calculate score directly for tickets (they don't have TaskStatus)
    const score = this.calculateTicketScore(ticket, slaAtRisk);

    await this.prisma.ticket.update({
      where: { id: ticketId },
      data: { priorityScore: score },
    });
  }

  private calculateTicketScore(
    ticket: { priority: TaskPriority; slaDeadline: Date | null; slaViolated: boolean; updatedAt: Date; status: TicketStatus },
    slaAtRisk: boolean,
  ): number {
    const weights = { sla: 0.30, deadline: 0.25, impact: 0.20, severity: 0.15, aging: 0.05, dependency: 0.05 };

    // SLA Factor
    let slaFactor = 20;
    if (ticket.slaViolated) slaFactor = 100;
    else if (slaAtRisk) slaFactor = 70;

    // Deadline Factor
    let deadlineFactor = 10;
    if (ticket.slaDeadline) {
      const hoursUntilDue = (ticket.slaDeadline.getTime() - Date.now()) / (1000 * 60 * 60);
      if (hoursUntilDue < 0) deadlineFactor = 100;
      else if (hoursUntilDue <= 24) deadlineFactor = 90;
      else if (hoursUntilDue <= 48) deadlineFactor = 70;
      else if (hoursUntilDue <= 168) deadlineFactor = 40;
      else if (hoursUntilDue <= 720) deadlineFactor = 20;
    }

    // Impact/Severity Factor
    const priorityMap = { P1_CRITICAL: 100, P2_HIGH: 70, P3_MEDIUM: 40, P4_LOW: 10 };
    const impactFactor = priorityMap[ticket.priority] || 40;
    const severityFactor = priorityMap[ticket.priority] || 40;

    // Aging Factor
    const daysSinceUpdate = (Date.now() - ticket.updatedAt.getTime()) / (1000 * 60 * 60 * 24);
    const agingFactor = Math.min(daysSinceUpdate * 5, 100);

    // No dependency factor for tickets
    const dependencyFactor = 0;

    const score =
      weights.sla * slaFactor +
      weights.deadline * deadlineFactor +
      weights.impact * impactFactor +
      weights.severity * severityFactor +
      weights.aging * agingFactor +
      weights.dependency * dependencyFactor;

    return Math.round(score * 100) / 100;
  }

  private getIncludes() {
    return {
      requester: { select: { id: true, name: true, email: true, avatar: true } },
      assignee: { select: { id: true, name: true, email: true, avatar: true } },
      team: { select: { id: true, name: true } },
      sla: true,
    };
  }
}
