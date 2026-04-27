import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { tasksApi } from '../api/client';
import type { Task, TaskStatus, TaskPriority } from '../types';
import {
  Plus,
  Search,
  List,
  Calendar,
  BarChart3,
  Columns3,
  Filter,
  X,
  RefreshCw,
} from 'lucide-react';
import NewTaskModal from '../components/NewTaskModal';
import TaskEditModal from '../components/TaskEditModal';
import ListView from '../components/views/ListView';
import CalendarView from '../components/views/CalendarView';
import GanttView from '../components/views/GanttView';
import KanbanView from '../components/views/KanbanView';

type ViewMode = 'list' | 'calendar' | 'gantt' | 'kanban';

const statusLabels: Record<TaskStatus, string> = {
  BACKLOG: 'Backlog',
  PLANNED: 'Pianificato',
  IN_PROGRESS: 'In Corso',
  WAITING: 'In Attesa',
  BLOCKED: 'Bloccato',
  COMPLETED: 'Completato',
  VERIFIED: 'Verificato',
};

const viewModes: { id: ViewMode; label: string; icon: React.ReactNode; description: string }[] = [
  { id: 'list', label: 'Lista', icon: <List size={18} />, description: 'Vista tabellare classica' },
  { id: 'calendar', label: 'Calendario', icon: <Calendar size={18} />, description: 'Vista calendario mensile/settimanale' },
  { id: 'gantt', label: 'Timeline', icon: <BarChart3 size={18} />, description: 'Diagramma di Gantt per visualizzare sovrapposizioni' },
  { id: 'kanban', label: 'Kanban', icon: <Columns3 size={18} />, description: 'Board con drag & drop per stati' },
];

export default function Tasks() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['tasks', search, statusFilter, priorityFilter],
    queryFn: () =>
      tasksApi.getAll({
        search: search || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        take: 200, // Fetch more for calendar/gantt views
      }),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      tasksApi.update(taskId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (taskId: string) => tasksApi.delete(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setDeletingTask(null);
    },
  });

  const tasks: Task[] = data?.data?.tasks || [];

  const handleTaskClick = (task: Task) => {
    navigate(`/tasks/${task.id}`);
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
  };

  const handleDeleteTask = (task: Task) => {
    setDeletingTask(task);
  };

  const handleStatusChange = (taskId: string, newStatus: TaskStatus) => {
    updateStatusMutation.mutate({ taskId, status: newStatus });
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPriorityFilter('');
  };

  const hasActiveFilters = search || statusFilter || priorityFilter;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Task</h1>
          <p className="text-gray-500">
            {tasks.length} task{tasks.length !== 1 ? 's' : ''} totali
            {hasActiveFilters && ' (filtrati)'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-2 hover:bg-gray-100 rounded-lg text-gray-500"
            title="Aggiorna"
          >
            <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={() => setShowNewTaskModal(true)}
            className="btn btn-primary flex items-center gap-2"
          >
            <Plus size={18} />
            <span>Nuovo Task</span>
          </button>
        </div>
      </div>

      {/* View Mode Switcher */}
      <div className="card p-2">
        <div className="flex flex-wrap items-center gap-2">
          {viewModes.map((mode) => (
            <button
              key={mode.id}
              onClick={() => setViewMode(mode.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === mode.id
                  ? 'bg-primary-500 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              title={mode.description}
            >
              {mode.icon}
              <span className="hidden sm:inline">{mode.label}</span>
            </button>
          ))}

          <div className="flex-1" />

          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${showFilters || hasActiveFilters
                ? 'bg-primary-100 text-primary-700'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            <Filter size={16} />
            <span>Filtri</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-primary-500" />
            )}
          </button>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t">
            <div className="flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-medium text-gray-500 mb-1">Cerca</label>
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cerca task..."
                    className="input pl-9 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="w-40">
                <label className="block text-xs font-medium text-gray-500 mb-1">Stato</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
                  className="input py-2 text-sm"
                >
                  <option value="">Tutti</option>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-40">
                <label className="block text-xs font-medium text-gray-500 mb-1">Priorita</label>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
                  className="input py-2 text-sm"
                >
                  <option value="">Tutte</option>
                  <option value="P1_CRITICAL">P1 - Critico</option>
                  <option value="P2_HIGH">P2 - Alto</option>
                  <option value="P3_MEDIUM">P3 - Medio</option>
                  <option value="P4_LOW">P4 - Basso</option>
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="flex items-center gap-1 px-3 py-2 text-sm text-gray-500 hover:text-gray-700"
                >
                  <X size={14} />
                  Pulisci
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* View Content */}
      <div className="min-h-[500px]">
        {viewMode === 'list' && (
          <ListView
            tasks={tasks}
            onTaskClick={handleTaskClick}
            onEditTask={handleEditTask}
            onDeleteTask={handleDeleteTask}
            isLoading={isLoading}
          />
        )}

        {viewMode === 'calendar' && (
          <div className="card">
            <CalendarView
              tasks={tasks}
              onTaskClick={handleTaskClick}
              onEditTask={handleEditTask}
              onDateClick={() => {
                // Could open new task modal with date pre-filled
                setShowNewTaskModal(true);
              }}
            />
          </div>
        )}

        {viewMode === 'gantt' && (
          <div className="card">
            <GanttView
              tasks={tasks}
              onTaskClick={handleTaskClick}
              onEditTask={handleEditTask}
            />
          </div>
        )}

        {viewMode === 'kanban' && (
          <KanbanView
            tasks={tasks}
            onTaskClick={handleTaskClick}
            onEditTask={handleEditTask}
            onStatusChange={handleStatusChange}
          />
        )}
      </div>

      {/* New Task Modal */}
      {showNewTaskModal && (
        <NewTaskModal
          onClose={() => setShowNewTaskModal(false)}
          onSuccess={() => {
            setShowNewTaskModal(false);
            refetch();
          }}
        />
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <TaskEditModal
          task={editingTask}
          onClose={() => setEditingTask(null)}
          onSuccess={() => {
            setEditingTask(null);
            refetch();
          }}
          onDelete={() => {
            refetch();
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deletingTask && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 m-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Conferma eliminazione
            </h3>
            <p className="text-gray-600 mb-6">
              Sei sicuro di voler eliminare il task "<strong>{deletingTask.title}</strong>"?
              Questa azione non puo essere annullata.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeletingTask(null)}
                className="btn btn-secondary"
              >
                Annulla
              </button>
              <button
                onClick={() => deleteMutation.mutate(deletingTask.id)}
                disabled={deleteMutation.isPending}
                className="btn bg-red-600 hover:bg-red-700 text-white"
              >
                {deleteMutation.isPending ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
