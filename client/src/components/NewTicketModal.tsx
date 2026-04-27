import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ticketsApi, teamsApi } from '../api/client';
import type { TaskPriority } from '../types';
import { X } from 'lucide-react';

interface NewTicketModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function NewTicketModal({ onClose, onSuccess }: NewTicketModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('P3_MEDIUM');
  const [category, setCategory] = useState('');
  const [teamId, setTeamId] = useState('');

  const { data: teamsData } = useQuery({
    queryKey: ['teams'],
    queryFn: () => teamsApi.getAll(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      ticketsApi.create({
        title,
        description,
        priority,
        category: category || undefined,
        teamId: teamId || undefined,
      }),
    onSuccess: () => {
      onSuccess();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    createMutation.mutate();
  };

  const teams = teamsData?.data || [];

  const categories = [
    'Hardware',
    'Software',
    'Network',
    'Security',
    'Access',
    'Email',
    'Altro',
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Nuovo Ticket</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <X size={20} />
          </button>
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
              placeholder="Descrivi brevemente il problema"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Descrizione *
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input"
              rows={4}
              placeholder="Descrivi in dettaglio il problema, i passaggi per riprodurlo, ecc."
              required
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
                <option value="P1_CRITICAL">P1 - Critico (sistema down)</option>
                <option value="P2_HIGH">P2 - Alto (impatto business)</option>
                <option value="P3_MEDIUM">P3 - Medio (degradato)</option>
                <option value="P4_LOW">P4 - Basso (miglioramento)</option>
              </select>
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
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Team di competenza
            </label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className="input"
            >
              <option value="">Nessun team specifico</option>
              {teams.map((team: any) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || !title.trim() || !description.trim()}
              className="btn btn-primary"
            >
              {createMutation.isPending ? 'Creazione...' : 'Crea Ticket'}
            </button>
          </div>

          {createMutation.isError && (
            <p className="text-sm text-red-600">
              Errore durante la creazione del ticket
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
