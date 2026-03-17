import React, { useState, useMemo, useEffect } from 'react';
import { useStore } from '../store';
import { simulateDebtPayoff, formatCurrency } from '../utils';
import { TrendingDown, Zap, Snowflake, Calendar, DollarSign, ArrowRight, Gift } from 'lucide-react';
import { addMonths, format } from 'date-fns';
import { es } from 'date-fns/locale';
import { primaApi } from '../api';

export function EstrategiaDeudas() {
  const { state } = useStore();
  const trm = state.settings.trm;

  const [extraMonthly, setExtraMonthly] = useState(0);
  const [selectedMethod, setSelectedMethod] = useState<'avalanche' | 'snowball'>('avalanche');
  const [includePrima, setIncludePrima] = useState(false);
  const [primaDebtAmount, setPrimaDebtAmount] = useState(0);

  useEffect(() => {
    primaApi.getStatus()
      .then(s => {
        const debtAmount = Math.round(s.prima_amount * s.allocation.debt_pct / 100);
        setPrimaDebtAmount(debtAmount);
      })
      .catch(() => {});
  }, []);

  const semiannualExtra = includePrima ? primaDebtAmount : 0;

  const avalanche = useMemo(
    () => simulateDebtPayoff(state.debts, trm, 'avalanche', extraMonthly, semiannualExtra),
    [state.debts, trm, extraMonthly, semiannualExtra],
  );
  const snowball = useMemo(
    () => simulateDebtPayoff(state.debts, trm, 'snowball', extraMonthly, semiannualExtra),
    [state.debts, trm, extraMonthly, semiannualExtra],
  );

  const current = selectedMethod === 'avalanche' ? avalanche : snowball;
  const interestSaved = snowball.totalInterestPaid - avalanche.totalInterestPaid;
  const freeDate = addMonths(new Date(), current.totalMonths);

  if (state.debts.filter(d => d.paidAmount < d.totalAmount).length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mb-4">
          <TrendingDown className="w-8 h-8 text-emerald-500" />
        </div>
        <h3 className="text-lg font-semibold text-[#0a2540]">Sin deudas activas</h3>
        <p className="text-sm text-[#425466] mt-1">No tienes deudas pendientes. Excelente estado financiero.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Method Toggle */}
      <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-5">
        <h3 className="text-base font-semibold text-[#0a2540] mb-4">Estrategia de Pago</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          <button
            onClick={() => setSelectedMethod('avalanche')}
            className={`flex items-start gap-3 p-4 rounded-xl border-2 transition-all text-left ${
              selectedMethod === 'avalanche'
                ? 'border-[#635bff] bg-indigo-50'
                : 'border-[#e2e8f0] bg-white hover:border-[#c7d2fe]'
            }`}
          >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              selectedMethod === 'avalanche' ? 'bg-[#635bff]' : 'bg-[#f1f5f9]'
            }`}>
              <Zap className={`w-5 h-5 ${selectedMethod === 'avalanche' ? 'text-white' : 'text-[#8792a2]'}`} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0a2540]">Avalancha</p>
              <p className="text-xs text-[#425466] mt-0.5">Pagar primero la deuda con mayor tasa de interés. Minimiza el total de intereses pagados.</p>
            </div>
          </button>
          <button
            onClick={() => setSelectedMethod('snowball')}
            className={`flex items-start gap-3 p-4 rounded-xl border-2 transition-all text-left ${
              selectedMethod === 'snowball'
                ? 'border-[#635bff] bg-indigo-50'
                : 'border-[#e2e8f0] bg-white hover:border-[#c7d2fe]'
            }`}
          >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              selectedMethod === 'snowball' ? 'bg-[#635bff]' : 'bg-[#f1f5f9]'
            }`}>
              <Snowflake className={`w-5 h-5 ${selectedMethod === 'snowball' ? 'text-white' : 'text-[#8792a2]'}`} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0a2540]">Bola de Nieve</p>
              <p className="text-xs text-[#425466] mt-0.5">Pagar primero la deuda con menor saldo. Mayor motivación al ver deudas liquidadas rápido.</p>
            </div>
          </button>
        </div>

        {/* Extra budget input */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3">
          <div className="flex-1 space-y-1">
            <label className="text-xs font-medium text-[#425466]">Presupuesto extra mensual (adicional a cuotas mínimas)</label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#8792a2]">$</span>
              <input
                type="number"
                value={extraMonthly || ''}
                onChange={e => setExtraMonthly(Number(e.target.value) || 0)}
                className="w-48 px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]"
                placeholder="0"
              />
              <span className="text-xs text-[#8792a2]">COP/mes</span>
            </div>
          </div>
          {primaDebtAmount > 0 && (
            <div className="flex items-center gap-3 px-4 py-3 bg-indigo-50 rounded-xl border border-indigo-200">
              <input
                type="checkbox"
                id="include-prima"
                checked={includePrima}
                onChange={e => setIncludePrima(e.target.checked)}
                className="w-4 h-4 accent-[#635bff] rounded"
              />
              <label htmlFor="include-prima" className="flex items-center gap-2 text-sm cursor-pointer">
                <Gift className="w-4 h-4 text-[#635bff]" />
                <span className="text-[#0a2540] font-medium">
                  Incluir prima ({formatCurrency(primaDebtAmount, 'COP')} en Jun y Dic)
                </span>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Comparison Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4 text-center">
          <Calendar className="w-5 h-5 text-[#635bff] mx-auto mb-2" />
          <p className="text-xs text-[#8792a2] mb-1">Libre de deudas en</p>
          <p className="text-xl font-bold text-[#0a2540]">{current.totalMonths} meses</p>
          <p className="text-xs text-[#425466] mt-0.5">
            {format(freeDate, 'MMMM yyyy', { locale: es })}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4 text-center">
          <DollarSign className="w-5 h-5 text-red-500 mx-auto mb-2" />
          <p className="text-xs text-[#8792a2] mb-1">Total intereses ({selectedMethod === 'avalanche' ? 'Avalancha' : 'Bola de Nieve'})</p>
          <p className="text-xl font-bold text-red-600">{formatCurrency(current.totalInterestPaid, 'COP')}</p>
        </div>
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4 text-center">
          <TrendingDown className="w-5 h-5 text-emerald-500 mx-auto mb-2" />
          <p className="text-xs text-[#8792a2] mb-1">Avalancha ahorra vs Bola de Nieve</p>
          <p className={`text-xl font-bold ${interestSaved > 0 ? 'text-emerald-600' : 'text-[#0a2540]'}`}>
            {interestSaved > 0 ? formatCurrency(interestSaved, 'COP') : '$0'}
          </p>
        </div>
      </div>

      {/* Priority Table */}
      <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#e2e8f0]">
          <h3 className="text-sm font-semibold text-[#0a2540]">
            Orden de prioridad — {selectedMethod === 'avalanche' ? 'Avalancha' : 'Bola de Nieve'}
          </h3>
          <p className="text-xs text-[#8792a2] mt-0.5">Las deudas se pagan en este orden. Al terminar una, su cuota se suma a la siguiente.</p>
        </div>
        <div className="divide-y divide-[#f1f5f9]">
          {current.orderedDebts.map((debt, idx) => (
            <div key={debt.id} className="flex items-center gap-4 p-4 hover:bg-[#f8fafc] transition-colors">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                idx === 0 ? 'bg-[#635bff] text-white' : 'bg-[#f1f5f9] text-[#425466]'
              }`}>
                {idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#0a2540]">{debt.name}</span>
                  {idx === 0 && (
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-indigo-100 text-[#635bff] uppercase">
                      Prioridad
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#8792a2] mt-0.5">{debt.priorityReason}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold text-[#0a2540]">{debt.monthsToPayoff} meses</p>
                <p className="text-xs text-red-500">Int: {formatCurrency(debt.totalInterestPaid, 'COP')}</p>
              </div>
              {idx < current.orderedDebts.length - 1 && (
                <ArrowRight className="w-4 h-4 text-[#e2e8f0] shrink-0 hidden sm:block" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
