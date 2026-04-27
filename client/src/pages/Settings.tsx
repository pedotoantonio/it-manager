import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { telegramApi } from '../api/client';
import {
  MessageSquare,
  Link,
  Unlink,
  Send,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Copy,
  Bell,
} from 'lucide-react';

export default function Settings() {
  const queryClient = useQueryClient();
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: statusData, isLoading: statusLoading } = useQuery({
    queryKey: ['telegram-status'],
    queryFn: () => telegramApi.getStatus(),
  });

  const generateCodeMutation = useMutation({
    mutationFn: () => telegramApi.generateLinkCode(),
    onSuccess: (response) => {
      setLinkCode(response.data.code);
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: () => telegramApi.unlink(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram-status'] });
      setLinkCode(null);
    },
  });

  const sendTestMutation = useMutation({
    mutationFn: () => telegramApi.sendTest(),
  });

  const sendDigestMutation = useMutation({
    mutationFn: () => telegramApi.sendDigest(),
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isLinked = statusData?.data?.linked;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Impostazioni</h1>
        <p className="text-gray-500">Configura il tuo account IT Manager</p>
      </div>

      {/* Telegram Integration */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-blue-100 rounded-lg">
            <MessageSquare className="text-blue-600" size={24} />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Integrazione Telegram</h2>
            <p className="text-sm text-gray-500">
              Ricevi notifiche e digest su Telegram
            </p>
          </div>
        </div>

        {/* Status */}
        <div className="p-4 bg-gray-50 rounded-lg mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {statusLoading ? (
                <RefreshCw size={20} className="animate-spin text-gray-400" />
              ) : isLinked ? (
                <CheckCircle2 size={20} className="text-green-500" />
              ) : (
                <XCircle size={20} className="text-gray-400" />
              )}
              <div>
                <p className="font-medium">
                  {statusLoading
                    ? 'Verifica in corso...'
                    : isLinked
                    ? 'Telegram collegato'
                    : 'Telegram non collegato'}
                </p>
                {isLinked && statusData?.data?.chatId && (
                  <p className="text-sm text-gray-500">
                    Chat ID: {statusData.data.chatId}
                  </p>
                )}
              </div>
            </div>

            {isLinked && (
              <button
                onClick={() => unlinkMutation.mutate()}
                disabled={unlinkMutation.isPending}
                className="btn btn-secondary text-sm flex items-center gap-2"
              >
                <Unlink size={16} />
                Scollega
              </button>
            )}
          </div>
        </div>

        {/* Link Flow */}
        {!isLinked && (
          <div className="space-y-4">
            <h3 className="font-medium">Come collegare Telegram</h3>
            <ol className="list-decimal list-inside space-y-2 text-sm text-gray-600">
              <li>Clicca "Genera codice" qui sotto</li>
              <li>
                Apri Telegram e cerca{' '}
                <span className="font-mono bg-gray-100 px-1 rounded">
                  @myserver_ops_bot
                </span>
              </li>
              <li>
                Invia il comando{' '}
                <span className="font-mono bg-gray-100 px-1 rounded">
                  /link CODICE
                </span>
              </li>
            </ol>

            {linkCode ? (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-700 mb-2">
                  Invia questo comando al bot Telegram:
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-3 bg-white border rounded font-mono text-lg">
                    /link {linkCode}
                  </code>
                  <button
                    onClick={() => copyToClipboard(`/link ${linkCode}`)}
                    className="btn btn-secondary"
                    title="Copia"
                  >
                    {copied ? <CheckCircle2 size={18} /> : <Copy size={18} />}
                  </button>
                </div>
                <p className="text-xs text-blue-600 mt-2">
                  Il codice scade tra 10 minuti
                </p>
              </div>
            ) : (
              <button
                onClick={() => generateCodeMutation.mutate()}
                disabled={generateCodeMutation.isPending}
                className="btn btn-primary flex items-center gap-2"
              >
                <Link size={18} />
                {generateCodeMutation.isPending ? 'Generazione...' : 'Genera codice'}
              </button>
            )}
          </div>
        )}

        {/* Actions when linked */}
        {isLinked && (
          <div className="space-y-4">
            <h3 className="font-medium">Azioni</h3>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => sendTestMutation.mutate()}
                disabled={sendTestMutation.isPending}
                className="btn btn-secondary flex items-center gap-2"
              >
                <Send size={16} />
                {sendTestMutation.isPending ? 'Invio...' : 'Invia test'}
              </button>

              <button
                onClick={() => sendDigestMutation.mutate()}
                disabled={sendDigestMutation.isPending}
                className="btn btn-secondary flex items-center gap-2"
              >
                <Bell size={16} />
                {sendDigestMutation.isPending ? 'Invio...' : 'Richiedi digest'}
              </button>
            </div>

            {sendTestMutation.isSuccess && (
              <p className="text-sm text-green-600">
                Messaggio di test inviato con successo
              </p>
            )}

            {sendDigestMutation.isSuccess && (
              <p className="text-sm text-green-600">
                Digest inviato con successo
              </p>
            )}
          </div>
        )}

        {/* Digest Schedule */}
        <div className="mt-6 pt-6 border-t">
          <h3 className="font-medium mb-3">Programmazione Digest</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium text-gray-700">Giornaliero</p>
              <p className="text-xs text-gray-500">Ogni giorno alle 08:30</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium text-gray-700">Settimanale</p>
              <p className="text-xs text-gray-500">Lunedi alle 09:00</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium text-gray-700">Mensile</p>
              <p className="text-xs text-gray-500">1° del mese alle 09:00</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
