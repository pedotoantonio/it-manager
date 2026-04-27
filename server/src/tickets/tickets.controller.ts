import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { TicketsService } from './tickets.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { TicketStatus, TaskPriority } from '@prisma/client';

@ApiTags('tickets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new ticket' })
  create(
    @Body()
    data: {
      title: string;
      description: string;
      priority?: TaskPriority;
      category?: string;
      teamId?: string;
    },
    @CurrentUser('id') userId: string,
  ) {
    return this.ticketsService.create({
      ...data,
      requesterId: userId,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all tickets with filters' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'status', required: false, enum: TicketStatus })
  @ApiQuery({ name: 'priority', required: false, enum: TaskPriority })
  @ApiQuery({ name: 'assigneeId', required: false })
  @ApiQuery({ name: 'category', required: false })
  findAll(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('search') search?: string,
    @Query('status') status?: TicketStatus,
    @Query('priority') priority?: TaskPriority,
    @Query('assigneeId') assigneeId?: string,
    @Query('category') category?: string,
  ) {
    return this.ticketsService.findAll({
      skip: skip ? parseInt(skip, 10) : undefined,
      take: take ? parseInt(take, 10) : undefined,
      search,
      status,
      priority,
      assigneeId,
      category,
    });
  }

  @Get('my')
  @ApiOperation({ summary: 'Get my tickets (created or assigned)' })
  findMyTickets(
    @CurrentUser('id') userId: string,
    @Query('type') type?: 'created' | 'assigned',
  ) {
    if (type === 'created') {
      return this.ticketsService.findAll({ requesterId: userId });
    } else if (type === 'assigned') {
      return this.ticketsService.findAll({ assigneeId: userId });
    }
    return this.ticketsService.findAll({
      // Return both created and assigned
    });
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Get ticket statistics' })
  getStatistics() {
    return this.ticketsService.getStatistics();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get ticket by ID' })
  findOne(@Param('id') id: string) {
    return this.ticketsService.findById(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update ticket' })
  update(
    @Param('id') id: string,
    @Body()
    data: {
      title?: string;
      description?: string;
      priority?: TaskPriority;
      category?: string;
      resolution?: string;
    },
  ) {
    return this.ticketsService.update(id, data);
  }

  @Patch(':id/assign')
  @ApiOperation({ summary: 'Assign ticket to user' })
  assign(
    @Param('id') id: string,
    @Body('assigneeId') assigneeId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.ticketsService.assign(id, assigneeId, userId);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update ticket status' })
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: TicketStatus; resolution?: string },
    @CurrentUser('id') userId: string,
  ) {
    return this.ticketsService.updateStatus(id, body.status, userId, body.resolution);
  }

  @Patch(':id/progress')
  @ApiOperation({ summary: 'Update ticket progress' })
  updateProgress(
    @Param('id') id: string,
    @Body('progressPercent') progressPercent: number,
    @CurrentUser('id') userId: string,
  ) {
    return this.ticketsService.updateProgress(id, progressPercent, userId);
  }

  @Get(':id/comments')
  @ApiOperation({ summary: 'Get ticket comments' })
  getComments(
    @Param('id') id: string,
    @Query('includeInternal') includeInternal?: string,
  ) {
    return this.ticketsService.getComments(id, includeInternal === 'true');
  }

  @Post(':id/comments')
  @ApiOperation({ summary: 'Add comment to ticket' })
  addComment(
    @Param('id') id: string,
    @Body() body: { content: string; isInternal?: boolean },
    @CurrentUser('id') userId: string,
  ) {
    return this.ticketsService.addComment(id, userId, body.content, body.isInternal);
  }

  @Post(':id/link-task')
  @ApiOperation({ summary: 'Link ticket to task' })
  linkToTask(@Param('id') id: string, @Body('taskId') taskId: string) {
    return this.ticketsService.linkToTask(id, taskId);
  }

  @Delete(':id/link-task/:taskId')
  @ApiOperation({ summary: 'Unlink ticket from task' })
  unlinkFromTask(@Param('id') id: string, @Param('taskId') taskId: string) {
    return this.ticketsService.unlinkFromTask(id, taskId);
  }
}
