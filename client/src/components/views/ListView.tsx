import { Link } from 'react-router-dom';
import type { Task, TaskPriority, TaskStatus } from '../../types';
import { Clock, CheckCircle2, Pencil, Trash2, AlertCircle } from 'lucide-react';

interface ListViewProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  isLoading?: boolean;
}

const statusLabels: Record<TaskStatus, string> = {
  BACKLOG: 'Backlog',
  PLANNED: 'Pianificato',
  IN_PROGRESS: 'In Corso',
  WAITING: 'In Attesa',
  BLOCKED: 'Bloccato',
  COMPLETED: 'Completato',
  VERIFIED: 'Verificato',
};

const statusColors: Record<TaskStatus, string> = {
  BACKLOG: 'bg-gray-100 text-gray-700',
  PLANNED: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-indigo-100 text-indigo-700',
  WAITING: 'bg-yellow-100 text-yellow-700',
  BLOCKED: 'bg-red-100 text-red-700',
  COMPLETED: 'bg-green-100 text-green-700',
  VERIFIED: 'bg-emerald-100 text-emerald-700',
};

const priorityColors: Record<TaskPriority, string> = {
  P1_CRITICAL: 'bg-red-100 text-red-700 border-red-200',
  P2_HIGH: 'bg-orange-100 text-orange-700 border-orange-200',
  P3_MEDIUM: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  P4_LOW: 'bg-green-100 text-green-700 border-green-200',
};

export default function ListView({ tasks, onTaskClick, onEditTask, onDeleteTask, isLoading }: ListViewProps) {
  const isOverdue = (task: Task) => {
    if (!task.dueDate) return false;
    return new Date(task.dueDate) < new Date() && task.status !== 'COMPLETED' && task.status !== 'VERIFIED';
  };

  if (isLoading) {
    return (
      <div className="card p-0 overflow-hidden">
        <div className="p-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="card p-0 overflow-hidden">
        <div className="p-12 text-center text-gray-500">
          <CheckCircle2 size={48} className="mx-auto mb-4 text-gray-300" />
          <p>Nessun task trovato</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-0 overflow-hidden">
      {/* Table Header */}
      <div className="hidden md:grid md:grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b text-xs font-medium text-gray-500 uppercase tracking-wider">
        <div className="col-span-4">Task</div>
        <div className="col-span-1 text-center">Priorita</div>
        <div className="col-span-1 text-center">Stato</div>
        <div className="col-span-2 text-center">Progresso</div>
        <div className="col-span-2">Scadenza</div>
        <div className="col-span-2 text-right">Azioni</div>
      </div>

      {/* Task Rows */}
      <div className="divide-y divide-gray-100">
        {tasks.map((task) => (
          <div
            key={task.id}
            className={`p-4 hover:bg-gray-50 transition-colors ${isOverdue(task) ? 'bg-red-50/50' : ''}`}
          >
            <div className="md:grid md:grid-cols-12 gap-4 items-center">
              {/* Task Info */}
              <div className="col-span-4 mb-3 md:mb-0">
                <div
                  onClick={() => onTaskClick(task)}
                  className="cursor-pointer"
                >
                  <div className="flex items-center gap-2 mb-1">
                    {task.isAtRisk && (
                      <AlertCircle size={14} className="text-orange-500" />
                    )}
                    <h3 className="font-medium text-gray-900 hover:text-primary-600 transition-colors">
                      {task.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-gray-500">
                    <span>{task.owner?.name || 'Non assegnato'}</span>
                    {task.team && (
                      <>
                        <span className="text-gray-300">|</span>
                        <span>{task.team.name}</span>
                      </>
                    )}
                    {task.category && (
                      <>
                        <span className="text-gray-300">|</span>
                        <span className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{task.category}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Priority */}
              <div className="col-span-1 text-center mb-2 md:mb-0">
                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${priorityColors[task.priority]}`}>
                  {task.priority.split('_')[0]}
                </span>
              </div>

              {/* Status */}
              <div className="col-span-1 text-center mb-2 md:mb-0">
                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${statusColors[task.status]}`}>
                  {statusLabels[task.status]}
                </span>
              </div>

              {/* Progress */}
              <div className="col-span-2 mb-2 md:mb-0">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-500 rounded-full transition-all"
                      style={{ width: `${task.progressPercent}%` }}
                    />
                  </div>
                  <span className="text-sm text-gray-600 w-10 text-right">{task.progressPercent}%</span>
                </div>
                {task.estimatedHours && (
                  <p className="text-xs text-gray-500 mt-1 text-center">
                    {task.trackedHours || 0}h / {task.estimatedHours}h
                  </p>
                )}
              </div>

              {/* Due Date */}
              <div className="col-span-2 mb-2 md:mb-0">
                {task.dueDate ? (
                  <span className={`flex items-center gap-1 text-sm ${isOverdue(task) ? 'text-red-600 font-medium' : 'text-gray-500'}`}>
                    <Clock size={14} />
                    {new Date(task.dueDate).toLocaleDateString('it-IT', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                    {isOverdue(task) && <span className="text-xs">(scaduto)</span>}
                  </span>
                ) : (
                  <span className="text-sm text-gray-400">-</span>
                )}
              </div>

              {/* Actions */}
              <div className="col-span-2 flex items-center justify-end gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditTask(task);
                  }}
                  className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 hover:text-primary-600 transition-colors"
                  title="Modifica"
                >
                  <Pencil size={16} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteTask(task);
                  }}
                  className="p-2 hover:bg-red-100 rounded-lg text-gray-500 hover:text-red-600 transition-colors"
                  title="Elimina"
                >
                  <Trash2 size={16} />
                </button>
                <Link
                  to={`/tasks/${task.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-sm text-primary-600 hover:text-primary-700 font-medium ml-2"
                >
                  Dettagli →
                </Link>
              </div>
            </div>

            {/* Blocked reason inline */}
            {task.status === 'BLOCKED' && task.blockedReason && (
              <div className="mt-2 p-2 bg-red-50 rounded text-sm text-red-700">
                <strong>Bloccato:</strong> {task.blockedReason}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
