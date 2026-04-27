export type TaskStatus =
  | 'BACKLOG'
  | 'PLANNED'
  | 'IN_PROGRESS'
  | 'WAITING'
  | 'BLOCKED'
  | 'COMPLETED'
  | 'VERIFIED';

export type TaskPriority = 'P1_CRITICAL' | 'P2_HIGH' | 'P3_MEDIUM' | 'P4_LOW';

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive?: boolean;
  teamMemberships?: { team: Team }[];
}

export interface Team {
  id: string;
  name: string;
  description?: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  progressPercent: number;
  dueDate?: string;
  startDate?: string;
  owner?: User;
  team?: Team;
  blockedReason?: string;
  estimatedHours?: number;
  trackedHours?: number;
  priorityScore?: number;
  riskLevel?: string;
  isAtRisk?: boolean;
  category?: string;
  tags?: string[];
  checklist?: ChecklistItem[];
  comments?: Comment[];
  subtasks?: Task[];
  history?: TaskHistory[];
}

export interface TaskHistory {
  id: string;
  changes: Record<string, { from: any; to: any }>;
  comment?: string;
  createdAt: string;
  user: User;
}

export interface ChecklistItem {
  id: string;
  item: string;
  completed: boolean;
  completedAt?: string;
}

export interface Comment {
  id: string;
  content: string;
  createdAt: string;
  user: User;
}

export interface PriorityInboxItem {
  id: string;
  type: 'task' | 'ticket' | 'maintenance';
  title: string;
  status: string;
  priority: string;
  progressPercent: number;
  dueDate?: string;
  owner?: User;
  team?: Team;
  priorityScore: number;
  riskLevel: string;
  isOverdue: boolean;
  isBlocked: boolean;
  blockedReason?: string;
  hoursUntilDue?: number;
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

export type TicketStatus =
  | 'NEW'
  | 'ASSIGNED'
  | 'IN_ANALYSIS'
  | 'IN_PROGRESS'
  | 'WAITING_USER'
  | 'RESOLVED'
  | 'CLOSED';

export interface Ticket {
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TaskPriority;
  category?: string;
  progressPercent: number;
  slaDeadline?: string;
  slaViolated: boolean;
  resolution?: string;
  resolvedAt?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
  requester: User;
  assignee?: User;
  team?: Team;
  sla?: {
    id: string;
    name: string;
    responseMinutes: number;
    resolutionHours: number;
  };
  comments?: TicketComment[];
  priorityScore?: number;
}

export interface TicketComment {
  id: string;
  content: string;
  isInternal: boolean;
  createdAt: string;
  user: User;
}

export type AssetType = 'SERVER' | 'NETWORK' | 'ENDPOINT' | 'APPLICATION' | 'LICENSE' | 'CERTIFICATE';
export type AssetCriticality = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'FAILED';

export interface Asset {
  id: string;
  name: string;
  description?: string;
  type: AssetType;
  criticality: AssetCriticality;
  serialNumber?: string;
  location?: string;
  vendor?: string;
  purchaseDate?: string;
  warrantyEnd?: string;
  contractEnd?: string;
  expiryDate?: string;
  ownerTeam?: Team;
  lastMaintenance?: string;
  nextMaintenance?: string;
  isActive: boolean;
  createdAt: string;
  _count?: { maintenanceLogs: number };
}

export interface MaintenancePlan {
  id: string;
  name: string;
  description?: string;
  assetFilter: any;
  schedule: any;
  template: any;
  isActive: boolean;
}

export interface MaintenanceLog {
  id: string;
  assetId: string;
  planId?: string;
  status: MaintenanceStatus;
  scheduledAt: string;
  startedAt?: string;
  completedAt?: string;
  windowStart?: string;
  windowEnd?: string;
  executedBy?: string;
  result?: string;
  notes?: string;
  progressPercent: number;
  asset: { id: string; name: string; type?: AssetType; criticality?: AssetCriticality };
  plan?: { id: string; name: string };
}
