import React, { useState, useMemo } from 'react';
import { useStore } from '../store';
import { formatCurrency, convertToCOP, calculateCurrentDebtTotal } from '../utils';
import { Asset, Currency } from '../types';
import { Plus, Trash2, Edit2, X, Landmark, Home, Car, TrendingUp, PiggyBank, Wallet, Banknote, MoreHorizontal, ArrowUpRight, ArrowDownRight } from 'lucide-react';

const ASSET_TYPE_CONFIG: Record<Asset['type'], { label: string; icon: typeof Home; color: string }> = {
  inmueble:      { label: 'Inmueble',          icon: Home,           color: '#8b5cf6' },
  vehiculo:      { label: 'Vehículo',          icon: Car,            color: '#3b82f6' },
  inversion:     { label: 'Inversión',         icon: TrendingUp,     color: '#10b981' },
  cesantias_afp: { label: 'Cesantías / AFP',   icon: PiggyBank,      color: '#f59e0b' },
  fondo_pension: { label: 'Fondo de Pensión',  icon: Wallet,         color: '#6366f1' },
  efectivo:      { label: 'Efectivo / Ahorro', icon: Banknote,       color: '#06b6d4' },
  otro:          { label: 'Otro',              icon: MoreHorizontal, color: '#6b7280' },
};

const emptyForm = {
  name: '', type: 'otro' as Asset['type'], value: '', currency: 'COP' as Currency,
  acquisitionDate: '', notes: '',
};

export function Patrimonio() {
  const { state, addAsset, updateAsset, deleteAsset } = useStore();
  const trm = state.settings.trm;
  const assets = state.assets || [];

  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const calculations = useMemo(() => {
    const totalAssets = assets.reduce((a, asset) => a + convertToCOP(asset.value, asset.currency, trm), 0);
    const totalDebts = state.debts.reduce((a, d) => {
      const current = calculateCurrentDebtTotal(d);
      const remaining = current - d.paidAmount;
      return a + convertToCOP(Math.max(0, remaining), d.currency, trm);
    }, 0);
    const netWorth = totalAssets - totalDebts;
    const assetsPct = totalAssets + totalDebts > 0 ? (totalAssets / (totalAssets + totalDebts)) * 100 : 100;

    const byType: Record<string, { total: number; count: number }> = {};
    for (const a of assets) {
      const cop = convertToCOP(a.value, a.currency, trm);
      if (!byType[a.type]) byType[a.type] = { total: 0, count: 0 };
      byType[a.type].total += cop;
      byType[a.type].count += 1;
    }

    return { totalAssets, totalDebts, netWorth, assetsPct, byType };
  }, [assets, state.debts, trm]);

  const handleSubmit = async () => {
    const data = {
      name: form.name,
      type: form.type,
      value: Number(form.value) || 0,
      currency: form.currency,
      acquisitionDate: form.acquisitionDate || undefined,
      notes: form.notes || undefined,
    };
    if (editingId) {
      await updateAsset(editingId, data);
      setEditingId(null);
    } else {
      await addAsset(data);
    }
    setForm(emptyForm);
    setIsAdding(false);
  };

  const startEdit = (a: Asset) => {
    setEditingId(a.id);
    setForm({
      name: a.name, type: a.type,
      value: a.value.toString(), currency: a.currency,
      acquisitionDate: a.acquisitionDate || '', notes: a.notes || '',
    });
    setIsAdding(true);
  };

  const cancelForm = () => { setIsAdding(false); setEditingId(null); setForm(emptyForm); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#0a2540]">Patrimonio Neto</h2>
          <p className="text-sm text-[#8792a2] mt-1">Activos vs Pasivos — tu valor financiero real</p>
        </div>
        <button
          onClick={() => { setIsAdding(true); setEditingId(null); setForm(emptyForm); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#635bff] text-white rounded-xl hover:bg-[#5851db] transition-colors text-sm font-semibold"
        >
          <Plus className="w-4 h-4" /> Agregar Activo
        </button>
      </div>

      {/* Net Worth Hero */}
      <div className="bg-gradient-to-br from-[#0a2540] to-[#635bff] rounded-3xl p-8 text-white">
        <div className="flex items-center gap-2 mb-2">
          <Landmark className="w-5 h-5 opacity-80" />
          <span className="text-sm font-medium opacity-80">Patrimonio Neto</span>
        </div>
        <div className="flex items-baseline gap-3 mb-4">
          <span className="text-4xl font-bold">{formatCurrency(calculations.netWorth, 'COP')}</span>
          {calculations.netWorth >= 0 ? (
            <ArrowUpRight className="w-5 h-5 text-emerald-300" />
          ) : (
            <ArrowDownRight className="w-5 h-5 text-red-300" />
          )}
        </div>
        <div className="h-3 bg-white/20 rounded-full overflow-hidden mb-3">
          <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${Math.min(100, calculations.assetsPct)}%` }} />
        </div>
        <div className="flex justify-between text-sm">
          <div>
            <span className="opacity-60">Activos</span>
            <span className="ml-2 font-semibold text-emerald-300">{formatCurrency(calculations.totalAssets, 'COP')}</span>
          </div>
          <div>
            <span className="opacity-60">Pasivos</span>
            <span className="ml-2 font-semibold text-red-300">{formatCurrency(calculations.totalDebts, 'COP')}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activos Column */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#0a2540] flex items-center gap-2">
            <ArrowUpRight className="w-5 h-5 text-emerald-500" /> Activos
            <span className="text-sm font-normal text-[#8792a2]">({assets.length})</span>
          </h3>

          {/* Add/Edit Form */}
          {isAdding && (
            <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-semibold text-[#0a2540]">{editingId ? 'Editar Activo' : 'Nuevo Activo'}</h4>
                <button onClick={cancelForm} className="p-1 text-[#8792a2] hover:text-[#425466]"><X className="w-4 h-4" /></button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Nombre</label>
                  <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" placeholder="Ej: Apartamento Bogotá" />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Tipo</label>
                  <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as Asset['type'] }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]">
                    {Object.entries(ASSET_TYPE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Moneda</label>
                  <select value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value as Currency }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]">
                    <option value="COP">COP</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Valor</label>
                  <input type="number" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Fecha adquisición</label>
                  <input type="date" value={form.acquisitionDate} onChange={e => setForm(f => ({ ...f, acquisitionDate: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Notas</label>
                  <input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" placeholder="Detalles adicionales..." />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button onClick={cancelForm} className="px-4 py-2 text-sm text-[#425466] hover:bg-gray-100 rounded-lg">Cancelar</button>
                <button onClick={handleSubmit} disabled={!form.name || !form.value} className="px-4 py-2 text-sm font-semibold text-white bg-[#635bff] rounded-lg hover:bg-[#5851db] disabled:opacity-50">
                  {editingId ? 'Guardar' : 'Agregar'}
                </button>
              </div>
            </div>
          )}

          {/* Asset Type Groups */}
          {Object.entries(calculations.byType).length === 0 && !isAdding ? (
            <div className="bg-white rounded-2xl border border-[#e2e8f0] p-10 text-center shadow-sm">
              <Landmark className="w-10 h-10 text-[#e2e8f0] mx-auto mb-3" />
              <p className="text-sm text-[#8792a2]">No tienes activos registrados. Agrega tu primer activo.</p>
            </div>
          ) : (
            Object.entries(ASSET_TYPE_CONFIG).map(([typeKey, typeCfg]) => {
              const typeAssets = assets.filter(a => a.type === typeKey);
              if (typeAssets.length === 0) return null;
              const TypeIcon = typeCfg.icon;
              const typeTotal = typeAssets.reduce((s, a) => s + convertToCOP(a.value, a.currency, trm), 0);
              return (
                <div key={typeKey} className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between p-4 border-b border-[#f1f5f9]">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: typeCfg.color + '15' }}>
                        <TypeIcon className="w-4 h-4" style={{ color: typeCfg.color }} />
                      </div>
                      <span className="text-sm font-semibold text-[#0a2540]">{typeCfg.label}</span>
                      <span className="text-xs text-[#8792a2]">({typeAssets.length})</span>
                    </div>
                    <span className="text-sm font-bold" style={{ color: typeCfg.color }}>{formatCurrency(typeTotal, 'COP')}</span>
                  </div>
                  <div className="divide-y divide-[#f1f5f9]">
                    {typeAssets.map(a => (
                      <div key={a.id} className="flex items-center justify-between p-4 hover:bg-[#f8fafc] transition-colors">
                        <div>
                          <p className="text-sm font-medium text-[#0a2540]">{a.name}</p>
                          {a.notes && <p className="text-xs text-[#8792a2] mt-0.5">{a.notes}</p>}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-semibold text-[#0a2540]">{formatCurrency(a.value, a.currency)}</span>
                          <button onClick={() => startEdit(a)} className="p-1 text-[#8792a2] hover:text-[#635bff]"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => deleteAsset(a.id)} className="p-1 text-[#8792a2] hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pasivos Column */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#0a2540] flex items-center gap-2">
            <ArrowDownRight className="w-5 h-5 text-red-500" /> Pasivos
            <span className="text-sm font-normal text-[#8792a2]">({state.debts.length})</span>
          </h3>

          {state.debts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#e2e8f0] p-10 text-center shadow-sm">
              <p className="text-sm text-emerald-600 font-medium">Sin deudas registradas</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm overflow-hidden">
              <div className="divide-y divide-[#f1f5f9]">
                {state.debts.map(d => {
                  const current = calculateCurrentDebtTotal(d);
                  const remaining = Math.max(0, current - d.paidAmount);
                  const remainingCOP = convertToCOP(remaining, d.currency, trm);
                  return (
                    <div key={d.id} className="flex items-center justify-between p-4">
                      <div>
                        <p className="text-sm font-medium text-[#0a2540]">{d.name}</p>
                        <p className="text-xs text-[#8792a2]">
                          {d.type === 'credit_card' ? 'Tarjeta de crédito' : d.type === 'single_payment' ? 'Pago único' : 'Tradicional'}
                          {d.isDefaulted && <span className="text-red-500 ml-2">En mora</span>}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-red-600">{formatCurrency(remainingCOP, 'COP')}</span>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-[#e2e8f0] p-4 bg-[#f8fafc]">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-semibold text-[#0a2540]">Total Pasivos</span>
                  <span className="text-base font-bold text-red-600">{formatCurrency(calculations.totalDebts, 'COP')}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
