import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PriorityScoreService } from '../tasks/priority-score.service';
import { TaskStatus, TicketStatus } from '@prisma/client';

export interface PriorityInboxItem {
  id: string;
  type: 'task' | 'ticket' | 'maintenance';
  title: string;
  status: string;
  priority: string;
  progressPercent: number;
  dueDate: Date | null;
  owner: { id: string; name: string } | null;
  team: { id: string; name: string } | null;
  priorityScore: number;
  riskLevel: string;
  isOverdue: boolean;
  isBlocked: boolean;
  blockedReason: string | null;
  slaViolated?: boolean;
  hoursUntilDue: number | null;
}

export interface DashboardKpi {
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  blockedTasks: number;
  criticalTasks: number;
  totalTickets: number;
  openTickets: number;
  slaViolations: number;
  upcomingMaintenance: number;
  teamWorkload: {
    userId: string;
    userName: string;
    activeTasks: number;
    workloadPercent: number;
  }[];
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly priorityScore: PriorityScoreService,
  ) {}

  async getPriorityInbox(params: {
    userId?: string;
    teamId?: string;
    limit?: number;
    filter?: 'all' | 'critical' | 'overdue' | 'blocked' | 'sla_risk';
  }): Promise<PriorityInboxItem[]> {
    const { userId, teamId, limit = 50, filter = 'all' } = params;

    // Fetch tasks
    const taskWhere: any = {
      status: { notIn: [TaskStatus.COMPLETED, TaskStatus.VERIFIED] },
    };

    if (userId) {
      taskWhere.OR = [
        { ownerId: userId },
        { collaborators: { some: { userId } } },
      ];
    }

    if (teamId) {
      taskWhere.teamId = teamId;
    }

    const tasks = await this.prisma.task.findMany({
      where: taskWhere,
      include: {
        owner: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
      orderBy: { priorityScore: 'desc' },
      take: limit,
    });

    // Fetch tickets
    const ticketWhere: any = {
      status: { notIn: [TicketStatus.CLOSED] },
    };

    if (userId) {
      ticketWhere.OR = [
        { assigneeId: userId },
        { requesterId: userId },
      ];
    }

    if (teamId) {
      ticketWhere.teamId = teamId;
    }

    const tickets = await this.prisma.ticket.findMany({
      where: ticketWhere,
      include: {
        assignee: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
      orderBy: { priorityScore: 'desc' },
      take: limit,
    });

    // Fetch maintenance logs
    const maintenanceWhere: any = {
      status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      scheduledAt: {
        gte: new Date(),
        lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Next 7 days
      },
    };

    const maintenanceLogs = await this.prisma.maintenanceLog.findMany({
      where: maintenanceWhere,
      include: {
        asset: { select: { id: true, name: true, ownerTeam: { select: { id: true, name: true } } } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: limit,
    });

    // Transform to unified format
    const now = new Date();

    const taskItems: PriorityInboxItem[] = tasks.map((task) => ({
      id: task.id,
      type: 'task' as const,
      title: task.title,
      status: task.status,
      priority: task.priority,
      progressPercent: task.progressPercent,
      dueDate: task.dueDate,
      owner: task.owner,
      team: task.team,
      priorityScore: task.priorityScore || 0,
      riskLevel: this.priorityScore.getRiskLevel(task.priorityScore || 0),
      isOverdue: task.dueDate ? task.dueDate < now : false,
      isBlocked: task.status === TaskStatus.BLOCKED,
      blockedReason: task.blockedReason,
      hoursUntilDue: task.dueDate
        ? (task.dueDate.getTime() - now.getTime()) / (1000 * 60 * 60)
        : null,
    }));

    const ticketItems: PriorityInboxItem[] = tickets.map((ticket) => ({
      id: ticket.id,
      type: 'ticket' as const,
      title: ticket.title,
      status: ticket.status,
      priority: ticket.priority,
      progressPercent: ticket.progressPercent,
      dueDate: ticket.slaDeadline,
      owner: ticket.assignee,
      team: ticket.team,
      priorityScore: ticket.priorityScore || 0,
      riskLevel: this.priorityScore.getRiskLevel(ticket.priorityScore || 0),
      isOverdue: ticket.slaDeadline ? ticket.slaDeadline < now : false,
      isBlocked: false,
      blockedReason: null,
      slaViolated: ticket.slaViolated,
      hoursUntilDue: ticket.slaDeadline
        ? (ticket.slaDeadline.getTime() - now.getTime()) / (1000 * 60 * 60)
        : null,
    }));

    const maintenanceItems: PriorityInboxItem[] = maintenanceLogs.map((log) => ({
      id: log.id,
      type: 'maintenance' as const,
      title: `Manutenzione: ${log.asset.name}`,
      status: log.status,
      priority: 'P2_HIGH',
      progressPercent: log.progressPercent,
      dueDate: log.scheduledAt,
      owner: null,
      team: log.asset.ownerTeam,
      priorityScore: 60, // Fixed score for maintenance
      riskLevel: 'medium',
      isOverdue: log.scheduledAt < now && log.status === 'SCHEDULED',
      isBlocked: false,
      blockedReason: null,
      hoursUntilDue: (log.scheduledAt.getTime() - now.getTime()) / (1000 * 60 * 60),
    }));

    // Combine and sort
    let allItems = [...taskItems, ...ticketItems, ...maintenanceItems].sort(
      (a, b) => b.priorityScore - a.priorityScore,
    );

    // Apply filter
    switch (filter) {
      case 'critical':
        allItems = allItems.filter(
          (item) => item.priority === 'P1_CRITICAL' || item.priority === 'P2_HIGH',
        );
        break;
      case 'overdue':
        allItems = allItems.filter((item) => item.isOverdue);
        break;
      case 'blocked':
        allItems = allItems.filter((item) => item.isBlocked);
        break;
      case 'sla_risk':
        allItems = allItems.filter(
          (item) =>
            item.slaViolated ||
            (item.hoursUntilDue !== null && item.hoursUntilDue <= 24),
        );
        break;
    }

    return allItems.slice(0, limit);
  }

  async getKpi(params: { userId?: string; teamId?: string }): Promise<DashboardKpi> {
    const { userId, teamId } = params;

    const taskWhere: any = {};
    const ticketWhere: any = {};

    if (userId) {
      taskWhere.ownerId = userId;
      ticketWhere.assigneeId = userId;
    }

    if (teamId) {
      taskWhere.teamId = teamId;
      ticketWhere.teamId = teamId;
    }

    const now = new Date();

    const [
      totalTasks,
      completedTasks,
      overdueTasks,
      blockedTasks,
      criticalTasks,
      totalTickets,
      openTickets,
      slaViolations,
      upcomingMaintenance,
    ] = await Promise.all([
      this.prisma.task.count({ where: taskWhere }),
      this.prisma.task.count({
        where: {
          ...taskWhere,
          status: { in: [TaskStatus.COMPLETED, TaskStatus.VERIFIED] },
        },
      }),
      this.prisma.task.count({
        where: {
          ...taskWhere,
          dueDate: { lt: now },
          status: { notIn: [TaskStatus.COMPLETED, TaskStatus.VERIFIED] },
        },
      }),
      this.prisma.task.count({
        where: { ...taskWhere, status: TaskStatus.BLOCKED },
      }),
      this.prisma.task.count({
        where: {
          ...taskWhere,
          priority: 'P1_CRITICAL',
          status: { notIn: [TaskStatus.COMPLETED, TaskStatus.VERIFIED] },
        },
      }),
      this.prisma.ticket.count({ where: ticketWhere }),
      this.prisma.ticket.count({
        where: {
          ...ticketWhere,
          status: { notIn: [TicketStatus.CLOSED, TicketStatus.RESOLVED] },
        },
      }),
      this.prisma.ticket.count({
        where: { ...ticketWhere, slaViolated: true },
      }),
      this.prisma.maintenanceLog.count({
        where: {
          status: 'SCHEDULED',
          scheduledAt: {
            gte: now,
            lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
          },
        },
      }),
    ]);

    // Team workload
    let teamWorkload: DashboardKpi['teamWorkload'] = [];

    if (teamId) {
      const members = await this.prisma.teamMember.findMany({
        where: { teamId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              ownedTasks: {
                where: {
                  status: { in: [TaskStatus.IN_PROGRESS, TaskStatus.PLANNED, TaskStatus.WAITING] },
                },
                select: { estimatedHours: true },
              },
            },
          },
        },
      });

      teamWorkload = members.map((m) => {
        const totalHours = m.user.ownedTasks.reduce(
          (sum, t) => sum + (Number(t.estimatedHours) || 0),
          0,
        );
        const weeklyCapacity = 40; // hours per week
        const workloadPercent = Math.min(Math.round((totalHours / weeklyCapacity) * 100), 100);

        return {
          userId: m.user.id,
          userName: m.user.name,
          activeTasks: m.user.ownedTasks.length,
          workloadPercent,
        };
      });
    }

    return {
      totalTasks,
      completedTasks,
      overdueTasks,
      blockedTasks,
      criticalTasks,
      totalTickets,
      openTickets,
      slaViolations,
      upcomingMaintenance,
      teamWorkload,
    };
  }

  async getUpcoming(params: { userId?: string; days?: number }) {
    const { userId, days = 7 } = params;
    const now = new Date();
    const endDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    const where: any = {
      dueDate: { gte: now, lte: endDate },
      status: { notIn: [TaskStatus.COMPLETED, TaskStatus.VERIFIED] },
    };

    if (userId) {
      where.ownerId = userId;
    }

    const tasks = await this.prisma.task.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
      orderBy: { dueDate: 'asc' },
    });

    // Group by day
    const grouped: Record<string, typeof tasks> = {};

    for (const task of tasks) {
      if (task.dueDate) {
        const dayKey = task.dueDate.toISOString().split('T')[0];
        if (!grouped[dayKey]) {
          grouped[dayKey] = [];
        }
        grouped[dayKey].push(task);
      }
    }

    return grouped;
  }

  async getCalendarEvents(params: { year: number; month: number; teamId?: string }) {
    const { year, month, teamId } = params;

    // Calculate month range
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    // Extend to include previous and next month partial weeks
    const calendarStart = new Date(startDate);
    calendarStart.setDate(calendarStart.getDate() - calendarStart.getDay());
    const calendarEnd = new Date(endDate);
    calendarEnd.setDate(calendarEnd.getDate() + (6 - calendarEnd.getDay()));

    const taskWhere: any = {
      dueDate: { gte: calendarStart, lte: calendarEnd },
    };

    const ticketWhere: any = {
      slaDeadline: { gte: calendarStart, lte: calendarEnd },
    };

    const maintenanceWhere: any = {
      scheduledAt: { gte: calendarStart, lte: calendarEnd },
    };

    if (teamId) {
      taskWhere.teamId = teamId;
      ticketWhere.teamId = teamId;
    }

    const [tasks, tickets, maintenanceLogs] = await Promise.all([
      this.prisma.task.findMany({
        where: taskWhere,
        include: {
          owner: { select: { id: true, name: true } },
        },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.ticket.findMany({
        where: ticketWhere,
        include: {
          assignee: { select: { id: true, name: true } },
        },
        orderBy: { slaDeadline: 'asc' },
      }),
      this.prisma.maintenanceLog.findMany({
        where: maintenanceWhere,
        include: {
          asset: { select: { id: true, name: true } },
        },
        orderBy: { scheduledAt: 'asc' },
      }),
    ]);

    // Transform to calendar events
    const events: Array<{
      id: string;
      type: 'task' | 'ticket' | 'maintenance';
      title: string;
      date: string;
      priority: string;
      status: string;
      owner?: string;
    }> = [];

    for (const task of tasks) {
      if (task.dueDate) {
        events.push({
          id: task.id,
          type: 'task',
          title: task.title,
          date: task.dueDate.toISOString().split('T')[0],
          priority: task.priority,
          status: task.status,
          owner: task.owner?.name,
        });
      }
    }

    for (const ticket of tickets) {
      if (ticket.slaDeadline) {
        events.push({
          id: ticket.id,
          type: 'ticket',
          title: ticket.title,
          date: ticket.slaDeadline.toISOString().split('T')[0],
          priority: ticket.priority,
          status: ticket.status,
          owner: ticket.assignee?.name,
        });
      }
    }

    for (const log of maintenanceLogs) {
      events.push({
        id: log.id,
        type: 'maintenance',
        title: `Manutenzione: ${log.asset.name}`,
        date: log.scheduledAt.toISOString().split('T')[0],
        priority: 'P2_HIGH',
        status: log.status,
      });
    }

    // Group by date
    const eventsByDate: Record<string, typeof events> = {};
    for (const event of events) {
      if (!eventsByDate[event.date]) {
        eventsByDate[event.date] = [];
      }
      eventsByDate[event.date].push(event);
    }

    return {
      year,
      month,
      events: eventsByDate,
    };
  }
}
