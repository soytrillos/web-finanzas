import React, { useState, useEffect, useMemo } from 'react';
import {
  Gift, Calendar, CreditCard, PiggyBank, Target, Wallet,
  Loader2, Save, Sparkles, TrendingDown, Clock, CheckCircle2,
  AlertCircle, ArrowRight
} from 'lucide-react';
import { useStore } from '../store';
import { primaApi, PrimaStatus, PrimaRecommendation, PrimaAllocation } from '../api';
import { formatCurrency, convertToCOP, simulateDebtPayoff } from '../utils';

export function PrimaStrategy() {
  const { state } = useStore();
  const [status, setStatus] = useState<PrimaStatus | null>(null);
  const [recommendation, setRecommendation] = useState<PrimaRecommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [debtPct, setDebtPct] = useState(30);
  const [savingsPct, setSavingsPct] = useState(30);
  const [goalsPct, setGoalsPct] = useState(20);
  const [freePct, setFreePct] = useState(20);

  const trm = state.settings.trm;

  useEffect(() => {
    Promise.all([primaApi.getStatus(), primaApi.getRecommendation()])
      .then(([s, r]) => {
        setStatus(s);
        setRecommendation(r);
        if (s.allocation.strategy === 'manual') {
          setDebtPct(s.allocation.debt_pct);
          setSavingsPct(s.allocation.savings_pct);
          setGoalsPct(s.allocation.goals_pct);
          setFreePct(s.allocation.free_pct);
        } else {
          setDebtPct(r.debt_pct);
          setSavingsPct(r.savings_pct);
          setGoalsPct(r.goals_pct);
          setFreePct(r.free_pct);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const primaAmount = status?.prima_amount ?? 0;

  const amounts = useMemo(() => ({
    debt: Math.round(primaAmount * debtPct / 100),
    savings: Math.round(primaAmount * savingsPct / 100),
    goals: Math.round(primaAmount * goalsPct / 100),
    free: Math.round(primaAmount * freePct / 100),
  }), [primaAmount, debtPct, savingsPct, goalsPct, freePct]);

  const total = debtPct + savingsPct + goalsPct + freePct;
  const isValid = total === 100;

  const adjustSlider = (setter: (v: number) => void, newVal: number, current: number) => {
    const diff = newVal - current;
    setter(newVal);
    const remaining = 100 - newVal;
    const others = total - current;
    if (others === 0) return;

    if (setter === setDebtPct) {
      const ratio = remaining / (others || 1);
      setSavingsPct(Math.round(savingsPct * ratio));
      setGoalsPct(Math.round(goalsPct * ratio));
      setFreePct(100 - newVal - Math.round(savingsPct * ratio) - Math.round(goalsPct * ratio));
    } else if (setter === setSavingsPct) {
      const ratio = remaining / (others || 1);
      setDebtPct(Math.round(debtPct * ratio));
      setGoalsPct(Math.round(goalsPct * ratio));
      setFreePct(100 - newVal - Math.round(debtPct * ratio) - Math.round(goalsPct * ratio));
    } else if (setter === setGoalsPct) {
      const ratio = remaining / (others || 1);
      setDebtPct(Math.round(debtPct * ratio));
      setSavingsPct(Math.round(savingsPct * ratio));
      setFreePct(100 - newVal - Math.round(debtPct * ratio) - Math.round(savingsPct * ratio));
    } else {
      const ratio = remaining / (others || 1);
      setDebtPct(Math.round(debtPct * ratio));
      setSavingsPct(Math.round(savingsPct * ratio));
      setGoalsPct(100 - newVal - Math.round(debtPct * ratio) - Math.round(savingsPct * ratio));
    }
  };

  const debtImpact = useMemo(() => {
    if (state.debts.length === 0 || amounts.debt === 0) return null;
    const withoutPrima = simulateDebtPayoff(state.debts, trm, 'avalanche', 0);
    const withPrima = simulateDebtPayoff(state.debts, trm, 'avalanche', 0, amounts.debt);
    return {
      monthsWithout: withoutPrima.totalMonths,
      monthsWith: withPrima.totalMonths,
      monthsSaved: withoutPrima.totalMonths - withPrima.totalMonths,
      interestSaved: withoutPrima.totalInterestPaid - withPrima.totalInterestPaid,
    };
  }, [state.debts, trm, amounts.debt]);

  const savingsImpact = useMemo(() => {
    const monthlyFixed = state.expenses
      .filter(e => e.isObligation)
      .reduce((a, e) => a + convertToCOP(e.amount, e.currency, trm), 0);
    const monthlyDebt = state.debts.reduce(
      (a, d) => a + convertToCOP(d.monthlyPayment, d.currency, trm), 0
    );
    const monthlyNeed = monthlyFixed + monthlyDebt;
    if (monthlyNeed === 0) return null;

    const currentSavings = state.savings.actualCOP + state.savings.actualUSD * trm;
    const currentMonths = currentSavings / monthlyNeed;
    const afterMonths = (currentSavings + amounts.savings) / monthlyNeed;
    return {
      currentMonths: Math.round(currentMonths * 10) / 10,
      afterMonths: Math.round(afterMonths * 10) / 10,
      monthsAdded: Math.round((afterMonths - currentMonths) * 10) / 10,
    };
  }, [state.expenses, state.debts, state.savings, trm, amounts.savings]);

  const goalsImpact = useMemo(() => {
    if (!state.goals || state.goals.length === 0 || amounts.goals === 0) return null;
    const sorted = [...state.goals].sort((a, b) => {
      const prio = { urgente: 0, importante: 1, deseable: 2 };
      return (prio[a.priority as keyof typeof prio] ?? 2) - (prio[b.priority as keyof typeof prio] ?? 2);
    });
    const topGoals = sorted.slice(0, 3).map(g => {
      const remaining = g.targetAmount - g.currentAmount;
      const monthsWithout = g.monthlyContribution > 0 ? Math.ceil(remaining / g.monthlyContribution) : 999;
      const primaPerGoal = amounts.goals / Math.min(3, sorted.length);
      const monthsWith = g.monthlyContribution > 0
        ? Math.ceil((remaining - primaPerGoal * 2) / g.monthlyContribution)
        : 999;
      return {
        name: g.name,
        remaining,
        monthsWithout: Math.max(0, monthsWithout),
        monthsWith: Math.max(0, monthsWith),
      };
    });
    return topGoals;
  }, [state.goals, amounts.goals]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await primaApi.updateAllocation({
        debt_pct: debtPct,
        savings_pct: savingsPct,
        goals_pct: goalsPct,
        free_pct: freePct,
        strategy: 'manual',
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const applyRecommendation = () => {
    if (!recommendation) return;
    setDebtPct(recommendation.debt_pct);
    setSavingsPct(recommendation.savings_pct);
    setGoalsPct(recommendation.goals_pct);
    setFreePct(recommendation.free_pct);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-[#635bff]" />
      </div>
    );
  }

  const sliders = [
    { label: 'Pago de Deudas', pct: debtPct, setter: setDebtPct, amount: amounts.debt, icon: CreditCard, color: 'text-red-600', bg: 'bg-red-500', bgLight: 'bg-red-50' },
    { label: 'Ahorro / Emergencia', pct: savingsPct, setter: setSavingsPct, amount: amounts.savings, icon: PiggyBank, color: 'text-emerald-600', bg: 'bg-emerald-500', bgLight: 'bg-emerald-50' },
    { label: 'Metas Financieras', pct: goalsPct, setter: setGoalsPct, amount: amounts.goals, icon: Target, color: 'text-blue-600', bg: 'bg-blue-500', bgLight: 'bg-blue-50' },
    { label: 'Libre Disposición', pct: freePct, setter: setFreePct, amount: amounts.free, icon: Wallet, color: 'text-purple-600', bg: 'bg-purple-500', bgLight: 'bg-purple-50' },
  ];

  return (
    <div className="pb-24 md:pb-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#0a2540] flex items-center gap-2">
          <Gift className="w-7 h-7 text-[#635bff]" />
          Estrategia de Prima
        </h1>
        <p className="text-[#425466] mt-1 text-sm">
          Planifica cómo distribuir tu prima de servicios para maximizar tu salud financiera.
        </p>
      </div>

      {/* Status Card */}
      <div className="mb-8 bg-gradient-to-r from-[#635bff] to-[#5851db] rounded-2xl p-6 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />
        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sm text-white/70 mb-1">Tu Prima Estimada</p>
            <p className="text-3xl font-bold">{formatCurrency(primaAmount, 'COP')}</p>
            <p className="text-xs text-white/60 mt-1">Basado en tu salario registrado</p>
          </div>
          <div>
            <p className="text-sm text-white/70 mb-1">Próximo Pago</p>
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-white/80" />
              <p className="text-lg font-semibold">
                {status ? new Date(status.next_payment_date + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
              </p>
            </div>
            <p className="text-xs text-white/60 mt-1">
              {status?.semester === 'primer_semestre' ? 'Prima de junio' : 'Prima de diciembre'}
            </p>
          </div>
          <div>
            <p className="text-sm text-white/70 mb-1">Cuenta Regresiva</p>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-yellow-300" />
              <p className="text-3xl font-bold">{status?.days_until_payment ?? 0}</p>
              <p className="text-sm text-white/80">días</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recommendation */}
      {recommendation && (
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-5">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 rounded-xl shrink-0">
              <Sparkles className="w-5 h-5 text-amber-600" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-amber-900 text-sm mb-1">Recomendación basada en tu perfil</p>
              <p className="text-amber-800 text-sm">{recommendation.reason}</p>
              {recommendation.details.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {recommendation.details.map((d, i) => (
                    <li key={i} className="text-xs text-amber-700 flex items-center gap-1.5">
                      <ArrowRight className="w-3 h-3 shrink-0" /> {d}
                    </li>
                  ))}
                </ul>
              )}
              <button
                onClick={applyRecommendation}
                className="mt-3 px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium rounded-lg transition-colors"
              >
                Aplicar recomendación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Allocation Sliders */}
      <div className="mb-8 bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-[#0a2540]">Distribución de tu Prima</h2>
          <div className="flex items-center gap-2">
            {!isValid && (
              <span className="text-xs text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Debe sumar 100% (actual: {total}%)
              </span>
            )}
            <button
              onClick={handleSave}
              disabled={!isValid || saving}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#635bff] hover:bg-[#5851db] text-white text-sm font-medium rounded-lg disabled:opacity-40 transition-colors"
            >
              {saved ? <CheckCircle2 className="w-4 h-4" /> : saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saved ? 'Guardado' : 'Guardar'}
            </button>
          </div>
        </div>

        {/* Distribution bar */}
        <div className="h-4 rounded-full overflow-hidden flex mb-6">
          {sliders.map((s, i) => (
            <div key={i} className={`${s.bg} transition-all`} style={{ width: `${s.pct}%` }} />
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sliders.map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={i} className={`p-4 rounded-xl border border-[#e2e8f0] ${s.bgLight}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${s.color}`} />
                    <span className="text-sm font-semibold text-[#0a2540]">{s.label}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-bold text-[#0a2540]">{s.pct}%</span>
                    <p className="text-xs text-[#8792a2]">{formatCurrency(s.amount, 'COP')}</p>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={s.pct}
                  onChange={e => adjustSlider(s.setter, Number(e.target.value), s.pct)}
                  className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-[#635bff]"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Impact Simulation */}
      <h2 className="text-lg font-semibold text-[#0a2540] mb-4">Impacto de tu Distribución</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {/* Debt impact */}
        <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 bg-red-50 rounded-lg">
              <TrendingDown className="w-4 h-4 text-red-600" />
            </div>
            <h3 className="text-sm font-semibold text-[#0a2540]">Impacto en Deudas</h3>
          </div>
          {debtImpact && debtImpact.monthsSaved > 0 ? (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#425466]">Sin prima</span>
                <span className="font-medium text-[#0a2540]">{debtImpact.monthsWithout} meses</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#425466]">Con prima</span>
                <span className="font-medium text-emerald-600">{debtImpact.monthsWith} meses</span>
              </div>
              <div className="pt-2 border-t border-[#e2e8f0]">
                <p className="text-xs text-emerald-700 font-semibold">
                  Ahorras {debtImpact.monthsSaved} meses y {formatCurrency(debtImpact.interestSaved, 'COP')} en intereses
                </p>
              </div>
            </div>
          ) : amounts.debt === 0 ? (
            <p className="text-sm text-[#8792a2]">No asignaste porcentaje a deudas.</p>
          ) : (
            <p className="text-sm text-[#8792a2]">No tienes deudas activas.</p>
          )}
        </div>

        {/* Savings impact */}
        <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 bg-emerald-50 rounded-lg">
              <PiggyBank className="w-4 h-4 text-emerald-600" />
            </div>
            <h3 className="text-sm font-semibold text-[#0a2540]">Impacto en Ahorro</h3>
          </div>
          {savingsImpact ? (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#425466]">Fondo actual</span>
                <span className="font-medium text-[#0a2540]">{savingsImpact.currentMonths} meses</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#425466]">Con prima</span>
                <span className="font-medium text-emerald-600">{savingsImpact.afterMonths} meses</span>
              </div>
              <div className="pt-2 border-t border-[#e2e8f0]">
                <p className="text-xs text-emerald-700 font-semibold">
                  +{savingsImpact.monthsAdded} meses de cobertura ({formatCurrency(amounts.savings, 'COP')})
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#8792a2]">Registra tus gastos fijos para ver el impacto.</p>
          )}
        </div>

        {/* Goals impact */}
        <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Target className="w-4 h-4 text-blue-600" />
            </div>
            <h3 className="text-sm font-semibold text-[#0a2540]">Impacto en Metas</h3>
          </div>
          {goalsImpact && goalsImpact.length > 0 ? (
            <div className="space-y-2">
              {goalsImpact.map((g, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="text-[#425466] truncate mr-2">{g.name}</span>
                  <span className="font-medium text-blue-600 whitespace-nowrap shrink-0">
                    {g.monthsWithout > g.monthsWith
                      ? `-${g.monthsWithout - g.monthsWith} meses`
                      : 'Sin cambio'}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-[#e2e8f0]">
                <p className="text-xs text-blue-700 font-semibold">
                  {formatCurrency(amounts.goals, 'COP')} aplicados a metas (2x al año)
                </p>
              </div>
            </div>
          ) : amounts.goals === 0 ? (
            <p className="text-sm text-[#8792a2]">No asignaste porcentaje a metas.</p>
          ) : (
            <p className="text-sm text-[#8792a2]">No tienes metas registradas.</p>
          )}
        </div>
      </div>

      {/* Summary */}
      <div className="bg-[#f8fafc] rounded-2xl border border-[#e2e8f0] p-6">
        <h3 className="text-sm font-semibold text-[#0a2540] mb-3">Resumen Anual de Primas</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div>
            <p className="text-xs text-[#8792a2]">Total anual (2 primas)</p>
            <p className="text-lg font-bold text-[#0a2540]">{formatCurrency(primaAmount * 2, 'COP')}</p>
          </div>
          <div>
            <p className="text-xs text-[#8792a2]">A deudas</p>
            <p className="text-lg font-bold text-red-600">{formatCurrency(amounts.debt * 2, 'COP')}</p>
          </div>
          <div>
            <p className="text-xs text-[#8792a2]">A ahorro</p>
            <p className="text-lg font-bold text-emerald-600">{formatCurrency(amounts.savings * 2, 'COP')}</p>
          </div>
          <div>
            <p className="text-xs text-[#8792a2]">A metas</p>
            <p className="text-lg font-bold text-blue-600">{formatCurrency(amounts.goals * 2, 'COP')}</p>
          </div>
          <div>
            <p className="text-xs text-[#8792a2]">Libre</p>
            <p className="text-lg font-bold text-purple-600">{formatCurrency(amounts.free * 2, 'COP')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
