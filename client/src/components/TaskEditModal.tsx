import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tasksApi, teamsApi, usersApi } from '../api/client';
import type { Task, TaskPriority, TaskStatus } from '../types';
import { X, Trash2 } from 'lucide-react';

interface TaskEditModalProps {
  task: Task;
  onClose: () => void;
  onSuccess: () => void;
  onDelete?: () => void;
}

export default function TaskEditModal({ task, onClose, onSuccess, onDelete }: TaskEditModalProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [teamId, setTeamId] = useState(task.team?.id || '');
  const [ownerId, setOwnerId] = useState(task.owner?.id || '');
  const [dueDate, setDueDate] = useState(
    task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 16) : ''
  );
  const [startDate, setStartDate] = useState(
    task.startDate ? new Date(task.startDate).toISOString().slice(0, 16) : ''
  );
  const [estimatedHours, setEstimatedHours] = useState(
    task.estimatedHours?.toString() || ''
  );
  const [trackedHours, setTrackedHours] = useState(
    task.trackedHours?.toString() || ''
  );
  const [category, setCategory] = useState(task.category || '');
  const [blockedReason, setBlockedReason] = useState(task.blockedReason || '');
  const [progressPercent, setProgressPercent] = useState(task.progressPercent);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { data: teamsData } = useQuery({
    queryKey: ['teams'],
    queryFn: () => teamsApi.getAll(),
  });

  const { data: usersData } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.getAll(),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      tasksApi.update(task.id, {
        title,
        description: description || undefined,
        priority,
        status,
        teamId: teamId || undefined,
        ownerId: ownerId || undefined,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        estimatedHours: estimatedHours ? parseFloat(estimatedHours) : null,
        trackedHours: trackedHours ? parseFloat(trackedHours) : null,
        category: category || undefined,
        blockedReason: status === 'BLOCKED' ? blockedReason : null,
        progressPercent,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', task.id] });
      onSuccess();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => tasksApi.delete(task.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      onDelete?.();
      onClose();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    updateMutation.mutate();
  };

  const handleDelete = () => {
    deleteMutation.mutate();
  };

  const teams = teamsData?.data || [];
  const users = usersData?.data?.users || [];

  const categories = [
    'Sviluppo',
    'Manutenzione',
    'Bug Fix',
    'Infrastruttura',
    'Security',
    'Documentazione',
    'Altro',
  ];

  const statusLabels: Record<TaskStatus, string> = {
    BACKLOG: 'Backlog',
    PLANNED: 'Pianificato',
    IN_PROGRESS: 'In Corso',
    WAITING: 'In Attesa',
    BLOCKED: 'Bloccato',
    COMPLETED: 'Completato',
    VERIFIED: 'Verificato',
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white z-10">
          <h2 className="text-lg font-semibold">Modifica Task</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="p-2 hover:bg-red-100 rounded-lg text-red-600"
              title="Elimina task"
            >
              <Trash2 size={20} />
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Titolo *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input"
              placeholder="Titolo del task"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Descrizione
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input"
              rows={3}
              placeholder="Descrizione dettagliata del task"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Priorita
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="input"
              >
                <option value="P1_CRITICAL">P1 - Critico</option>
                <option value="P2_HIGH">P2 - Alto</option>
                <option value="P3_MEDIUM">P3 - Medio</option>
                <option value="P4_LOW">P4 - Basso</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Stato
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="input"
              >
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {status === 'BLOCKED' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Motivo blocco
              </label>
              <input
                type="text"
                value={blockedReason}
                onChange={(e) => setBlockedReason(e.target.value)}
                className="input"
                placeholder="Perche il task e bloccato?"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Progresso: {progressPercent}%
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={progressPercent}
              onChange={(e) => setProgressPercent(parseInt(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Team
              </label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="input"
              >
                <option value="">Nessun team</option>
                {teams.map((team: any) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Assegnato a
              </label>
              <select
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className="input"
              >
                <option value="">Non assegnato</option>
                {users.map((user: any) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Data inizio
              </label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Scadenza
              </label>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ore stimate
              </label>
              <input
                type="number"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                className="input"
                placeholder="es. 8"
                min="0"
                step="0.5"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ore lavorate
              </label>
              <input
                type="number"
                value={trackedHours}
                onChange={(e) => setTrackedHours(e.target.value)}
                className="input"
                placeholder="es. 4"
                min="0"
                step="0.5"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Categoria
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input"
            >
              <option value="">Seleziona...</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending || !title.trim()}
              className="btn btn-primary"
            >
              {updateMutation.isPending ? 'Salvataggio...' : 'Salva Modifiche'}
            </button>
          </div>

          {updateMutation.isError && (
            <p className="text-sm text-red-600">
              Errore durante il salvataggio del task
            </p>
          )}
        </form>

        {/* Delete Confirmation Dialog */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 m-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Conferma eliminazione
              </h3>
              <p className="text-gray-600 mb-6">
                Sei sicuro di voler eliminare il task "{task.title}"?
                Questa azione non puo essere annullata.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="btn btn-secondary"
                >
                  Annulla
                </button>
                <button
                  onClick={handleDelete}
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
    </div>
  );
}
