import { Controller, Get, Post, Body, Patch, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MaintenanceService } from './maintenance.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { MaintenanceStatus } from '@prisma/client';

@ApiTags('maintenance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly maintenanceService: MaintenanceService) {}

  @Post('plans')
  @Roles('ADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Create maintenance plan' })
  createPlan(@Body() data: any) {
    return this.maintenanceService.createPlan(data);
  }

  @Get('plans')
  @ApiOperation({ summary: 'Get all maintenance plans' })
  findAllPlans() {
    return this.maintenanceService.findAllPlans();
  }

  @Post('logs')
  @Roles('ADMIN', 'MANAGER', 'TECHNICIAN')
  @ApiOperation({ summary: 'Create maintenance log' })
  createLog(@Body() data: any) {
    return this.maintenanceService.createLog(data);
  }

  @Get('logs')
  @ApiOperation({ summary: 'Get maintenance logs' })
  findAllLogs(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('status') status?: MaintenanceStatus,
    @Query('assetId') assetId?: string,
  ) {
    const where: any = {};
    if (status) where.status = status;
    if (assetId) where.assetId = assetId;

    return this.maintenanceService.findAllLogs({
      skip: skip ? parseInt(skip, 10) : undefined,
      take: take ? parseInt(take, 10) : undefined,
      where,
    });
  }

  @Get('upcoming')
  @ApiOperation({ summary: 'Get upcoming maintenance' })
  getUpcoming(@Query('days') days?: string) {
    return this.maintenanceService.getUpcoming(days ? parseInt(days, 10) : 7);
  }

  @Patch('logs/:id/status')
  @Roles('ADMIN', 'MANAGER', 'TECHNICIAN')
  @ApiOperation({ summary: 'Update maintenance log status' })
  updateLogStatus(
    @Param('id') id: string,
    @Body('status') status: MaintenanceStatus,
    @Body('result') result?: string,
  ) {
    return this.maintenanceService.updateLogStatus(id, status, result);
  }
}
