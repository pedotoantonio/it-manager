import { useMemo, useState, useRef } from 'react';
import { format, differenceInDays, addDays, startOfWeek, eachDayOfInterval, isSameDay, eachWeekOfInterval } from 'date-fns';
import { it } from 'date-fns/locale';
import type { Task, TaskPriority, TaskStatus } from '../../types';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';

interface GanttViewProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onEditTask?: (task: Task) => void;
}

const priorityColors: Record<TaskPriority, string> = {
  P1_CRITICAL: '#dc2626',
  P2_HIGH: '#ea580c',
  P3_MEDIUM: '#ca8a04',
  P4_LOW: '#16a34a',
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

const statusLabels: Record<TaskStatus, string> = {
  BACKLOG: 'Backlog',
  PLANNED: 'Pianificato',
  IN_PROGRESS: 'In Corso',
  WAITING: 'In Attesa',
  BLOCKED: 'Bloccato',
  COMPLETED: 'Completato',
  VERIFIED: 'Verificato',
};

type ZoomLevel = 'day' | 'week' | 'month';

export default function GanttView({ tasks, onTaskClick, onEditTask }: GanttViewProps) {
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>('week');
  const [viewStart, setViewStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Calculate view range based on zoom level
  const viewRange = useMemo(() => {
    let end: Date;
    switch (zoomLevel) {
      case 'day':
        end = addDays(viewStart, 14); // 2 weeks
        break;
      case 'week':
        end = addDays(viewStart, 42); // 6 weeks
        break;
      case 'month':
        end = addDays(viewStart, 90); // 3 months
        break;
    }
    return { start: viewStart, end };
  }, [viewStart, zoomLevel]);

  // Generate columns based on zoom level
  const columns = useMemo(() => {
    switch (zoomLevel) {
      case 'day':
        return eachDayOfInterval(viewRange).map(date => ({
          date,
          label: format(date, 'd', { locale: it }),
          subLabel: format(date, 'EEE', { locale: it }),
          width: 40,
        }));
      case 'week':
        return eachDayOfInterval(viewRange).map(date => ({
          date,
          label: format(date, 'd', { locale: it }),
          subLabel: format(date, 'EEE', { locale: it }),
          width: 30,
        }));
      case 'month':
        return eachWeekOfInterval(viewRange, { weekStartsOn: 1 }).map(weekStart => ({
          date: weekStart,
          label: `W${format(weekStart, 'w', { locale: it })}`,
          subLabel: format(weekStart, 'd MMM', { locale: it }),
          width: 60,
        }));
    }
  }, [viewRange, zoomLevel]);

  // Sort and filter tasks with dates
  const sortedTasks = useMemo(() => {
    return tasks
      .filter(t => t.startDate || t.dueDate)
      .sort((a, b) => {
        const aDate = a.startDate || a.dueDate || '';
        const bDate = b.startDate || b.dueDate || '';
        return new Date(aDate).getTime() - new Date(bDate).getTime();
      });
  }, [tasks]);

  // Group overlapping tasks to detect conflicts
  const taskRows = useMemo(() => {
    const rows: Task[][] = [];

    sortedTasks.forEach(task => {
      const taskStart = task.startDate ? new Date(task.startDate) : task.dueDate ? new Date(task.dueDate) : null;
      const taskEnd = task.dueDate ? new Date(task.dueDate) : taskStart;

      if (!taskStart || !taskEnd) return;

      // Find first row where task fits
      let placed = false;
      for (const row of rows) {
        const lastTask = row[row.length - 1];
        const lastEnd = lastTask.dueDate ? new Date(lastTask.dueDate) :
          lastTask.startDate ? new Date(lastTask.startDate) : null;

        if (lastEnd && taskStart > lastEnd) {
          row.push(task);
          placed = true;
          break;
        }
      }

      if (!placed) {
        rows.push([task]);
      }
    });

    return rows.flat();
  }, [sortedTasks]);

  const navigate = (direction: 'prev' | 'next') => {
    const days = zoomLevel === 'day' ? 7 : zoomLevel === 'week' ? 14 : 30;
    setViewStart(prev => addDays(prev, direction === 'next' ? days : -days));
  };

  const goToToday = () => {
    setViewStart(startOfWeek(new Date(), { weekStartsOn: 1 }));
  };

  const getTaskPosition = (task: Task) => {
    const taskStart = task.startDate ? new Date(task.startDate) : task.dueDate ? new Date(task.dueDate) : null;
    const taskEnd = task.dueDate ? new Date(task.dueDate) : taskStart;

    if (!taskStart || !taskEnd) return null;

    const totalDays = differenceInDays(viewRange.end, viewRange.start);
    const startOffset = Math.max(0, differenceInDays(taskStart, viewRange.start));
    const duration = Math.max(1, differenceInDays(taskEnd, taskStart) + 1);

    const colWidth = columns[0]?.width || 30;
    const left = (startOffset / totalDays) * (columns.length * colWidth);
    const width = Math.max(20, (duration / totalDays) * (columns.length * colWidth));

    return { left, width };
  };

  // Check if task overlaps with another
  const getOverlappingTasks = (task: Task) => {
    const taskStart = task.startDate ? new Date(task.startDate) : task.dueDate ? new Date(task.dueDate) : null;
    const taskEnd = task.dueDate ? new Date(task.dueDate) : taskStart;

    if (!taskStart || !taskEnd) return [];

    return sortedTasks.filter(t => {
      if (t.id === task.id) return false;

      const tStart = t.startDate ? new Date(t.startDate) : t.dueDate ? new Date(t.dueDate) : null;
      const tEnd = t.dueDate ? new Date(t.dueDate) : tStart;

      if (!tStart || !tEnd) return false;

      return (taskStart <= tEnd && taskEnd >= tStart);
    });
  };

  const colWidth = columns[0]?.width || 30;
  const totalWidth = columns.length * colWidth;

  return (
    <div className="gantt-view">
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4 p-3 bg-gray-50 rounded-lg">
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('prev')}
            className="p-2 hover:bg-gray-200 rounded-lg"
            title="Precedente"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            onClick={goToToday}
            className="px-3 py-1.5 text-sm font-medium bg-white border rounded-lg hover:bg-gray-50"
          >
            Oggi
          </button>
          <button
            onClick={() => navigate('next')}
            className="p-2 hover:bg-gray-200 rounded-lg"
            title="Successivo"
          >
            <ChevronRight size={20} />
          </button>
          <span className="ml-2 text-sm font-medium text-gray-700">
            {format(viewRange.start, 'd MMM yyyy', { locale: it })} - {format(viewRange.end, 'd MMM yyyy', { locale: it })}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">Zoom:</span>
          <div className="flex items-center border rounded-lg overflow-hidden">
            <button
              onClick={() => setZoomLevel('day')}
              className={`px-3 py-1.5 text-sm font-medium ${zoomLevel === 'day' ? 'bg-primary-500 text-white' : 'bg-white hover:bg-gray-50'}`}
            >
              Giorno
            </button>
            <button
              onClick={() => setZoomLevel('week')}
              className={`px-3 py-1.5 text-sm font-medium border-x ${zoomLevel === 'week' ? 'bg-primary-500 text-white' : 'bg-white hover:bg-gray-50'}`}
            >
              Settimana
            </button>
            <button
              onClick={() => setZoomLevel('month')}
              className={`px-3 py-1.5 text-sm font-medium ${zoomLevel === 'month' ? 'bg-primary-500 text-white' : 'bg-white hover:bg-gray-50'}`}
            >
              Mese
            </button>
          </div>
        </div>
      </div>

      {/* Gantt Chart */}
      <div className="border rounded-lg overflow-hidden bg-white">
        <div className="flex">
          {/* Task names column */}
          <div className="w-64 flex-shrink-0 border-r bg-gray-50">
            {/* Header */}
            <div className="h-16 border-b px-3 flex items-center">
              <span className="font-medium text-gray-700">Task</span>
            </div>

            {/* Task rows */}
            {taskRows.map((task) => {
              const overlapping = getOverlappingTasks(task);
              const hasConflict = overlapping.length > 0;

              return (
                <div
                  key={task.id}
                  onClick={() => onTaskClick(task)}
                  className={`h-12 border-b px-3 flex items-center gap-2 cursor-pointer hover:bg-gray-100 ${hasConflict ? 'bg-red-50' : ''}`}
                >
                  <div
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: priorityColors[task.priority] }}
                    title={task.priority}
                  />
                  <span className="text-sm truncate flex-1" title={task.title}>
                    {task.title}
                  </span>
                  {hasConflict && (
                    <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded" title={`Sovrapposto con: ${overlapping.map(t => t.title).join(', ')}`}>
                      !
                    </span>
                  )}
                  {onEditTask && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditTask(task);
                      }}
                      className="p-1 hover:bg-gray-200 rounded text-gray-400 hover:text-gray-600 flex-shrink-0"
                      title="Modifica task"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                </div>
              );
            })}

            {taskRows.length === 0 && (
              <div className="h-24 flex items-center justify-center text-gray-500 text-sm">
                Nessun task con date
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="flex-1 overflow-x-auto" ref={scrollContainerRef}>
            <div style={{ minWidth: totalWidth }}>
              {/* Header with dates */}
              <div className="h-16 border-b flex">
                {columns.map((col, i) => {
                  const isToday = isSameDay(col.date, new Date());
                  return (
                    <div
                      key={i}
                      className={`flex-shrink-0 border-r text-center ${isToday ? 'bg-primary-50' : ''}`}
                      style={{ width: col.width }}
                    >
                      <div className="text-xs text-gray-500 mt-1">{col.subLabel}</div>
                      <div className={`text-sm font-medium ${isToday ? 'text-primary-600' : 'text-gray-700'}`}>
                        {col.label}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Task bars */}
              {taskRows.map((task) => {
                const pos = getTaskPosition(task);
                const overlapping = getOverlappingTasks(task);
                const hasConflict = overlapping.length > 0;

                return (
                  <div key={task.id} className="h-12 border-b relative flex">
                    {/* Grid lines */}
                    {columns.map((col, i) => {
                      const isToday = isSameDay(col.date, new Date());
                      return (
                        <div
                          key={i}
                          className={`flex-shrink-0 border-r ${isToday ? 'bg-primary-50/50' : ''}`}
                          style={{ width: col.width }}
                        />
                      );
                    })}

                    {/* Task bar */}
                    {pos && (
                      <div
                        onClick={() => onTaskClick(task)}
                        className={`absolute top-2 h-8 rounded cursor-pointer transition-all hover:shadow-md ${hasConflict ? 'ring-2 ring-red-400' : ''}`}
                        style={{
                          left: pos.left,
                          width: pos.width,
                          backgroundColor: statusColors[task.status],
                        }}
                        title={`${task.title} (${statusLabels[task.status]}) - ${task.progressPercent}%`}
                      >
                        {/* Progress bar */}
                        <div
                          className="h-full rounded opacity-30 bg-white"
                          style={{ width: `${100 - task.progressPercent}%`, marginLeft: 'auto' }}
                        />

                        {/* Label */}
                        {pos.width > 60 && (
                          <span className="absolute inset-0 flex items-center px-2 text-xs text-white font-medium truncate">
                            {task.progressPercent}%
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
        <h4 className="text-sm font-medium text-gray-700 mb-3">Legenda</h4>
        <div className="flex flex-wrap gap-6">
          <div>
            <p className="text-xs text-gray-500 mb-2">Stato:</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(statusColors).map(([key, color]) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-white border"
                >
                  <span className="w-3 h-3 rounded" style={{ backgroundColor: color }} />
                  {statusLabels[key as TaskStatus]}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-2">Priorita (indicatore):</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(priorityColors).map(([key, color]) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-white border"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                  {key.split('_')[0]}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-2">Conflitti:</p>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-red-50 text-red-700 border border-red-200">
              <span className="w-3 h-3 rounded border-2 border-red-400" />
              Task sovrapposti
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
