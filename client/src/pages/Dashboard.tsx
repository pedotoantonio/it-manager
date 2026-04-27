import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../api/client';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Wrench,
  Users,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { PriorityInboxItem, DashboardKpi } from '../types';

const priorityColors: Record<string, string> = {
  P1_CRITICAL: 'badge-critical',
  P2_HIGH: 'badge-high',
  P3_MEDIUM: 'badge-medium',
  P4_LOW: 'badge-low',
};

const priorityLabels: Record<string, string> = {
  P1_CRITICAL: 'P1',
  P2_HIGH: 'P2',
  P3_MEDIUM: 'P3',
  P4_LOW: 'P4',
};

const typeIcons: Record<string, React.ReactNode> = {
  task: <CheckCircle2 size={16} className="text-blue-500" />,
  ticket: <AlertTriangle size={16} className="text-orange-500" />,
  maintenance: <Wrench size={16} className="text-purple-500" />,
};

function formatDueDate(dueDate?: string, hoursUntilDue?: number): string {
  if (!dueDate) return 'Nessuna scadenza';
  if (hoursUntilDue === undefined) return new Date(dueDate).toLocaleDateString('it-IT');

  if (hoursUntilDue < 0) return 'Scaduto';
  if (hoursUntilDue < 24) return `${Math.round(hoursUntilDue)}h`;
  if (hoursUntilDue < 168) return `${Math.round(hoursUntilDue / 24)}g`;
  return new Date(dueDate).toLocaleDateString('it-IT');
}

const monthNames = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre',
];

const dayNames = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

interface CalendarEvent {
  id: string;
  type: 'task' | 'ticket' | 'maintenance';
  title: string;
  date: string;
  priority: string;
  status: string;
  owner?: string;
}

export default function Dashboard() {
  const today = new Date();
  const [calendarDate, setCalendarDate] = useState({
    year: today.getFullYear(),
    month: today.getMonth() + 1,
  });

  const { data: inbox, isLoading: inboxLoading } = useQuery({
    queryKey: ['priority-inbox'],
    queryFn: () => dashboardApi.getPriorityInbox({ limit: 20 }),
  });

  const { data: kpi } = useQuery({
    queryKey: ['dashboard-kpi'],
    queryFn: () => dashboardApi.getKpi(),
  });

  const { data: calendarData } = useQuery({
    queryKey: ['calendar', calendarDate.year, calendarDate.month],
    queryFn: () => dashboardApi.getCalendar({ year: calendarDate.year, month: calendarDate.month }),
  });

  const items: PriorityInboxItem[] = inbox?.data || [];
  const kpiData: DashboardKpi | undefined = kpi?.data;
  const calendarEvents: Record<string, CalendarEvent[]> = calendarData?.data?.events || {};

  const goToPrevMonth = () => {
    setCalendarDate((prev) => {
      if (prev.month === 1) {
        return { year: prev.year - 1, month: 12 };
      }
      return { ...prev, month: prev.month - 1 };
    });
  };

  const goToNextMonth = () => {
    setCalendarDate((prev) => {
      if (prev.month === 12) {
        return { year: prev.year + 1, month: 1 };
      }
      return { ...prev, month: prev.month + 1 };
    });
  };

  const goToToday = () => {
    setCalendarDate({
      year: today.getFullYear(),
      month: today.getMonth() + 1,
    });
  };

  // Generate calendar days
  const generateCalendarDays = () => {
    const firstDay = new Date(calendarDate.year, calendarDate.month - 1, 1);
    const lastDay = new Date(calendarDate.year, calendarDate.month, 0);
    const startDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();

    const days: Array<{ date: Date; isCurrentMonth: boolean }> = [];

    // Previous month days
    const prevMonth = new Date(calendarDate.year, calendarDate.month - 1, 0);
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      days.push({
        date: new Date(prevMonth.getFullYear(), prevMonth.getMonth(), prevMonth.getDate() - i),
        isCurrentMonth: false,
      });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({
        date: new Date(calendarDate.year, calendarDate.month - 1, i),
        isCurrentMonth: true,
      });
    }

    // Next month days to complete the grid
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        date: new Date(calendarDate.year, calendarDate.month, i),
        isCurrentMonth: false,
      });
    }

    return days;
  };

  const calendarDays = generateCalendarDays();

  const getEventTypeColor = (type: string) => {
    switch (type) {
      case 'task':
        return 'bg-blue-500';
      case 'ticket':
        return 'bg-orange-500';
      case 'maintenance':
        return 'bg-purple-500';
      default:
        return 'bg-gray-500';
    }
  };

  const isToday = (date: Date) => {
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Panoramica delle attivita e priorita</p>
      </div>

      {/* KPI Cards */}
      {kpiData && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
          <div className="card">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <AlertTriangle size={20} className="text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{kpiData.criticalTasks}</p>
                <p className="text-sm text-gray-500">Critici</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Clock size={20} className="text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{kpiData.overdueTasks}</p>
                <p className="text-sm text-gray-500">In ritardo</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <XCircle size={20} className="text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{kpiData.blockedTasks}</p>
                <p className="text-sm text-gray-500">Bloccati</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle2 size={20} className="text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{kpiData.completedTasks}</p>
                <p className="text-sm text-gray-500">Completati</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Wrench size={20} className="text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{kpiData.upcomingMaintenance}</p>
                <p className="text-sm text-gray-500">Manutenzioni</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Priority Inbox */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Priority Inbox</h2>
              <Link to="/tasks" className="text-sm text-primary-600 hover:underline">
                Vedi tutti
              </Link>
            </div>

            {inboxLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <CheckCircle2 size={48} className="mx-auto mb-2 text-green-500" />
                <p>Nessuna attivita urgente!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item) => (
                  <Link
                    key={`${item.type}-${item.id}`}
                    to={item.type === 'task' ? `/tasks/${item.id}` : '#'}
                    className="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">{typeIcons[item.type]}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`badge ${priorityColors[item.priority]}`}>
                            {priorityLabels[item.priority]}
                          </span>
                          {item.isOverdue && (
                            <span className="badge bg-red-500 text-white">Scaduto</span>
                          )}
                          {item.isBlocked && (
                            <span className="badge bg-yellow-500 text-white">Bloccato</span>
                          )}
                        </div>
                        <h3 className="font-medium text-gray-900 truncate">{item.title}</h3>
                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                          <span>{item.owner?.name || 'Non assegnato'}</span>
                          <span>{formatDueDate(item.dueDate, item.hoursUntilDue)}</span>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary-500 rounded-full transition-all"
                              style={{ width: `${item.progressPercent}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-500">{item.progressPercent}%</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Team Workload */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Users size={20} className="text-gray-500" />
            <h2 className="text-lg font-semibold text-gray-900">Carico Team</h2>
          </div>

          {kpiData?.teamWorkload && kpiData.teamWorkload.length > 0 ? (
            <div className="space-y-4">
              {kpiData.teamWorkload.map((member) => (
                <div key={member.userId}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-gray-700">{member.userName}</span>
                    <span
                      className={`text-sm ${
                        member.workloadPercent > 85
                          ? 'text-red-600'
                          : member.workloadPercent > 60
                          ? 'text-yellow-600'
                          : 'text-green-600'
                      }`}
                    >
                      {member.workloadPercent}%
                    </span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        member.workloadPercent > 85
                          ? 'bg-red-500'
                          : member.workloadPercent > 60
                          ? 'bg-yellow-500'
                          : 'bg-green-500'
                      }`}
                      style={{ width: `${member.workloadPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{member.activeTasks} task attivi</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">Nessun dato di carico disponibile</p>
          )}
        </div>
      </div>

      {/* Calendar View */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar size={20} className="text-gray-500" />
            <h2 className="text-lg font-semibold text-gray-900">Calendario Attività</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={goToPrevMonth}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={goToToday}
              className="px-3 py-1 text-sm bg-primary-50 text-primary-700 rounded-lg hover:bg-primary-100"
            >
              Oggi
            </button>
            <span className="font-medium text-gray-900 min-w-[150px] text-center">
              {monthNames[calendarDate.month - 1]} {calendarDate.year}
            </span>
            <button
              onClick={goToNextMonth}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mb-4 text-sm">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-blue-500" />
            <span className="text-gray-600">Task</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-orange-500" />
            <span className="text-gray-600">Ticket</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-purple-500" />
            <span className="text-gray-600">Manutenzione</span>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="border rounded-lg overflow-hidden">
          {/* Day headers */}
          <div className="grid grid-cols-7 bg-gray-50 border-b">
            {dayNames.map((day) => (
              <div key={day} className="px-2 py-2 text-center text-sm font-medium text-gray-600">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar days */}
          <div className="grid grid-cols-7">
            {calendarDays.map((day, index) => {
              const dateKey = day.date.toISOString().split('T')[0];
              const dayEvents = calendarEvents[dateKey] || [];

              return (
                <div
                  key={index}
                  className={`min-h-[100px] border-b border-r p-1 ${
                    !day.isCurrentMonth ? 'bg-gray-50' : ''
                  } ${isToday(day.date) ? 'bg-primary-50' : ''}`}
                >
                  <div
                    className={`text-sm font-medium mb-1 ${
                      !day.isCurrentMonth
                        ? 'text-gray-400'
                        : isToday(day.date)
                        ? 'text-primary-700'
                        : 'text-gray-700'
                    }`}
                  >
                    {day.date.getDate()}
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((event) => (
                      <Link
                        key={`${event.type}-${event.id}`}
                        to={
                          event.type === 'task'
                            ? `/tasks/${event.id}`
                            : event.type === 'ticket'
                            ? `/tickets/${event.id}`
                            : '#'
                        }
                        className={`block text-xs p-1 rounded truncate text-white ${getEventTypeColor(
                          event.type
                        )} hover:opacity-80`}
                        title={event.title}
                      >
                        {event.title}
                      </Link>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-xs text-gray-500 pl-1">
                        +{dayEvents.length - 3} altri
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
