import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { NotificationChannel, NotificationStatus, Prisma } from '@prisma/client';
import { TelegramService } from './telegram.service';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  async create(data: {
    userId: string;
    type: string;
    channel: NotificationChannel;
    title: string;
    content: string;
    data?: any;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        channel: data.channel,
        title: data.title,
        content: data.content,
        data: data.data,
      },
    });

    // Send via appropriate channel
    if (data.channel === NotificationChannel.TELEGRAM) {
      const user = await this.prisma.user.findUnique({
        where: { id: data.userId },
      });

      if (user?.telegramChatId) {
        const sent = await this.telegram.sendMessage(
          user.telegramChatId,
          `<b>${data.title}</b>\n\n${data.content}`,
        );

        await this.prisma.notification.update({
          where: { id: notification.id },
          data: {
            status: sent ? NotificationStatus.SENT : NotificationStatus.FAILED,
            sentAt: sent ? new Date() : null,
          },
        });
      }
    }

    return notification;
  }

  async findByUser(userId: string, params: { skip?: number; take?: number; unreadOnly?: boolean }) {
    const { skip, take, unreadOnly } = params;

    const where: Prisma.NotificationWhereInput = { userId };
    if (unreadOnly) {
      where.readAt = null;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    ]);

    return { notifications, total, unreadCount };
  }

  async markAsRead(id: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}
