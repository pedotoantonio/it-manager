import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ticketsApi } from '../api/client';
import type { Ticket, TicketStatus, TaskPriority } from '../types';
import { Plus, Search, Ticket as TicketIcon, Clock, AlertTriangle, User } from 'lucide-react';
import NewTicketModal from '../components/NewTicketModal';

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

const priorityColors: Record<TaskPriority, string> = {
  P1_CRITICAL: 'badge-critical',
  P2_HIGH: 'badge-high',
  P3_MEDIUM: 'badge-medium',
  P4_LOW: 'badge-low',
};

export default function Tickets() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [showNewTicketModal, setShowNewTicketModal] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['tickets', search, statusFilter, priorityFilter],
    queryFn: () =>
      ticketsApi.getAll({
        search: search || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
      }),
  });

  const tickets: Ticket[] = data?.data?.tickets || [];

  const isOverdue = (ticket: Ticket) => {
    if (!ticket.slaDeadline) return false;
    return new Date(ticket.slaDeadline) < new Date();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ticket</h1>
          <p className="text-gray-500">Gestione richieste e incidenti</p>
        </div>
        <button
          onClick={() => setShowNewTicketModal(true)}
          className="btn btn-primary flex items-center gap-2"
        >
          <Plus size={18} />
          <span>Nuovo Ticket</span>
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca ticket..."
                className="input pl-10"
              />
            </div>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TicketStatus | '')}
            className="input w-auto"
          >
            <option value="">Tutti gli stati</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
            className="input w-auto"
          >
            <option value="">Tutte le priorita</option>
            <option value="P1_CRITICAL">P1 - Critico</option>
            <option value="P2_HIGH">P2 - Alto</option>
            <option value="P3_MEDIUM">P3 - Medio</option>
            <option value="P4_LOW">P4 - Basso</option>
          </select>
        </div>
      </div>

      {/* Tickets List */}
      <div className="card p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <TicketIcon size={48} className="mx-auto mb-4 text-gray-300" />
            <p>Nessun ticket trovato</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {tickets.map((ticket) => (
              <Link
                key={ticket.id}
                to={`/tickets/${ticket.id}`}
                className="block p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`badge ${priorityColors[ticket.priority]}`}>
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
                      {!ticket.slaViolated && isOverdue(ticket) && (
                        <span className="badge bg-orange-100 text-orange-700">
                          Scaduto
                        </span>
                      )}
                    </div>
                    <h3 className="font-medium text-gray-900 truncate">{ticket.title}</h3>
                    <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <User size={14} />
                        {ticket.requester?.name}
                      </span>
                      {ticket.slaDeadline && (
                        <span className="flex items-center gap-1">
                          <Clock size={14} />
                          SLA: {new Date(ticket.slaDeadline).toLocaleString('it-IT', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                      {ticket.category && (
                        <span className="px-2 py-0.5 bg-gray-100 rounded text-xs">
                          {ticket.category}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-sm text-gray-500">
                      {new Date(ticket.createdAt).toLocaleDateString('it-IT')}
                    </div>
                    {ticket.assignee && (
                      <div className="mt-1 text-sm text-gray-600">
                        Assegnato: {ticket.assignee.name}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* New Ticket Modal */}
      {showNewTicketModal && (
        <NewTicketModal
          onClose={() => setShowNewTicketModal(false)}
          onSuccess={() => {
            setShowNewTicketModal(false);
            refetch();
          }}
        />
      )}
    </div>
  );
}
