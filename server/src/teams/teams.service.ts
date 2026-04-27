import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { AddMemberDto } from './dto/add-member.dto';

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createTeamDto: CreateTeamDto) {
    return this.prisma.team.create({
      data: createTeamDto,
      include: {
        manager: {
          select: { id: true, name: true, email: true },
        },
        parentTeam: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async findAll() {
    return this.prisma.team.findMany({
      include: {
        manager: {
          select: { id: true, name: true, email: true },
        },
        parentTeam: {
          select: { id: true, name: true },
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, role: true },
            },
          },
        },
        _count: {
          select: { members: true, tasks: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        manager: {
          select: { id: true, name: true, email: true },
        },
        parentTeam: {
          select: { id: true, name: true },
        },
        childTeams: {
          select: { id: true, name: true },
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, role: true },
            },
          },
        },
        _count: {
          select: { members: true, tasks: true, tickets: true },
        },
      },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    return team;
  }

  async update(id: string, updateTeamDto: UpdateTeamDto) {
    const team = await this.prisma.team.findUnique({ where: { id } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    return this.prisma.team.update({
      where: { id },
      data: updateTeamDto,
      include: {
        manager: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  async delete(id: string) {
    const team = await this.prisma.team.findUnique({ where: { id } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    await this.prisma.team.delete({ where: { id } });

    return { message: 'Team deleted successfully' };
  }

  async addMember(teamId: string, addMemberDto: AddMemberDto) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: addMemberDto.userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const existing = await this.prisma.teamMember.findUnique({
      where: {
        userId_teamId: {
          userId: addMemberDto.userId,
          teamId,
        },
      },
    });

    if (existing) {
      throw new ConflictException('User is already a member of this team');
    }

    return this.prisma.teamMember.create({
      data: {
        userId: addMemberDto.userId,
        teamId,
        role: addMemberDto.role || 'member',
      },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
        team: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async removeMember(teamId: string, userId: string) {
    const membership = await this.prisma.teamMember.findUnique({
      where: {
        userId_teamId: {
          userId,
          teamId,
        },
      },
    });

    if (!membership) {
      throw new NotFoundException('User is not a member of this team');
    }

    await this.prisma.teamMember.delete({
      where: {
        userId_teamId: {
          userId,
          teamId,
        },
      },
    });

    return { message: 'Member removed successfully' };
  }

  async getTeamMembers(teamId: string) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    return this.prisma.teamMember.findMany({
      where: { teamId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
      },
    });
  }

  async getTeamWorkload(teamId: string) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    const members = await this.prisma.teamMember.findMany({
      where: { teamId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            ownedTasks: {
              where: {
                status: { in: ['IN_PROGRESS', 'PLANNED', 'WAITING'] },
              },
              select: {
                id: true,
                estimatedHours: true,
                trackedHours: true,
              },
            },
          },
        },
      },
    });

    return members.map((m) => ({
      userId: m.user.id,
      userName: m.user.name,
      activeTasks: m.user.ownedTasks.length,
      estimatedHours: m.user.ownedTasks.reduce(
        (sum, t) => sum + (Number(t.estimatedHours) || 0),
        0,
      ),
      trackedHours: m.user.ownedTasks.reduce(
        (sum, t) => sum + (Number(t.trackedHours) || 0),
        0,
      ),
    }));
  }
}
