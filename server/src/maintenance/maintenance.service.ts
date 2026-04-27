import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { MaintenanceStatus, Prisma } from '@prisma/client';

@Injectable()
export class MaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  async createPlan(data: Prisma.MaintenancePlanCreateInput) {
    return this.prisma.maintenancePlan.create({ data });
  }

  async findAllPlans() {
    return this.prisma.maintenancePlan.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async createLog(data: Prisma.MaintenanceLogCreateInput) {
    return this.prisma.maintenanceLog.create({
      data,
      include: {
        asset: { select: { id: true, name: true } },
        plan: { select: { id: true, name: true } },
      },
    });
  }

  async findAllLogs(params: {
    skip?: number;
    take?: number;
    where?: Prisma.MaintenanceLogWhereInput;
  }) {
    const { skip, take, where } = params;

    const [logs, total] = await Promise.all([
      this.prisma.maintenanceLog.findMany({
        skip,
        take,
        where,
        orderBy: { scheduledAt: 'desc' },
        include: {
          asset: { select: { id: true, name: true } },
          plan: { select: { id: true, name: true } },
        },
      }),
      this.prisma.maintenanceLog.count({ where }),
    ]);

    return { logs, total };
  }

  async getUpcoming(days: number = 7) {
    const now = new Date();
    const endDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    return this.prisma.maintenanceLog.findMany({
      where: {
        status: MaintenanceStatus.SCHEDULED,
        scheduledAt: { gte: now, lte: endDate },
      },
      include: {
        asset: { select: { id: true, name: true, type: true, criticality: true } },
        plan: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });
  }

  async updateLogStatus(id: string, status: MaintenanceStatus, result?: string) {
    const updateData: any = { status };

    if (status === MaintenanceStatus.IN_PROGRESS) {
      updateData.startedAt = new Date();
    }
    if (status === MaintenanceStatus.COMPLETED || status === MaintenanceStatus.FAILED) {
      updateData.completedAt = new Date();
      if (result) updateData.result = result;
    }

    const log = await this.prisma.maintenanceLog.update({
      where: { id },
      data: updateData,
      include: { asset: true },
    });

    // Update asset's last maintenance date
    if (status === MaintenanceStatus.COMPLETED) {
      await this.prisma.asset.update({
        where: { id: log.assetId },
        data: { lastMaintenance: new Date() },
      });
    }

    return log;
  }
}
