import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../database/prisma.service';
import { TelegramService } from './telegram.service';
import { TaskStatus } from '@prisma/client';

@Injectable()
export class DigestService {
  private readonly logger = new Logger(DigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  // Run daily at 08:30
  @Cron('30 8 * * *', { timeZone: 'Europe/Rome' })
  async sendDailyDigest() {
    this.logger.log('Starting daily digest...');

    const users = await this.prisma.user.findMany({
      where: {
        telegramChatId: { not: null },
        isActive: true,
      },
      include: {
        teamMemberships: true,
      },
    });

    for (const user of users) {
      try {
        await this.sendDigestToUser(user.id, user.telegramChatId!, 'daily');
      } catch (error) {
        this.logger.error(`Failed to send digest to user ${user.id}: ${error}`);
      }
    }

    this.logger.log(`Daily digest sent to ${users.length} users`);
  }

  // Run weekly on Monday at 09:00
  @Cron('0 9 * * 1', { timeZone: 'Europe/Rome' })
  async sendWeeklyDigest() {
    this.logger.log('Starting weekly digest...');

    const users = await this.prisma.user.findMany({
      where: {
        telegramChatId: { not: null },
        isActive: true,
      },
    });

    for (const user of users) {
      try {
        await this.sendDigestToUser(user.id, user.telegramChatId!, 'weekly');
      } catch (error) {
        this.logger.error(`Failed to send weekly digest to user ${user.id}: ${error}`);
      }
    }
  }

  // Run monthly on 1st at 09:00
  @Cron('0 9 1 * *', { timeZone: 'Europe/Rome' })
  async sendMonthlyDigest() {
    this.logger.log('Starting monthly digest...');

    const users = await this.prisma.user.findMany({
      where: {
        telegramChatId: { not: null },
        isActive: true,
      },
    });

    for (const user of users) {
      try {
        await this.sendDigestToUser(user.id, user.telegramChatId!, 'monthly');
      } catch (error) {
        this.logger.error(`Failed to send monthly digest to user ${user.id}: ${error}`);
      }
    }

    this.logger.log(`Monthly digest sent to ${users.length} users`);
  }

  async sendDigestToUser(userId: string, chatId: string, type: 'daily' | 'weekly' | 'monthly') {
    const now = new Date();
    const imminentHours = type === 'daily' ? 48 : type === 'weekly' ? 168 : 720;
    const endDate = new Date(now.getTime() + imminentHours * 60 * 60 * 1000);

    // Get tasks for this user
    const tasks = await this.prisma.task.findMany({
      where: {
        OR: [
          { ownerId: userId },
          { collaborators: { some: { userId } } },
        ],
        status: { notIn: [TaskStatus.COMPLETED, TaskStatus.VERIFIED] },
        dueDate: { lte: endDate },
      },
      include: {
        owner: { select: { name: true } },
      },
      orderBy: { priorityScore: 'desc' },
      take: 15,
    });

    const criticalCount = tasks.filter(
      (t) => t.priority === 'P1_CRITICAL' || t.priority === 'P2_HIGH',
    ).length;

    const overdueCount = tasks.filter((t) => t.dueDate && t.dueDate < now).length;

    const blockedCount = tasks.filter((t) => t.status === TaskStatus.BLOCKED).length;

    const items = tasks.map((task) => ({
      priority: task.priority,
      title: task.title,
      owner: task.owner?.name || 'Non assegnato',
      dueDate: task.dueDate
        ? task.dueDate.toLocaleDateString('it-IT', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Nessuna scadenza',
      progress: task.progressPercent,
      type: 'task' as const,
    }));

    const message = this.telegram.formatDigestMessage({
      date: now.toLocaleDateString('it-IT', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
      criticalCount,
      overdueCount,
      blockedCount,
      items,
    });

    await this.telegram.sendMessage(chatId, message);

    // Update last sent timestamp
    await this.prisma.digestPreference.upsert({
      where: { userId },
      update: {
        [`last${type.charAt(0).toUpperCase() + type.slice(1)}Sent`]: now,
      },
      create: {
        userId,
        [`last${type.charAt(0).toUpperCase() + type.slice(1)}Sent`]: now,
      },
    });
  }

  async sendManualDigest(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user?.telegramChatId) {
      throw new Error('User has no Telegram linked');
    }

    await this.sendDigestToUser(userId, user.telegramChatId, 'daily');
    return { message: 'Digest sent successfully' };
  }
}
