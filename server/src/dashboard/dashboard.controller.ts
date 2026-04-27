import { Controller, Get, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('priority-inbox')
  @ApiOperation({ summary: 'Get priority inbox items' })
  @ApiQuery({ name: 'teamId', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'filter',
    required: false,
    enum: ['all', 'critical', 'overdue', 'blocked', 'sla_risk'],
  })
  getPriorityInbox(
    @CurrentUser('id') userId: string,
    @Query('teamId') teamId?: string,
    @Query('limit') limit?: string,
    @Query('filter') filter?: 'all' | 'critical' | 'overdue' | 'blocked' | 'sla_risk',
  ) {
    return this.dashboardService.getPriorityInbox({
      userId,
      teamId,
      limit: limit ? parseInt(limit, 10) : undefined,
      filter,
    });
  }

  @Get('kpi')
  @ApiOperation({ summary: 'Get dashboard KPIs' })
  @ApiQuery({ name: 'teamId', required: false })
  getKpi(@CurrentUser('id') userId: string, @Query('teamId') teamId?: string) {
    return this.dashboardService.getKpi({ userId, teamId });
  }

  @Get('upcoming')
  @ApiOperation({ summary: 'Get upcoming tasks grouped by day' })
  @ApiQuery({ name: 'days', required: false, type: Number })
  getUpcoming(@CurrentUser('id') userId: string, @Query('days') days?: string) {
    return this.dashboardService.getUpcoming({
      userId,
      days: days ? parseInt(days, 10) : undefined,
    });
  }

  @Get('calendar')
  @ApiOperation({ summary: 'Get calendar events for a month' })
  @ApiQuery({ name: 'year', required: true, type: Number })
  @ApiQuery({ name: 'month', required: true, type: Number })
  @ApiQuery({ name: 'teamId', required: false })
  getCalendar(
    @Query('year') year: string,
    @Query('month') month: string,
    @Query('teamId') teamId?: string,
  ) {
    return this.dashboardService.getCalendarEvents({
      year: parseInt(year, 10),
      month: parseInt(month, 10),
      teamId,
    });
  }
}
