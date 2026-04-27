import { useMemo } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import type { Task, TaskPriority, TaskStatus } from '../../types';
import { Clock, AlertCircle, User, Pencil } from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface KanbanViewProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onEditTask?: (task: Task) => void;
  onStatusChange: (taskId: string, newStatus: TaskStatus) => void;
}

const statusColumns: { id: TaskStatus; label: string; color: string; bgColor: string }[] = [
  { id: 'BACKLOG', label: 'Backlog', color: '#6b7280', bgColor: '#f3f4f6' },
  { id: 'PLANNED', label: 'Pianificato', color: '#3b82f6', bgColor: '#eff6ff' },
  { id: 'IN_PROGRESS', label: 'In Corso', color: '#6366f1', bgColor: '#eef2ff' },
  { id: 'WAITING', label: 'In Attesa', color: '#f59e0b', bgColor: '#fffbeb' },
  { id: 'BLOCKED', label: 'Bloccato', color: '#ef4444', bgColor: '#fef2f2' },
  { id: 'COMPLETED', label: 'Completato', color: '#22c55e', bgColor: '#f0fdf4' },
  { id: 'VERIFIED', label: 'Verificato', color: '#10b981', bgColor: '#ecfdf5' },
];

const priorityColors: Record<TaskPriority, { bg: string; text: string; border: string }> = {
  P1_CRITICAL: { bg: '#fef2f2', text: '#dc2626', border: '#fecaca' },
  P2_HIGH: { bg: '#fff7ed', text: '#ea580c', border: '#fed7aa' },
  P3_MEDIUM: { bg: '#fefce8', text: '#ca8a04', border: '#fef08a' },
  P4_LOW: { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
};

export default function KanbanView({ tasks, onTaskClick, onEditTask, onStatusChange }: KanbanViewProps) {
  // Group tasks by status
  const tasksByStatus = useMemo(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      BACKLOG: [],
      PLANNED: [],
      IN_PROGRESS: [],
      WAITING: [],
      BLOCKED: [],
      COMPLETED: [],
      VERIFIED: [],
    };

    tasks.forEach(task => {
      if (grouped[task.status]) {
        grouped[task.status].push(task);
      }
    });

    // Sort each column by priority
    Object.keys(grouped).forEach(status => {
      grouped[status as TaskStatus].sort((a, b) => {
        const priorityOrder: Record<TaskPriority, number> = {
          P1_CRITICAL: 0,
          P2_HIGH: 1,
          P3_MEDIUM: 2,
          P4_LOW: 3,
        };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
    });

    return grouped;
  }, [tasks]);

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const taskId = result.draggableId;
    const newStatus = result.destination.droppableId as TaskStatus;

    // Only update if status actually changed
    if (result.source.droppableId !== newStatus) {
      onStatusChange(taskId, newStatus);
    }
  };

  const isOverdue = (task: Task) => {
    if (!task.dueDate) return false;
    return new Date(task.dueDate) < new Date() && task.status !== 'COMPLETED' && task.status !== 'VERIFIED';
  };

  return (
    <div className="kanban-view">
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {statusColumns.map(column => (
            <div
              key={column.id}
              className="flex-shrink-0 w-72"
            >
              {/* Column Header */}
              <div
                className="flex items-center justify-between p-3 rounded-t-lg border-b-2"
                style={{ backgroundColor: column.bgColor, borderBottomColor: column.color }}
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: column.color }}
                  />
                  <span className="font-medium text-gray-800">{column.label}</span>
                </div>
                <span
                  className="text-sm font-medium px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: column.color, color: 'white' }}
                >
                  {tasksByStatus[column.id].length}
                </span>
              </div>

              {/* Column Content */}
              <Droppable droppableId={column.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`min-h-[400px] p-2 rounded-b-lg border border-t-0 transition-colors ${snapshot.isDraggingOver ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-gray-200'
                      }`}
                  >
                    {tasksByStatus[column.id].map((task, index) => (
                      <Draggable key={task.id} draggableId={task.id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            onClick={() => onTaskClick(task)}
                            className={`mb-2 p-3 bg-white rounded-lg border shadow-sm cursor-pointer transition-all ${snapshot.isDragging
                                ? 'shadow-lg ring-2 ring-primary-300 rotate-2'
                                : 'hover:shadow-md hover:border-gray-300'
                              } ${isOverdue(task) ? 'border-l-4 border-l-red-500' : ''}`}
                          >
                            {/* Priority Badge + Edit Button */}
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="text-xs font-medium px-1.5 py-0.5 rounded"
                                  style={{
                                    backgroundColor: priorityColors[task.priority].bg,
                                    color: priorityColors[task.priority].text,
                                    border: `1px solid ${priorityColors[task.priority].border}`,
                                  }}
                                >
                                  {task.priority.split('_')[0]}
                                </span>
                              {task.isAtRisk && (
                                <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded flex items-center gap-1">
                                  <AlertCircle size={10} />
                                  A rischio
                                </span>
                              )}
                              {task.status === 'BLOCKED' && task.blockedReason && (
                                <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded">
                                  Bloccato
                                </span>
                              )}
                              </div>
                              {onEditTask && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditTask(task);
                                  }}
                                  className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-600"
                                  title="Modifica task"
                                >
                                  <Pencil size={14} />
                                </button>
                              )}
                            </div>

                            {/* Title */}
                            <h4 className="font-medium text-gray-900 text-sm mb-2 line-clamp-2">
                              {task.title}
                            </h4>

                            {/* Progress Bar */}
                            {task.progressPercent > 0 && (
                              <div className="mb-2">
                                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                  <span>Progresso</span>
                                  <span>{task.progressPercent}%</span>
                                </div>
                                <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all"
                                    style={{
                                      width: `${task.progressPercent}%`,
                                      backgroundColor: column.color,
                                    }}
                                  />
                                </div>
                              </div>
                            )}

                            {/* Blocked Reason */}
                            {task.status === 'BLOCKED' && task.blockedReason && (
                              <div className="mb-2 p-2 bg-red-50 rounded text-xs text-red-700">
                                <strong>Motivo:</strong> {task.blockedReason}
                              </div>
                            )}

                            {/* Meta Info */}
                            <div className="flex items-center gap-3 text-xs text-gray-500">
                              {task.owner && (
                                <span className="flex items-center gap-1">
                                  <User size={12} />
                                  {task.owner.name.split(' ')[0]}
                                </span>
                              )}
                              {task.dueDate && (
                                <span className={`flex items-center gap-1 ${isOverdue(task) ? 'text-red-600 font-medium' : ''}`}>
                                  <Clock size={12} />
                                  {format(new Date(task.dueDate), 'd MMM', { locale: it })}
                                </span>
                              )}
                              {task.estimatedHours && (
                                <span>
                                  {task.trackedHours || 0}h/{task.estimatedHours}h
                                </span>
                              )}
                            </div>

                            {/* Category */}
                            {task.category && (
                              <div className="mt-2">
                                <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                                  {task.category}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}

                    {tasksByStatus[column.id].length === 0 && (
                      <div className="flex items-center justify-center h-24 text-gray-400 text-sm">
                        Nessun task
                      </div>
                    )}
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      {/* Legend */}
      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
        <h4 className="text-sm font-medium text-gray-700 mb-3">Legenda</h4>
        <div className="flex flex-wrap gap-4">
          <div>
            <p className="text-xs text-gray-500 mb-2">Priorita:</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(priorityColors).map(([key, colors]) => (
                <span
                  key={key}
                  className="inline-flex items-center px-2 py-1 rounded text-xs font-medium"
                  style={{ backgroundColor: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}
                >
                  {key.split('_')[0]} - {key.split('_')[1]}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-2">Indicatori:</p>
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-red-50 border-l-4 border-l-red-500">
                Task in ritardo
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-orange-100 text-orange-700">
                <AlertCircle size={10} />
                A rischio
              </span>
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Trascina i task tra le colonne per cambiare lo stato
        </p>
      </div>
    </div>
  );
}
