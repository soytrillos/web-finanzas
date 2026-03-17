import React, { useState, useMemo } from 'react';
import { useStore } from '../store';
import { formatCurrency } from '../utils';
import { FinancialGoal } from '../types';
import { Target, Plus, Trash2, Edit2, X, AlertTriangle, CheckCircle2, Clock, TrendingUp, Shield, Home, Car, Plane, GraduationCap, PiggyBank, MoreHorizontal } from 'lucide-react';

const CATEGORY_CONFIG: Record<FinancialGoal['category'], { label: string; icon: typeof Target; color: string }> = {
  emergencia:  { label: 'Emergencia',  icon: Shield,        color: '#ef4444' },
  vivienda:    { label: 'Vivienda',    icon: Home,          color: '#8b5cf6' },
  vehiculo:    { label: 'Vehículo',    icon: Car,           color: '#3b82f6' },
  viaje:       { label: 'Viaje',       icon: Plane,         color: '#06b6d4' },
  educacion:   { label: 'Educación',   icon: GraduationCap, color: '#f59e0b' },
  inversion:   { label: 'Inversión',   icon: TrendingUp,    color: '#10b981' },
  otro:        { label: 'Otro',        icon: MoreHorizontal,color: '#6b7280' },
};

const PRIORITY_CONFIG = {
  urgente:    { label: 'Urgente',    color: '#ef4444', bg: 'bg-red-100 text-red-700' },
  importante: { label: 'Importante', color: '#f59e0b', bg: 'bg-amber-100 text-amber-700' },
  deseable:   { label: 'Deseable',   color: '#3b82f6', bg: 'bg-blue-100 text-blue-700' },
};

const emptyForm = {
  name: '', targetAmount: '', currentAmount: '0', targetDate: '',
  priority: 'importante' as FinancialGoal['priority'],
  category: 'otro' as FinancialGoal['category'],
  monthlyContribution: '', notes: '',
};

export function Metas() {
  const { state, addGoal, updateGoal, deleteGoal } = useStore();
  const goals = state.goals || [];
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const stats = useMemo(() => {
    const totalTarget = goals.reduce((a, g) => a + g.targetAmount, 0);
    const totalSaved = goals.reduce((a, g) => a + g.currentAmount, 0);
    const overallPct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;
    const byPriority = {
      urgente: goals.filter(g => g.priority === 'urgente'),
      importante: goals.filter(g => g.priority === 'importante'),
      deseable: goals.filter(g => g.priority === 'deseable'),
    };
    return { totalTarget, totalSaved, overallPct, byPriority };
  }, [goals]);

  const handleSubmit = async () => {
    const data = {
      name: form.name,
      targetAmount: Number(form.targetAmount) || 0,
      currentAmount: Number(form.currentAmount) || 0,
      targetDate: form.targetDate,
      priority: form.priority,
      category: form.category,
      monthlyContribution: Number(form.monthlyContribution) || 0,
      notes: form.notes || undefined,
    };
    if (editingId) {
      await updateGoal(editingId, data);
      setEditingId(null);
    } else {
      await addGoal(data);
    }
    setForm(emptyForm);
    setIsAdding(false);
  };

  const startEdit = (g: FinancialGoal) => {
    setEditingId(g.id);
    setForm({
      name: g.name,
      targetAmount: g.targetAmount.toString(),
      currentAmount: g.currentAmount.toString(),
      targetDate: g.targetDate,
      priority: g.priority,
      category: g.category,
      monthlyContribution: g.monthlyContribution.toString(),
      notes: g.notes || '',
    });
    setIsAdding(true);
  };

  const cancelForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  function getMonthsRemaining(g: FinancialGoal): number {
    const remaining = g.targetAmount - g.currentAmount;
    if (remaining <= 0) return 0;
    if (g.monthlyContribution <= 0) return Infinity;
    return Math.ceil(remaining / g.monthlyContribution);
  }

  function getMonthsUntilDeadline(g: FinancialGoal): number {
    const now = new Date();
    const deadline = new Date(g.targetDate);
    return Math.max(0, (deadline.getFullYear() - now.getFullYear()) * 12 + (deadline.getMonth() - now.getMonth()));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#0a2540]">Metas Financieras</h2>
          <p className="text-sm text-[#8792a2] mt-1">Define y rastrea tus objetivos de ahorro</p>
        </div>
        <button
          onClick={() => { setIsAdding(true); setEditingId(null); setForm(emptyForm); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#635bff] text-white rounded-xl hover:bg-[#5851db] transition-colors text-sm font-semibold"
        >
          <Plus className="w-4 h-4" /> Nueva Meta
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <div className="w-full lg:w-1/3 space-y-6 lg:sticky lg:top-8 self-start">
          {/* Progress Card */}
          <div className="bg-gradient-to-br from-[#0a2540] to-[#635bff] rounded-3xl p-6 text-white">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-5 h-5" />
              <span className="text-sm font-medium opacity-80">Progreso General</span>
            </div>
            <div className="text-3xl font-bold mb-1">{stats.overallPct.toFixed(0)}%</div>
            <div className="h-2 bg-white/20 rounded-full overflow-hidden mb-3">
              <div className="h-full bg-white rounded-full" style={{ width: `${Math.min(100, stats.overallPct)}%` }} />
            </div>
            <div className="flex justify-between text-xs opacity-70">
              <span>Ahorrado: {formatCurrency(stats.totalSaved, 'COP')}</span>
              <span>Meta: {formatCurrency(stats.totalTarget, 'COP')}</span>
            </div>
          </div>

          {/* By Priority */}
          <div className="bg-white rounded-3xl p-6 border border-[#e2e8f0] shadow-sm">
            <h3 className="text-sm font-semibold text-[#0a2540] mb-4">Por Prioridad</h3>
            <div className="space-y-3">
              {(['urgente', 'importante', 'deseable'] as const).map(p => {
                const items = stats.byPriority[p];
                const cfg = PRIORITY_CONFIG[p];
                return (
                  <div key={p} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${cfg.bg}`}>{cfg.label}</span>
                    </div>
                    <span className="text-sm font-semibold text-[#0a2540]">{items.length}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Monthly Contributions */}
          <div className="bg-white rounded-3xl p-6 border border-[#e2e8f0] shadow-sm">
            <h3 className="text-sm font-semibold text-[#0a2540] mb-2">Aportes Mensuales</h3>
            <p className="text-2xl font-bold text-[#635bff]">
              {formatCurrency(goals.reduce((a, g) => a + g.monthlyContribution, 0), 'COP')}
            </p>
            <p className="text-xs text-[#8792a2] mt-1">Total comprometido en metas</p>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 space-y-4">
          {/* Add/Edit Form */}
          {isAdding && (
            <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-[#0a2540]">{editingId ? 'Editar Meta' : 'Nueva Meta'}</h3>
                <button onClick={cancelForm} className="p-1 text-[#8792a2] hover:text-[#425466]"><X className="w-5 h-5" /></button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Nombre de la meta</label>
                  <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" placeholder="Ej: Fondo de emergencia" />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Categoría</label>
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value as FinancialGoal['category'] }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]">
                    {Object.entries(CATEGORY_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Prioridad</label>
                  <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value as FinancialGoal['priority'] }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]">
                    {Object.entries(PRIORITY_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Monto objetivo (COP)</label>
                  <input type="number" value={form.targetAmount} onChange={e => setForm(f => ({ ...f, targetAmount: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Ahorrado hasta ahora (COP)</label>
                  <input type="number" value={form.currentAmount} onChange={e => setForm(f => ({ ...f, currentAmount: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Aporte mensual (COP)</label>
                  <input type="number" value={form.monthlyContribution} onChange={e => setForm(f => ({ ...f, monthlyContribution: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Fecha objetivo</label>
                  <input type="date" value={form.targetDate} onChange={e => setForm(f => ({ ...f, targetDate: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-[#425466] mb-1 block">Notas (opcional)</label>
                  <input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" placeholder="Detalles adicionales..." />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button onClick={cancelForm} className="px-4 py-2 text-sm text-[#425466] hover:bg-gray-100 rounded-lg">Cancelar</button>
                <button onClick={handleSubmit} disabled={!form.name || !form.targetAmount || !form.targetDate} className="px-4 py-2 text-sm font-semibold text-white bg-[#635bff] rounded-lg hover:bg-[#5851db] disabled:opacity-50">
                  {editingId ? 'Guardar' : 'Crear Meta'}
                </button>
              </div>
            </div>
          )}

          {/* Goals List */}
          {goals.length === 0 && !isAdding ? (
            <div className="bg-white rounded-3xl border border-[#e2e8f0] p-12 text-center shadow-sm">
              <div className="w-20 h-20 bg-[#f8fafc] rounded-full flex items-center justify-center mx-auto mb-5">
                <Target className="w-10 h-10 text-[#635bff]" />
              </div>
              <h3 className="text-xl font-bold text-[#0a2540] mb-2">Sin metas definidas</h3>
              <p className="text-[#8792a2]">Crea tu primera meta financiera para empezar a rastrear tu progreso.</p>
            </div>
          ) : (
            goals.map(g => {
              const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
              const monthsNeeded = getMonthsRemaining(g);
              const monthsLeft = getMonthsUntilDeadline(g);
              const isOnTrack = monthsNeeded <= monthsLeft || pct >= 100;
              const catCfg = CATEGORY_CONFIG[g.category];
              const priCfg = PRIORITY_CONFIG[g.priority];
              const CatIcon = catCfg.icon;

              return (
                <div key={g.id} className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: catCfg.color + '15' }}>
                        <CatIcon className="w-5 h-5" style={{ color: catCfg.color }} />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-[#0a2540]">{g.name}</h4>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${priCfg.bg}`}>{priCfg.label}</span>
                          <span className="text-[10px] text-[#8792a2]">{catCfg.label}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => startEdit(g)} className="p-1.5 text-[#8792a2] hover:text-[#635bff] hover:bg-indigo-50 rounded-lg transition-colors">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => deleteGoal(g.id)} className="p-1.5 text-[#8792a2] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Progress */}
                  <div className="mb-3">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#425466] font-medium">{formatCurrency(g.currentAmount, 'COP')}</span>
                      <span className="text-[#8792a2]">{formatCurrency(g.targetAmount, 'COP')}</span>
                    </div>
                    <div className="h-2.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: pct >= 100 ? '#10b981' : catCfg.color }} />
                    </div>
                    <div className="text-right mt-1">
                      <span className="text-xs font-semibold" style={{ color: pct >= 100 ? '#10b981' : catCfg.color }}>{pct.toFixed(1)}%</span>
                    </div>
                  </div>

                  {/* Stats row */}
                  <div className="flex items-center gap-4 text-xs text-[#425466]">
                    {g.monthlyContribution > 0 && (
                      <div className="flex items-center gap-1">
                        <PiggyBank className="w-3.5 h-3.5 text-[#8792a2]" />
                        <span>{formatCurrency(g.monthlyContribution, 'COP')}/mes</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#8792a2]" />
                      {pct >= 100 ? (
                        <span className="text-emerald-600 font-medium flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Completada</span>
                      ) : monthsNeeded === Infinity ? (
                        <span className="text-amber-600">Sin aporte mensual</span>
                      ) : (
                        <span>{monthsNeeded} meses restantes</span>
                      )}
                    </div>
                    {pct < 100 && monthsNeeded !== Infinity && !isOnTrack && (
                      <div className="flex items-center gap-1 text-red-500">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>No alcanza a la fecha</span>
                      </div>
                    )}
                  </div>
                  {g.notes && <p className="text-xs text-[#8792a2] mt-2 italic">{g.notes}</p>}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
