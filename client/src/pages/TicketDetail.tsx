import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ticketsApi, usersApi } from '../api/client';
import type { Ticket, TicketStatus } from '../types';
import {
  ArrowLeft,
  Clock,
  User,
  Users,
  Calendar,
  MessageSquare,
  AlertTriangle,
  Edit2,
  Send,
  CheckCircle,
  UserPlus,
} from 'lucide-react';

const statusLabels: Record<TicketStatus, string> = {
  NEW: 'Nuovo',
  ASSIGNED: 'Assegnato',
  IN_ANALYSIS: 'In Analisi',
  IN_PROGRESS: 'In Corso',
  WAITING_USER: 'In Attesa Utente',
  RESOLVED: 'Risolto',
  CLOSED: 'Chiuso',
};

const statusColors: Record<TicketStatus, string> = {
  NEW: 'bg-blue-100 text-blue-700',
  ASSIGNED: 'bg-purple-100 text-purple-700',
  IN_ANALYSIS: 'bg-indigo-100 text-indigo-700',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-700',
  WAITING_USER: 'bg-orange-100 text-orange-700',
  RESOLVED: 'bg-green-100 text-green-700',
  CLOSED: 'bg-gray-100 text-gray-700',
};

const nextStatusOptions: Record<TicketStatus, TicketStatus[]> = {
  NEW: ['ASSIGNED', 'IN_ANALYSIS', 'CLOSED'],
  ASSIGNED: ['IN_ANALYSIS', 'IN_PROGRESS', 'CLOSED'],
  IN_ANALYSIS: ['IN_PROGRESS', 'WAITING_USER', 'RESOLVED'],
  IN_PROGRESS: ['WAITING_USER', 'RESOLVED', 'IN_ANALYSIS'],
  WAITING_USER: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: [],
};

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [newComment, setNewComment] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolution, setResolution] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => ticketsApi.getById(id!),
    enabled: !!id,
  });

  const { data: usersData } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.getAll(),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ status, resolution }: { status: TicketStatus; resolution?: string }) =>
      ticketsApi.updateStatus(id!, status, resolution),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      setShowResolveModal(false);
      setResolution('');
    },
  });

  const assignMutation = useMutation({
    mutationFn: (assigneeId: string) => ticketsApi.assign(id!, assigneeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      setShowAssignModal(false);
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: () => ticketsApi.addComment(id!, newComment, isInternal),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      setNewComment('');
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
        <p className="text-gray-600">Ticket non trovato</p>
        <button onClick={() => navigate('/tickets')} className="btn btn-primary mt-4">
          Torna ai ticket
        </button>
      </div>
    );
  }

  const ticket: Ticket = data.data;
  const users = usersData?.data || [];

  const handleStatusChange = (status: TicketStatus) => {
    if (status === 'RESOLVED') {
      setShowResolveModal(true);
    } else {
      updateStatusMutation.mutate({ status });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/tickets')}
          className="p-2 rounded-lg hover:bg-gray-100"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{ticket.title}</h1>
          <div className="flex items-center gap-3 mt-1">
            <span
              className={`badge ${
                ticket.priority === 'P1_CRITICAL'
                  ? 'badge-critical'
                  : ticket.priority === 'P2_HIGH'
                  ? 'badge-high'
                  : ticket.priority === 'P3_MEDIUM'
                  ? 'badge-medium'
                  : 'badge-low'
              }`}
            >
              {ticket.priority.split('_')[0]}
            </span>
            <span className={`badge ${statusColors[ticket.status]}`}>
              {statusLabels[ticket.status]}
            </span>
            {ticket.slaViolated && (
              <span className="badge bg-red-100 text-red-700 flex items-center gap-1">
                <AlertTriangle size={12} />
                SLA Violato
              </span>
            )}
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
          {/* Description */}
          <div className="card">
            <h2 className="text-lg font-semibold mb-3">Descrizione</h2>
            <p className="text-gray-700 whitespace-pre-wrap">{ticket.description}</p>
          </div>

          {/* Status Actions */}
          {nextStatusOptions[ticket.status].length > 0 && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3">Azioni</h2>
              <div className="flex flex-wrap gap-2">
                {nextStatusOptions[ticket.status].map((status) => (
                  <button
                    key={status}
                    onClick={() => handleStatusChange(status)}
                    disabled={updateStatusMutation.isPending}
                    className={`btn ${
                      status === 'RESOLVED'
                        ? 'btn-primary'
                        : status === 'CLOSED'
                        ? 'btn-secondary'
                        : 'btn-secondary'
                    } flex items-center gap-2`}
                  >
                    {status === 'RESOLVED' && <CheckCircle size={16} />}
                    {statusLabels[status]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Resolution */}
          {ticket.resolution && (
            <div className="card bg-green-50 border-green-200">
              <h2 className="text-lg font-semibold text-green-800 flex items-center gap-2 mb-2">
                <CheckCircle size={20} />
                Risoluzione
              </h2>
              <p className="text-green-700 whitespace-pre-wrap">{ticket.resolution}</p>
            </div>
          )}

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
                  addCommentMutation.mutate();
                }
              }}
              className="mb-4 space-y-2"
            >
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Scrivi un commento..."
                className="input"
                rows={3}
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                    className="rounded border-gray-300"
                  />
                  Nota interna (non visibile al richiedente)
                </label>
                <button
                  type="submit"
                  disabled={!newComment.trim() || addCommentMutation.isPending}
                  className="btn btn-primary flex items-center gap-2"
                >
                  <Send size={16} />
                  {addCommentMutation.isPending ? 'Invio...' : 'Invia'}
                </button>
              </div>
            </form>

            <div className="space-y-4">
              {ticket.comments?.map((comment) => (
                <div
                  key={comment.id}
                  className={`p-3 rounded-lg ${
                    comment.isInternal ? 'bg-yellow-50 border border-yellow-200' : 'bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-gray-900">{comment.user.name}</span>
                    <span className="text-sm text-gray-500">
                      {new Date(comment.createdAt).toLocaleString('it-IT')}
                    </span>
                    {comment.isInternal && (
                      <span className="text-xs bg-yellow-200 text-yellow-800 px-2 py-0.5 rounded">
                        Interno
                      </span>
                    )}
                  </div>
                  <p className="text-gray-700">{comment.content}</p>
                </div>
              ))}
              {(!ticket.comments || ticket.comments.length === 0) && (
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
                  Richiedente
                </dt>
                <dd className="font-medium">{ticket.requester?.name}</dd>
                <dd className="text-sm text-gray-500">{ticket.requester?.email}</dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500 flex items-center gap-2">
                  <UserPlus size={16} />
                  Assegnatario
                </dt>
                <dd className="font-medium">
                  {ticket.assignee?.name || 'Non assegnato'}
                </dd>
                <button
                  onClick={() => setShowAssignModal(true)}
                  className="text-sm text-primary-600 hover:underline mt-1"
                >
                  {ticket.assignee ? 'Riassegna' : 'Assegna'}
                </button>
              </div>

              {ticket.team && (
                <div>
                  <dt className="text-sm text-gray-500 flex items-center gap-2">
                    <Users size={16} />
                    Team
                  </dt>
                  <dd className="font-medium">{ticket.team.name}</dd>
                </div>
              )}

              {ticket.slaDeadline && (
                <div>
                  <dt className="text-sm text-gray-500 flex items-center gap-2">
                    <Clock size={16} />
                    Scadenza SLA
                  </dt>
                  <dd
                    className={`font-medium ${
                      ticket.slaViolated ? 'text-red-600' : ''
                    }`}
                  >
                    {new Date(ticket.slaDeadline).toLocaleString('it-IT')}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-sm text-gray-500 flex items-center gap-2">
                  <Calendar size={16} />
                  Creato
                </dt>
                <dd className="font-medium">
                  {new Date(ticket.createdAt).toLocaleString('it-IT')}
                </dd>
              </div>

              {ticket.category && (
                <div>
                  <dt className="text-sm text-gray-500">Categoria</dt>
                  <dd className="font-medium">{ticket.category}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>

      {/* Assign Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">Assegna Ticket</h2>
            <select
              className="input mb-4"
              onChange={(e) => {
                if (e.target.value) {
                  assignMutation.mutate(e.target.value);
                }
              }}
              defaultValue=""
            >
              <option value="" disabled>
                Seleziona utente...
              </option>
              {users.map((user: any) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.email})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowAssignModal(false)}
                className="btn btn-secondary"
              >
                Annulla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resolve Modal */}
      {showResolveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg">
            <h2 className="text-lg font-semibold mb-4">Risolvi Ticket</h2>
            <textarea
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              placeholder="Descrivi come e stato risolto il problema..."
              className="input mb-4"
              rows={4}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowResolveModal(false)}
                className="btn btn-secondary"
              >
                Annulla
              </button>
              <button
                onClick={() =>
                  updateStatusMutation.mutate({
                    status: 'RESOLVED',
                    resolution,
                  })
                }
                disabled={updateStatusMutation.isPending}
                className="btn btn-primary"
              >
                {updateStatusMutation.isPending ? 'Salvataggio...' : 'Risolvi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
