import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AssetsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.AssetCreateInput) {
    return this.prisma.asset.create({
      data,
      include: { ownerTeam: { select: { id: true, name: true } } },
    });
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    where?: Prisma.AssetWhereInput;
  }) {
    const { skip, take, where } = params;

    const [assets, total] = await Promise.all([
      this.prisma.asset.findMany({
        skip,
        take,
        where,
        orderBy: { name: 'asc' },
        include: {
          ownerTeam: { select: { id: true, name: true } },
          _count: { select: { maintenanceLogs: true } },
        },
      }),
      this.prisma.asset.count({ where }),
    ]);

    return { assets, total };
  }

  async findById(id: string) {
    const asset = await this.prisma.asset.findUnique({
      where: { id },
      include: {
        ownerTeam: { select: { id: true, name: true } },
        maintenanceLogs: {
          orderBy: { scheduledAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!asset) {
      throw new NotFoundException('Asset not found');
    }

    return asset;
  }

  async update(id: string, data: Prisma.AssetUpdateInput) {
    return this.prisma.asset.update({
      where: { id },
      data,
      include: { ownerTeam: { select: { id: true, name: true } } },
    });
  }

  async delete(id: string) {
    await this.prisma.asset.delete({ where: { id } });
    return { message: 'Asset deleted successfully' };
  }

  async getExpiringAssets(days: number = 30) {
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);

    return this.prisma.asset.findMany({
      where: {
        expiryDate: { lte: endDate },
        isActive: true,
      },
      include: { ownerTeam: { select: { id: true, name: true } } },
      orderBy: { expiryDate: 'asc' },
    });
  }
}
