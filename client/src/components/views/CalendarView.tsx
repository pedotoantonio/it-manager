import { useMemo, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import type { Task, TaskPriority, TaskStatus } from '../../types';
import { Pencil } from 'lucide-react';

interface CalendarViewProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onEditTask?: (task: Task) => void;
  onDateClick?: (date: Date) => void;
}

const priorityColors: Record<TaskPriority, { bg: string; border: string; text: string }> = {
  P1_CRITICAL: { bg: '#fef2f2', border: '#dc2626', text: '#991b1b' },
  P2_HIGH: { bg: '#fff7ed', border: '#ea580c', text: '#9a3412' },
  P3_MEDIUM: { bg: '#fefce8', border: '#ca8a04', text: '#854d0e' },
  P4_LOW: { bg: '#f0fdf4', border: '#16a34a', text: '#166534' },
};

const statusColors: Record<TaskStatus, string> = {
  BACKLOG: '#9ca3af',
  PLANNED: '#3b82f6',
  IN_PROGRESS: '#6366f1',
  WAITING: '#f59e0b',
  BLOCKED: '#ef4444',
  COMPLETED: '#22c55e',
  VERIFIED: '#10b981',
};

export default function CalendarView({ tasks, onTaskClick, onEditTask, onDateClick }: CalendarViewProps) {
  const [currentView, setCurrentView] = useState<'dayGridMonth' | 'timeGridWeek' | 'timeGridDay' | 'listWeek'>('dayGridMonth');

  const events = useMemo(() => {
    return tasks.map((task) => {
      const colors = priorityColors[task.priority];
      const statusColor = statusColors[task.status];

      // Determine event dates
      const start = task.startDate ? new Date(task.startDate) : task.dueDate ? new Date(task.dueDate) : null;
      const end = task.dueDate ? new Date(task.dueDate) : null;

      if (!start && !end) return null;

      return {
        id: task.id,
        title: `${task.priority.split('_')[0]} | ${task.title}`,
        start: start || end,
        end: end || start,
        allDay: true,
        backgroundColor: colors.bg,
        borderColor: statusColor,
        textColor: colors.text,
        extendedProps: {
          task,
          status: task.status,
          priority: task.priority,
          progress: task.progressPercent,
          owner: task.owner?.name,
        },
      };
    }).filter(Boolean);
  }, [tasks]);

  const handleEventClick = (info: any) => {
    const task = info.event.extendedProps.task;
    if (task) {
      onTaskClick(task);
    }
  };

  const handleDateClick = (info: any) => {
    if (onDateClick) {
      onDateClick(info.date);
    }
  };

  const renderEventContent = (eventInfo: any) => {
    const { task, progress, owner, status } = eventInfo.event.extendedProps;
    const isListView = currentView === 'listWeek';

    if (isListView) {
      return (
        <div className="flex items-center gap-3 py-1">
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium`}
            style={{
              backgroundColor: priorityColors[task.priority as TaskPriority].bg,
              color: priorityColors[task.priority as TaskPriority].text
            }}>
            {task.priority.split('_')[0]}
          </span>
          <span className="font-medium">{task.title}</span>
          <div className="flex-1" />
          <div className="flex items-center gap-2">
            {owner && <span className="text-xs text-gray-500">{owner}</span>}
            <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${progress}%`,
                  backgroundColor: statusColors[status as TaskStatus]
                }}
              />
            </div>
            <span className="text-xs text-gray-600 w-8">{progress}%</span>
            {onEditTask && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEditTask(task);
                }}
                className="p-1 hover:bg-gray-200 rounded text-gray-400 hover:text-gray-600"
                title="Modifica task"
              >
                <Pencil size={14} />
              </button>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="overflow-hidden px-1 py-0.5">
        <div className="flex items-center gap-1">
          <div
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: statusColors[status as TaskStatus] }}
          />
          <span className="text-xs truncate font-medium">{task.title}</span>
        </div>
        {progress > 0 && (
          <div className="mt-0.5 w-full h-1 bg-gray-200/50 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${progress}%`,
                backgroundColor: statusColors[status as TaskStatus]
              }}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="calendar-view">
      <style>{`
        .calendar-view .fc {
          font-family: inherit;
        }
        .calendar-view .fc-toolbar-title {
          font-size: 1.25rem !important;
          font-weight: 600;
        }
        .calendar-view .fc-button {
          background-color: #f3f4f6 !important;
          border-color: #e5e7eb !important;
          color: #374151 !important;
          font-weight: 500 !important;
          padding: 0.375rem 0.75rem !important;
        }
        .calendar-view .fc-button:hover {
          background-color: #e5e7eb !important;
        }
        .calendar-view .fc-button-active {
          background-color: #4f46e5 !important;
          border-color: #4f46e5 !important;
          color: white !important;
        }
        .calendar-view .fc-event {
          cursor: pointer;
          border-width: 2px;
          border-left-width: 4px;
        }
        .calendar-view .fc-event:hover {
          opacity: 0.9;
          transform: translateY(-1px);
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .calendar-view .fc-daygrid-event {
          margin: 1px 2px;
          border-radius: 4px;
        }
        .calendar-view .fc-day-today {
          background-color: #eef2ff !important;
        }
        .calendar-view .fc-list-event:hover td {
          background-color: #f9fafb;
        }
        .calendar-view .fc-list-event-title {
          width: 100%;
        }
        .calendar-view .fc-col-header-cell {
          background-color: #f9fafb;
          font-weight: 600;
        }
      `}</style>

      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
        initialView={currentView}
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
        }}
        buttonText={{
          today: 'Oggi',
          month: 'Mese',
          week: 'Settimana',
          day: 'Giorno',
          list: 'Lista',
        }}
        locale="it"
        firstDay={1}
        events={events as any}
        eventClick={handleEventClick}
        dateClick={handleDateClick}
        eventContent={renderEventContent}
        height="auto"
        dayMaxEvents={4}
        moreLinkText={(n) => `+${n} altri`}
        noEventsText="Nessun task"
        viewDidMount={(view) => setCurrentView(view.view.type as any)}
      />

      {/* Legend */}
      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
        <h4 className="text-sm font-medium text-gray-700 mb-3">Legenda</h4>
        <div className="flex flex-wrap gap-4">
          <div>
            <p className="text-xs text-gray-500 mb-2">Priorita (sfondo):</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(priorityColors).map(([key, colors]) => (
                <span
                  key={key}
                  className="inline-flex items-center px-2 py-1 rounded text-xs font-medium"
                  style={{ backgroundColor: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}
                >
                  {key.split('_')[0]}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-2">Stato (bordo):</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(statusColors).slice(0, 4).map(([key, color]) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-white border"
                >
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                  {key.replace('_', ' ')}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
