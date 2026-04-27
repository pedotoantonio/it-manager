import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '../api/client';
import type { Task, TaskStatus } from '../types';
import {
  ArrowLeft,
  Clock,
  User,
  Users,
  Calendar,
  CheckSquare,
  MessageSquare,
  History,
  AlertTriangle,
  Edit2,
  Plus,
  Check,
} from 'lucide-react';

const statusLabels: Record<TaskStatus, string> = {
  BACKLOG: 'Backlog',
  PLANNED: 'Pianificato',
  IN_PROGRESS: 'In Corso',
  WAITING: 'In Attesa',
  BLOCKED: 'Bloccato',
  COMPLETED: 'Completato',
  VERIFIED: 'Verificato',
};

export default function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [newComment, setNewComment] = useState('');
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [showProgressUpdate, setShowProgressUpdate] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressComment, setProgressComment] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['task', id],
    queryFn: () => tasksApi.getById(id!),
    enabled: !!id,
  });

  const updateProgressMutation = useMutation({
    mutationFn: (data: { progressPercent: number; comment?: string }) =>
      tasksApi.updateProgress(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', id] });
      setShowProgressUpdate(false);
      setProgressComment('');
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: (content: string) => tasksApi.addComment(id!, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', id] });
      setNewComment('');
    },
  });

  const addChecklistMutation = useMutation({
    mutationFn: (item: string) => tasksApi.addChecklistItem(id!, item),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', id] });
      setNewChecklistItem('');
    },
  });

  const toggleChecklistMutation = useMutation({
    mutationFn: (itemId: string) => tasksApi.toggleChecklistItem(id!, itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', id] });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-gray-200 rounded animate-pulse" />
        <div className="card h-64 animate-pulse" />
      </div>
    );
  }

  if (error || !data?.data) {
    return (
      <div className="text-center py-12">
        <AlertTriangle size={48} className="mx-auto mb-4 text-red-500" />
        <p className="text-gray-600">Task non trovato</p>
        <button onClick={() => navigate('/tasks')} className="btn btn-primary mt-4">
          Torna ai task
        </button>
      </div>
    );
  }

  const task: Task = data.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/tasks')}
          className="p-2 rounded-lg hover:bg-gray-100"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{task.title}</h1>
          <div className="flex items-center gap-3 mt-1">
            <span
              className={`badge ${
                task.priority === 'P1_CRITICAL'
                  ? 'badge-critical'
                  : task.priority === 'P2_HIGH'
                  ? 'badge-high'
                  : task.priority === 'P3_MEDIUM'
                  ? 'badge-medium'
                  : 'badge-low'
              }`}
            >
              {task.priority.split('_')[0]}
            </span>
            <span className="text-gray-500">{statusLabels[task.status]}</span>
          </div>
        </div>
        <button className="btn btn-secondary flex items-center gap-2">
          <Edit2 size={16} />
          <span>Modifica</span>
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Progress Update */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Avanzamento</h2>
              <button
                onClick={() => {
                  setProgress(task.progressPercent);
                  setShowProgressUpdate(!showProgressUpdate);
                }}
                className="btn btn-secondary text-sm"
              >
                Aggiorna
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex-1 h-4 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-500 rounded-full transition-all"
                  style={{ width: `${task.progressPercent}%` }}
                />
              </div>
              <span className="text-2xl font-bold text-gray-900">{task.progressPercent}%</span>
            </div>

            {showProgressUpdate && (
              <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nuovo avanzamento: {progress}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={progress}
                    onChange={(e) => setProgress(parseInt(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Commento (opzionale)
                  </label>
                  <textarea
                    value={progressComment}
                    onChange={(e) => setProgressComment(e.target.value)}
                    className="input"
                    rows={2}
                    placeholder="Descrivi i progressi..."
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      updateProgressMutation.mutate({
                        progressPercent: progress,
                        comment: progressComment || undefined,
                      })
                    }
                    disabled={updateProgressMutation.isPending}
                    className="btn btn-primary"
                  >
                    {updateProgressMutation.isPending ? 'Salvataggio...' : 'Salva'}
                  </button>
                  <button
                    onClick={() => setShowProgressUpdate(false)}
                    className="btn btn-secondary"
                  >
                    Annulla
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {task.description && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3">Descrizione</h2>
              <p className="text-gray-700 whitespace-pre-wrap">{task.description}</p>
            </div>
          )}

          {/* Checklist */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <CheckSquare size={20} />
                Checklist
              </h2>
            </div>

            <div className="space-y-2">
              {task.checklist?.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-2 rounded hover:bg-gray-50"
                >
                  <button
                    onClick={() => toggleChecklistMutation.mutate(item.id)}
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                      item.completed
                        ? 'bg-primary-500 border-primary-500'
                        : 'border-gray-300'
                    }`}
                  >
                    {item.completed && <Check size={14} className="text-white" />}
                  </button>
                  <span className={item.completed ? 'text-gray-400 line-through' : ''}>
                    {item.item}
                  </span>
                </div>
              ))}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newChecklistItem.trim()) {
                    addChecklistMutation.mutate(newChecklistItem.trim());
                  }
                }}
                className="flex gap-2 mt-3"
              >
                <input
                  type="text"
                  value={newChecklistItem}
                  onChange={(e) => setNewChecklistItem(e.target.value)}
                  placeholder="Aggiungi elemento..."
                  className="input flex-1"
                />
                <button type="submit" className="btn btn-primary">
                  <Plus size={18} />
                </button>
              </form>
            </div>
          </div>

          {/* Comments */}
          <div className="card">
            <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
              <MessageSquare size={20} />
              Commenti
            </h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newComment.trim()) {
                  addCommentMutation.mutate(newComment.trim());
                }
              }}
              className="mb-4"
            >
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Scrivi un commento..."
                className="input mb-2"
                rows={2}
              />
              <button
                type="submit"
                disabled={!newComment.trim() || addCommentMutation.isPending}
                className="btn btn-primary"
              >
                {addCommentMutation.isPending ? 'Invio...' : 'Invia'}
              </button>
            </form>

            <div className="space-y-4">
              {task.comments?.map((comment) => (
                <div key={comment.id} className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-gray-900">{comment.user.name}</span>
                    <span className="text-sm text-gray-500">
                      {new Date(comment.createdAt).toLocaleString('it-IT')}
                    </span>
                  </div>
                  <p className="text-gray-700">{comment.content}</p>
                </div>
              ))}
              {(!task.comments || task.comments.length === 0) && (
                <p className="text-gray-500 text-center py-4">Nessun commento</p>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Details */}
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Dettagli</h2>
            <dl className="space-y-4">
              <div>
                <dt className="text-sm text-gray-500 flex items-center gap-2">
                  <User size={16} />
                  Assegnatario
                </dt>
                <dd className="font-medium">{task.owner?.name || 'Non assegnato'}</dd>
              </div>

              {task.team && (
                <div>
                  <dt className="text-sm text-gray-500 flex items-center gap-2">
                    <Users size={16} />
                    Team
                  </dt>
                  <dd className="font-medium">{task.team.name}</dd>
                </div>
              )}

              {task.dueDate && (
                <div>
                  <dt className="text-sm text-gray-500 flex items-center gap-2">
                    <Calendar size={16} />
                    Scadenza
                  </dt>
                  <dd className="font-medium">
                    {new Date(task.dueDate).toLocaleDateString('it-IT', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                  </dd>
                </div>
              )}

              {task.estimatedHours && (
                <div>
                  <dt className="text-sm text-gray-500 flex items-center gap-2">
                    <Clock size={16} />
                    Effort
                  </dt>
                  <dd className="font-medium">
                    {task.trackedHours || 0}h / {task.estimatedHours}h
                  </dd>
                </div>
              )}

              {task.category && (
                <div>
                  <dt className="text-sm text-gray-500">Categoria</dt>
                  <dd className="font-medium">{task.category}</dd>
                </div>
              )}

              {task.tags && task.tags.length > 0 && (
                <div>
                  <dt className="text-sm text-gray-500 mb-1">Tag</dt>
                  <dd className="flex flex-wrap gap-1">
                    {task.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 bg-gray-100 rounded text-sm"
                      >
                        {tag}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Blocked info */}
          {task.status === 'BLOCKED' && task.blockedReason && (
            <div className="card bg-red-50 border-red-200">
              <h2 className="text-lg font-semibold text-red-800 flex items-center gap-2 mb-2">
                <AlertTriangle size={20} />
                Bloccato
              </h2>
              <p className="text-red-700">{task.blockedReason}</p>
            </div>
          )}

          {/* History preview */}
          <div className="card">
            <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
              <History size={20} />
              Cronologia
            </h2>
            <div className="space-y-3">
              {task.history?.slice(0, 5).map((entry: any) => (
                <div key={entry.id} className="text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{entry.user.name}</span>
                    <span className="text-gray-500">
                      {new Date(entry.createdAt).toLocaleDateString('it-IT')}
                    </span>
                  </div>
                  {entry.comment && (
                    <p className="text-gray-600 mt-1">{entry.comment}</p>
                  )}
                </div>
              ))}
              {(!task.history || task.history.length === 0) && (
                <p className="text-gray-500 text-sm">Nessuna modifica registrata</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
