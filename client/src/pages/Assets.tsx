import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { assetsApi, maintenanceApi } from '../api/client';
import type { Asset, AssetType, AssetCriticality, MaintenanceLog } from '../types';
import {
  Plus,
  Search,
  Server,
  Network,
  Monitor,
  Package,
  Key,
  Shield,
  AlertTriangle,
  Wrench,
  X,
} from 'lucide-react';

const typeLabels: Record<AssetType, string> = {
  SERVER: 'Server',
  NETWORK: 'Network',
  ENDPOINT: 'Endpoint',
  APPLICATION: 'Applicazione',
  LICENSE: 'Licenza',
  CERTIFICATE: 'Certificato',
};

const typeIcons: Record<AssetType, any> = {
  SERVER: Server,
  NETWORK: Network,
  ENDPOINT: Monitor,
  APPLICATION: Package,
  LICENSE: Key,
  CERTIFICATE: Shield,
};

const criticalityColors: Record<AssetCriticality, string> = {
  CRITICAL: 'bg-red-100 text-red-700',
  HIGH: 'bg-orange-100 text-orange-700',
  MEDIUM: 'bg-yellow-100 text-yellow-700',
  LOW: 'bg-green-100 text-green-700',
};

export default function Assets() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<AssetType | ''>('');
  const [criticalityFilter, setCriticalityFilter] = useState<AssetCriticality | ''>('');
  const [showNewAssetModal, setShowNewAssetModal] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);

  const { data: assetsData, isLoading } = useQuery({
    queryKey: ['assets', typeFilter, criticalityFilter],
    queryFn: () =>
      assetsApi.getAll({
        type: typeFilter || undefined,
        criticality: criticalityFilter || undefined,
      }),
  });

  const { data: expiringData } = useQuery({
    queryKey: ['assets-expiring'],
    queryFn: () => assetsApi.getExpiring(30),
  });

  const { data: upcomingMaintenance } = useQuery({
    queryKey: ['maintenance-upcoming'],
    queryFn: () => maintenanceApi.getUpcoming(14),
  });

  const assets: Asset[] = assetsData?.data?.assets || [];
  const expiringAssets: Asset[] = expiringData?.data || [];
  const upcomingLogs: MaintenanceLog[] = upcomingMaintenance?.data || [];

  const filteredAssets = assets.filter(
    (asset) =>
      !search ||
      asset.name.toLowerCase().includes(search.toLowerCase()) ||
      asset.serialNumber?.toLowerCase().includes(search.toLowerCase())
  );

  const isExpiringSoon = (asset: Asset) => {
    if (!asset.expiryDate) return false;
    const daysUntil = (new Date(asset.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return daysUntil <= 30 && daysUntil > 0;
  };

  const isExpired = (asset: Asset) => {
    if (!asset.expiryDate) return false;
    return new Date(asset.expiryDate) < new Date();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Asset IT</h1>
          <p className="text-gray-500">Inventario e gestione asset</p>
        </div>
        <button
          onClick={() => setShowNewAssetModal(true)}
          className="btn btn-primary flex items-center gap-2"
        >
          <Plus size={18} />
          <span>Nuovo Asset</span>
        </button>
      </div>

      {/* Alert Expiring */}
      {expiringAssets.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
          <div className="flex items-center gap-2 text-orange-800 font-medium mb-2">
            <AlertTriangle size={20} />
            <span>{expiringAssets.length} asset in scadenza nei prossimi 30 giorni</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {expiringAssets.slice(0, 5).map((asset) => (
              <span key={asset.id} className="px-2 py-1 bg-orange-100 rounded text-sm text-orange-700">
                {asset.name} - {new Date(asset.expiryDate!).toLocaleDateString('it-IT')}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Upcoming Maintenance */}
      {upcomingLogs.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center gap-2 text-blue-800 font-medium mb-2">
            <Wrench size={20} />
            <span>{upcomingLogs.length} manutenzioni programmate</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {upcomingLogs.slice(0, 5).map((log) => (
              <span key={log.id} className="px-2 py-1 bg-blue-100 rounded text-sm text-blue-700">
                {log.asset.name} - {new Date(log.scheduledAt).toLocaleDateString('it-IT')}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="card">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca asset..."
                className="input pl-10"
              />
            </div>
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as AssetType | '')}
            className="input w-auto"
          >
            <option value="">Tutti i tipi</option>
            {Object.entries(typeLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>

          <select
            value={criticalityFilter}
            onChange={(e) => setCriticalityFilter(e.target.value as AssetCriticality | '')}
            className="input w-auto"
          >
            <option value="">Tutte le criticita</option>
            <option value="CRITICAL">Critico</option>
            <option value="HIGH">Alto</option>
            <option value="MEDIUM">Medio</option>
            <option value="LOW">Basso</option>
          </select>
        </div>
      </div>

      {/* Assets Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          [1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="card h-40 animate-pulse bg-gray-100" />
          ))
        ) : filteredAssets.length === 0 ? (
          <div className="col-span-full text-center py-12 text-gray-500">
            <Server size={48} className="mx-auto mb-4 text-gray-300" />
            <p>Nessun asset trovato</p>
          </div>
        ) : (
          filteredAssets.map((asset) => {
            const Icon = typeIcons[asset.type] || Server;
            return (
              <div
                key={asset.id}
                onClick={() => setSelectedAsset(asset)}
                className="card hover:shadow-md transition-shadow cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    <Icon size={24} className="text-gray-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`badge text-xs ${criticalityColors[asset.criticality]}`}>
                        {asset.criticality}
                      </span>
                      {isExpired(asset) && (
                        <span className="badge bg-red-100 text-red-700 text-xs">Scaduto</span>
                      )}
                      {isExpiringSoon(asset) && !isExpired(asset) && (
                        <span className="badge bg-orange-100 text-orange-700 text-xs">In scadenza</span>
                      )}
                    </div>
                    <h3 className="font-medium text-gray-900 truncate">{asset.name}</h3>
                    <p className="text-sm text-gray-500">{typeLabels[asset.type]}</p>
                    {asset.serialNumber && (
                      <p className="text-xs text-gray-400 mt-1">S/N: {asset.serialNumber}</p>
                    )}
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t flex items-center justify-between text-sm text-gray-500">
                  <span>{asset.ownerTeam?.name || 'Nessun team'}</span>
                  {asset._count?.maintenanceLogs !== undefined && (
                    <span className="flex items-center gap-1">
                      <Wrench size={14} />
                      {asset._count.maintenanceLogs}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Asset Modal */}
      {showNewAssetModal && (
        <NewAssetModal
          onClose={() => setShowNewAssetModal(false)}
          onSuccess={() => {
            setShowNewAssetModal(false);
            queryClient.invalidateQueries({ queryKey: ['assets'] });
          }}
        />
      )}

      {/* Asset Detail Modal */}
      {selectedAsset && (
        <AssetDetailModal
          asset={selectedAsset}
          onClose={() => setSelectedAsset(null)}
        />
      )}
    </div>
  );
}

function NewAssetModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [formData, setFormData] = useState({
    name: '',
    type: 'SERVER' as AssetType,
    criticality: 'MEDIUM' as AssetCriticality,
    description: '',
    serialNumber: '',
    location: '',
    vendor: '',
    expiryDate: '',
  });

  const createMutation = useMutation({
    mutationFn: () => assetsApi.create(formData),
    onSuccess,
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Nuovo Asset</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X size={20} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="p-4 space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nome *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="input"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as AssetType })}
                className="input"
              >
                {Object.entries(typeLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Criticita</label>
              <select
                value={formData.criticality}
                onChange={(e) => setFormData({ ...formData, criticality: e.target.value as AssetCriticality })}
                className="input"
              >
                <option value="CRITICAL">Critico</option>
                <option value="HIGH">Alto</option>
                <option value="MEDIUM">Medio</option>
                <option value="LOW">Basso</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descrizione</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Serial Number</label>
              <input
                type="text"
                value={formData.serialNumber}
                onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Vendor</label>
              <input
                type="text"
                value={formData.vendor}
                onChange={(e) => setFormData({ ...formData, vendor: e.target.value })}
                className="input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ubicazione</label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Data Scadenza</label>
              <input
                type="date"
                value={formData.expiryDate}
                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                className="input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={onClose} className="btn btn-secondary">Annulla</button>
            <button type="submit" disabled={createMutation.isPending} className="btn btn-primary">
              {createMutation.isPending ? 'Creazione...' : 'Crea Asset'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AssetDetailModal({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const Icon = typeIcons[asset.type] || Server;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gray-100 rounded-lg">
              <Icon size={24} className="text-gray-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">{asset.name}</h2>
              <p className="text-sm text-gray-500">{typeLabels[asset.type]}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X size={20} />
          </button>
        </div>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Criticita</p>
              <span className={`badge ${criticalityColors[asset.criticality]}`}>
                {asset.criticality}
              </span>
            </div>
            <div>
              <p className="text-sm text-gray-500">Team</p>
              <p className="font-medium">{asset.ownerTeam?.name || 'Non assegnato'}</p>
            </div>
            {asset.serialNumber && (
              <div>
                <p className="text-sm text-gray-500">Serial Number</p>
                <p className="font-medium font-mono">{asset.serialNumber}</p>
              </div>
            )}
            {asset.vendor && (
              <div>
                <p className="text-sm text-gray-500">Vendor</p>
                <p className="font-medium">{asset.vendor}</p>
              </div>
            )}
            {asset.location && (
              <div>
                <p className="text-sm text-gray-500">Ubicazione</p>
                <p className="font-medium">{asset.location}</p>
              </div>
            )}
            {asset.expiryDate && (
              <div>
                <p className="text-sm text-gray-500">Scadenza</p>
                <p className="font-medium">{new Date(asset.expiryDate).toLocaleDateString('it-IT')}</p>
              </div>
            )}
            {asset.lastMaintenance && (
              <div>
                <p className="text-sm text-gray-500">Ultima Manutenzione</p>
                <p className="font-medium">{new Date(asset.lastMaintenance).toLocaleDateString('it-IT')}</p>
              </div>
            )}
          </div>
          {asset.description && (
            <div>
              <p className="text-sm text-gray-500 mb-1">Descrizione</p>
              <p className="text-gray-700">{asset.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
