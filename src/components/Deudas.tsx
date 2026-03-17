import React, { useState, useMemo } from 'react';
import { useStore } from '../store';
import { Plus, Trash2, Edit2, CheckCircle2, CreditCard, TrendingDown, PieChart, X, Target } from 'lucide-react';
import { formatCurrency, convertToCOP, calculateCurrentDebtTotal } from '../utils';
import { Currency, Debt } from '../types';
import { EstrategiaDeudas } from './EstrategiaDeudas';

export function Deudas() {
  const { state, addDebt, updateDebt, deleteDebt } = useStore();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'paid' | 'estrategia'>('active');
  const [filterFortnight, setFilterFortnight] = useState<'all' | '15' | '30'>('all');

  const [newDebt, setNewDebt] = useState({
    name: '',
    type: 'traditional' as 'traditional' | 'single_payment' | 'credit_card',
    totalAmount: '',
    paidAmount: '0',
    monthlyPayment: '',
    currency: 'COP' as Currency,
    interestRate: '',
    paymentPeriod: '15' as '15' | '30',
    isDefaulted: false,
    defaultInterestRate: '',
    defaultDate: '',
    defaultPaymentDate: '',
    negotiationDetails: '',
    creditLimit: '',
    cutoffDay: '',
    paymentDueDay: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDebt.name || !newDebt.totalAmount) return;
    
    const finalMonthlyPayment = newDebt.type === 'single_payment' 
      ? Number(newDebt.totalAmount) 
      : Number(newDebt.monthlyPayment);

    if (newDebt.type !== 'single_payment' && !newDebt.monthlyPayment) return;
    
    const totalAmountNum = Number(newDebt.totalAmount);
    const paidAmountNum = Math.min(Number(newDebt.paidAmount), totalAmountNum);
    
    if (editingId) {
      updateDebt(editingId, {
        name: newDebt.name,
        type: newDebt.type,
        totalAmount: totalAmountNum,
        paidAmount: paidAmountNum,
        monthlyPayment: finalMonthlyPayment,
        currency: newDebt.currency,
        interestRate: Number(newDebt.interestRate || 0),
        paymentPeriod: newDebt.paymentPeriod,
        isDefaulted: newDebt.isDefaulted,
        defaultInterestRate: newDebt.isDefaulted ? Number(newDebt.defaultInterestRate || 0) : undefined,
        defaultDate: newDebt.isDefaulted ? newDebt.defaultDate : undefined,
        defaultPaymentDate: newDebt.isDefaulted ? newDebt.defaultPaymentDate : undefined,
        negotiationDetails: newDebt.negotiationDetails || undefined,
        creditLimit: newDebt.type === 'credit_card' ? Number(newDebt.creditLimit || 0) : undefined,
        cutoffDay: newDebt.type === 'credit_card' ? Number(newDebt.cutoffDay || 0) : undefined,
        paymentDueDay: newDebt.type === 'credit_card' ? Number(newDebt.paymentDueDay || 0) : undefined,
      });
      setEditingId(null);
    } else {
      addDebt({
        name: newDebt.name,
        type: newDebt.type,
        totalAmount: totalAmountNum,
        paidAmount: paidAmountNum,
        monthlyPayment: finalMonthlyPayment,
        currency: newDebt.currency,
        interestRate: Number(newDebt.interestRate || 0),
        paymentPeriod: newDebt.paymentPeriod,
        isDefaulted: newDebt.isDefaulted,
        defaultInterestRate: newDebt.isDefaulted ? Number(newDebt.defaultInterestRate || 0) : undefined,
        defaultDate: newDebt.isDefaulted ? newDebt.defaultDate : undefined,
        defaultPaymentDate: newDebt.isDefaulted ? newDebt.defaultPaymentDate : undefined,
        negotiationDetails: newDebt.negotiationDetails || undefined,
        creditLimit: newDebt.type === 'credit_card' ? Number(newDebt.creditLimit || 0) : undefined,
        cutoffDay: newDebt.type === 'credit_card' ? Number(newDebt.cutoffDay || 0) : undefined,
        paymentDueDay: newDebt.type === 'credit_card' ? Number(newDebt.paymentDueDay || 0) : undefined,
      });
    }
    
    setNewDebt({
      name: '',
      type: 'traditional',
      totalAmount: '',
      paidAmount: '0',
      monthlyPayment: '',
      currency: 'COP',
      interestRate: '',
      paymentPeriod: '15',
      isDefaulted: false,
      defaultInterestRate: '',
      defaultDate: '',
      defaultPaymentDate: '',
      negotiationDetails: '',
      creditLimit: '',
      cutoffDay: '',
      paymentDueDay: '',
    });
    setIsAdding(false);
  };

  const handleEdit = (debt: Debt) => {
    setNewDebt({
      name: debt.name || '',
      type: debt.type || 'traditional',
      totalAmount: debt.totalAmount != null ? debt.totalAmount.toString() : '0',
      paidAmount: debt.paidAmount != null ? debt.paidAmount.toString() : '0',
      monthlyPayment: debt.monthlyPayment != null ? debt.monthlyPayment.toString() : '0',
      currency: debt.currency || 'COP',
      interestRate: debt.interestRate != null ? debt.interestRate.toString() : '0',
      paymentPeriod: debt.paymentPeriod || '15',
      isDefaulted: debt.isDefaulted || false,
      defaultInterestRate: debt.defaultInterestRate != null ? debt.defaultInterestRate.toString() : '',
      defaultDate: debt.defaultDate || '',
      defaultPaymentDate: debt.defaultPaymentDate || '',
      negotiationDetails: debt.negotiationDetails || '',
      creditLimit: debt.creditLimit != null ? debt.creditLimit.toString() : '',
      cutoffDay: debt.cutoffDay != null ? debt.cutoffDay.toString() : '',
      paymentDueDay: debt.paymentDueDay != null ? debt.paymentDueDay.toString() : '',
    });
    setEditingId(debt.id);
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePayment = (id: string, currentPaid: number, monthlyPayment: number, total: number) => {
    const newPaid = Math.min(currentPaid + monthlyPayment, total);
    updateDebt(id, { paidAmount: newPaid });
  };

  const matchesFortnight = (debt: Debt) =>
    filterFortnight === 'all' || debt.paymentPeriod === filterFortnight;

  // Calculations for the dynamic sidebar (respects quincena filter)
  const { totalDebtCOP, totalPaidCOP, totalMonthlyCOP, debtBreakdown } = useMemo(() => {
    let totalD = 0;
    let totalP = 0;
    let totalM = 0;
    const debtsArr: { name: string, amount: number, percentage: number }[] = [];

    state.debts.filter(d => filterFortnight === 'all' || d.paymentPeriod === filterFortnight).forEach(d => {
      const currentTotal = calculateCurrentDebtTotal(d);
      const amountCOP = convertToCOP(currentTotal, d.currency, state.settings.trm);
      const paidCOP = convertToCOP(d.paidAmount, d.currency, state.settings.trm);
      const monthlyCOP = convertToCOP(d.monthlyPayment, d.currency, state.settings.trm);

      totalD += amountCOP;
      totalP += paidCOP;
      totalM += monthlyCOP;

      debtsArr.push({
        name: d.name,
        amount: amountCOP
      } as any);
    });

    const breakdown = debtsArr.map(d => ({
      ...d,
      percentage: totalD > 0 ? (d.amount / totalD) * 100 : 0
    })).sort((a, b) => b.amount - a.amount);

    return { totalDebtCOP: totalD, totalPaidCOP: totalP, totalMonthlyCOP: totalM, debtBreakdown: breakdown };
  }, [state.debts, state.settings.trm, filterFortnight]);

  const overallProgress = totalDebtCOP > 0 ? (totalPaidCOP / totalDebtCOP) * 100 : 0;

  const activeDebts = state.debts.filter(debt => {
    const currentTotal = calculateCurrentDebtTotal(debt);
    return debt.paidAmount < currentTotal && matchesFortnight(debt);
  });

  const paidDebts = state.debts.filter(debt => {
    const currentTotal = calculateCurrentDebtTotal(debt);
    return debt.paidAmount >= currentTotal && matchesFortnight(debt);
  });

  const displayedDebts = activeTab === 'active' ? activeDebts : paidDebts;

  return (
    <div className="pb-24 md:pb-8">
      <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0a2540]">Deudas</h1>
          <p className="text-[#425466] mt-1 text-sm md:text-base">Gestiona tus préstamos, tarjetas de crédito y visualiza tu progreso.</p>
        </div>
        <button 
          onClick={() => {
            setIsAdding(true);
            setEditingId(null);
            setNewDebt({
              name: '',
              type: 'traditional',
              totalAmount: '',
              paidAmount: '0',
              monthlyPayment: '',
              currency: 'COP',
              interestRate: '',
              paymentPeriod: '15',
              isDefaulted: false,
              defaultInterestRate: '',
              defaultDate: '',
              defaultPaymentDate: '',
              negotiationDetails: '',
              creditLimit: '',
              cutoffDay: '',
              paymentDueDay: '',
            });
          }}
          className="hidden md:flex bg-[#0a2540] hover:bg-[#635bff] text-white px-5 py-2.5 rounded-xl font-medium transition-all items-center gap-2 shadow-sm hover:shadow-md"
        >
          <Plus className="w-5 h-5" />
          Nueva Deuda
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        
        {/* LEFT COLUMN: Dynamic Stats Sidebar */}
        <div className="w-full lg:w-1/3 space-y-6 lg:sticky lg:top-8">
          
          {/* Main Total Card */}
          <div className="bg-gradient-to-br from-[#0a2540] to-[#635bff] rounded-3xl p-6 text-white shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-white opacity-10 rounded-full blur-2xl"></div>
            <div className="relative z-10">
              <div className="flex items-center gap-2 text-indigo-100 mb-2">
                <CreditCard className="w-5 h-5" />
                <h2 className="font-medium text-sm uppercase tracking-wider">Deuda Total</h2>
              </div>
              <div className="text-4xl font-bold tracking-tight mb-6">
                {formatCurrency(totalDebtCOP, 'COP')}
              </div>
              
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-indigo-100 flex items-center gap-1.5">Progreso General</span>
                    <span className="font-semibold">{overallProgress.toFixed(1)}%</span>
                  </div>
                  <div className="h-2 w-full bg-black/20 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-emerald-400 rounded-full" 
                      style={{ width: `${overallProgress}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs mt-1.5 text-indigo-200">
                    <span>Pagado: {formatCurrency(totalPaidCOP, 'COP')}</span>
                    <span>Restante: {formatCurrency(totalDebtCOP - totalPaidCOP, 'COP')}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Monthly Payment Card */}
          <div className="bg-white rounded-3xl p-6 border border-[#e2e8f0] shadow-sm flex items-center gap-4">
            <div className="p-3 bg-red-50 rounded-xl">
              <TrendingDown className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-[#8792a2]">Cuota Mensual Total</p>
              <p className="text-xl font-bold text-[#0a2540]">{formatCurrency(totalMonthlyCOP, 'COP')}</p>
            </div>
          </div>

          {/* Debt Breakdown */}
          <div className="bg-white rounded-3xl p-6 border border-[#e2e8f0] shadow-sm">
            <div className="flex items-center gap-2 mb-6">
              <PieChart className="w-5 h-5 text-[#635bff]" />
              <h3 className="font-bold text-[#0a2540]">Distribución de Deuda</h3>
            </div>
            
            {debtBreakdown.length === 0 ? (
              <p className="text-sm text-[#8792a2] text-center py-4">No hay deudas registradas.</p>
            ) : (
              <div className="space-y-5">
                {debtBreakdown.map((debt, index) => {
                  const colors = ['bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-orange-500', 'bg-teal-500'];
                  const colorClass = colors[index % colors.length];
                  
                  return (
                    <div key={debt.name}>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-semibold text-[#425466] truncate pr-2">{debt.name}</span>
                        <div className="text-right shrink-0">
                          <span className="text-sm font-bold text-[#0a2540]">{formatCurrency(debt.amount, 'COP')}</span>
                          <span className="text-xs text-[#8792a2] ml-2">{debt.percentage.toFixed(1)}%</span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-[#f8fafc] rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${colorClass}`} 
                          style={{ width: `${debt.percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Form & List */}
        <div className="w-full lg:w-2/3 space-y-6">
          
          {/* Add/Edit Form */}
          {isAdding && (
            <div className="bg-white p-6 md:p-8 rounded-3xl border border-[#635bff]/30 shadow-lg shadow-indigo-500/5 animate-in fade-in slide-in-from-top-4 duration-300 relative">
              <button 
                onClick={() => { setIsAdding(false); setEditingId(null); }}
                className="absolute top-6 right-6 text-[#8792a2] hover:text-[#0a2540] transition-colors bg-[#f8fafc] p-2 rounded-full hover:bg-[#e2e8f0]"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h2 className="text-xl font-bold text-[#0a2540] mb-6 flex items-center gap-2">
                {editingId ? <Edit2 className="w-5 h-5 text-[#635bff]"/> : <Plus className="w-5 h-5 text-[#635bff]"/>}
                {editingId ? 'Editar Deuda' : 'Nueva Deuda'}
              </h2>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-[#425466]">Tipo de Deuda</label>
                  <div className="flex bg-[#f8fafc] rounded-xl border border-[#e2e8f0] p-1 w-full">
                    <button
                      type="button"
                      onClick={() => setNewDebt({...newDebt, type: 'traditional'})}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${newDebt.type === 'traditional' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#425466] hover:bg-[#e2e8f0]'}`}
                    >
                      Tradicional
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewDebt({...newDebt, type: 'single_payment'})}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${newDebt.type === 'single_payment' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#425466] hover:bg-[#e2e8f0]'}`}
                    >
                      Pago Único
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewDebt({...newDebt, type: 'credit_card'})}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${newDebt.type === 'credit_card' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#425466] hover:bg-[#e2e8f0]'}`}
                    >
                      Tarjeta Crédito
                    </button>
                  </div>
                  {newDebt.type === 'single_payment' && (
                    <p className="text-xs text-[#8792a2] mt-1">
                      Para deudas de pago único (ej. a 15 o 30 días), la cuota será igual al monto total.
                    </p>
                  )}
                  {newDebt.type === 'credit_card' && (
                    <p className="text-xs text-[#8792a2] mt-1">
                      Tarjeta de crédito con cupo, día de corte y fecha límite de pago.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Nombre de la Deuda</label>
                    <input 
                      type="text" 
                      value={newDebt.name}
                      onChange={e => setNewDebt({...newDebt, name: e.target.value})}
                      className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                      placeholder="Ej. Tarjeta de Crédito, Préstamo..."
                      required
                    />
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Monto Total</label>
                    <div className="relative flex">
                      <input 
                        type="number" 
                        value={newDebt.totalAmount}
                        onChange={e => {
                          const val = e.target.value;
                          setNewDebt(prev => ({
                            ...prev, 
                            totalAmount: val,
                            // Auto-update monthly payment if single payment
                            ...(prev.type === 'single_payment' ? { monthlyPayment: val } : {})
                          }));
                        }}
                        className="w-full pl-4 pr-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-l-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all border-r-0"
                        placeholder="0.00"
                        min="0"
                        step="0.01"
                        required
                      />
                      <select 
                        value={newDebt.currency}
                        onChange={e => setNewDebt({...newDebt, currency: e.target.value as Currency})}
                        className="px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-r-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all text-[#0a2540] font-semibold"
                      >
                        <option value="COP">COP</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Monto Pagado a la Fecha</label>
                    <input 
                      type="number" 
                      value={newDebt.paidAmount}
                      onChange={e => setNewDebt({...newDebt, paidAmount: e.target.value})}
                      className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                      placeholder="0.00"
                      min="0"
                      max={newDebt.totalAmount || undefined}
                      step="0.01"
                    />
                  </div>

                  {(newDebt.type === 'traditional' || newDebt.type === 'credit_card') && (
                    <div className="space-y-1.5">
                      <label className="text-sm font-semibold text-[#425466]">
                        {newDebt.type === 'credit_card' ? 'Pago Mínimo Mensual' : 'Cuota Mensual'}
                      </label>
                      <input 
                        type="number" 
                        value={newDebt.monthlyPayment}
                        onChange={e => setNewDebt({...newDebt, monthlyPayment: e.target.value})}
                        className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                        placeholder="0.00"
                        min="0"
                        step="0.01"
                        required
                      />
                    </div>
                  )}

                  {newDebt.type === 'credit_card' && (
                    <>
                      <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-[#425466]">Cupo Total</label>
                        <input
                          type="number"
                          value={newDebt.creditLimit}
                          onChange={e => setNewDebt({...newDebt, creditLimit: e.target.value})}
                          className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                          placeholder="Cupo aprobado"
                          min="0"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-sm font-semibold text-[#425466]">Día de Corte</label>
                          <input
                            type="number"
                            value={newDebt.cutoffDay}
                            onChange={e => setNewDebt({...newDebt, cutoffDay: e.target.value})}
                            className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                            placeholder="1-31"
                            min="1" max="31"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-semibold text-[#425466]">Día Límite Pago</label>
                          <input
                            type="number"
                            value={newDebt.paymentDueDay}
                            onChange={e => setNewDebt({...newDebt, paymentDueDay: e.target.value})}
                            className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                            placeholder="1-31"
                            min="1" max="31"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Tasa de Interés Anual (%)</label>
                    <input 
                      type="number" 
                      value={newDebt.interestRate}
                      onChange={e => setNewDebt({...newDebt, interestRate: e.target.value})}
                      className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                      placeholder="Ej. 15.5"
                      min="0"
                      step="0.01"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Quincena de Pago</label>
                    <div className="flex bg-[#f8fafc] rounded-xl border border-[#e2e8f0] p-1 w-full h-[50px]">
                      <button
                        type="button"
                        onClick={() => setNewDebt({...newDebt, paymentPeriod: '15'})}
                        className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors ${newDebt.paymentPeriod === '15' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#425466] hover:bg-[#e2e8f0]'}`}
                      >
                        Día 15
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewDebt({...newDebt, paymentPeriod: '30'})}
                        className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors ${newDebt.paymentPeriod === '30' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#425466] hover:bg-[#e2e8f0]'}`}
                      >
                        Día 30
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#e2e8f0]">
                  <div className="flex items-center justify-between mb-4">
                    <label className="text-sm font-bold text-[#0a2540] flex items-center gap-2">
                      <TrendingDown className="w-4 h-4 text-red-500" />
                      ¿Deuda en Mora / Negociación?
                    </label>
                    <button
                      type="button"
                      onClick={() => setNewDebt({...newDebt, isDefaulted: !newDebt.isDefaulted})}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${newDebt.isDefaulted ? 'bg-red-500' : 'bg-[#e2e8f0]'}`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${newDebt.isDefaulted ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>

                  {newDebt.isDefaulted && (
                    <div className="space-y-6 bg-red-50/50 p-4 rounded-xl border border-red-100">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1.5">
                          <label className="text-sm font-semibold text-[#425466]">Tasa de Interés de Mora (Mensual %)</label>
                          <input 
                            type="number" 
                            value={newDebt.defaultInterestRate}
                            onChange={e => setNewDebt({...newDebt, defaultInterestRate: e.target.value})}
                            className="w-full px-4 py-3 bg-white border border-red-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                            placeholder="Ej. 2.5"
                            min="0"
                            step="0.01"
                            required={newDebt.isDefaulted}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-semibold text-[#425466]">Fecha de Inicio de Mora</label>
                          <input 
                            type="date" 
                            value={newDebt.defaultDate}
                            onChange={e => setNewDebt({...newDebt, defaultDate: e.target.value})}
                            className="w-full px-4 py-3 bg-white border border-red-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                            required={newDebt.isDefaulted}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-[#425466]">Fecha de Pago Acordada (Opcional)</label>
                        <input 
                          type="date" 
                          value={newDebt.defaultPaymentDate}
                          onChange={e => setNewDebt({...newDebt, defaultPaymentDate: e.target.value})}
                          className="w-full px-4 py-3 bg-white border border-red-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-[#425466]">Detalles de Negociación (Opcional)</label>
                        <textarea 
                          value={newDebt.negotiationDetails}
                          onChange={e => setNewDebt({...newDebt, negotiationDetails: e.target.value})}
                          className="w-full px-4 py-3 bg-white border border-red-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all resize-none h-24"
                          placeholder="Ej. Acuerdo de pago a 3 cuotas, descuento del 20% en intereses..."
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button 
                    type="submit"
                    className="w-full bg-[#0a2540] hover:bg-[#635bff] text-white px-8 py-3.5 rounded-xl font-bold transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                  >
                    {editingId ? 'Guardar Cambios' : 'Añadir Deuda'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Debt List */}
          <div className="space-y-4">
            {/* Quincena Filter */}
            <div className="flex bg-white p-2 rounded-2xl border border-[#e2e8f0] shadow-sm">
              <div className="flex w-full bg-[#f8fafc] p-1 rounded-xl">
                <button
                  onClick={() => setFilterFortnight('all')}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${filterFortnight === 'all' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
                >
                  Todas las quincenas
                </button>
                <button
                  onClick={() => setFilterFortnight('15')}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${filterFortnight === '15' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
                >
                  1ra Q · Día 15
                </button>
                <button
                  onClick={() => setFilterFortnight('30')}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${filterFortnight === '30' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
                >
                  2da Q · Día 30
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex bg-[#f8fafc] rounded-xl border border-[#e2e8f0] p-1 w-full mb-6">
              <button
                onClick={() => setActiveTab('active')}
                className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors ${activeTab === 'active' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
              >
                Deudas Activas ({activeDebts.length})
              </button>
              <button
                onClick={() => setActiveTab('paid')}
                className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors ${activeTab === 'paid' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
              >
                Pagadas / Canceladas ({paidDebts.length})
              </button>
              <button
                onClick={() => setActiveTab('estrategia')}
                className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${activeTab === 'estrategia' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
              >
                <Target className="w-4 h-4" />
                Estrategia
              </button>
            </div>

            {activeTab === 'estrategia' ? (
              <EstrategiaDeudas />
            ) : displayedDebts.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#e2e8f0] p-12 text-center shadow-sm">
                <div className="w-20 h-20 bg-[#f8fafc] rounded-full flex items-center justify-center mx-auto mb-5">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                </div>
                <h3 className="text-xl font-bold text-[#0a2540] mb-2">
                  {activeTab === 'active' ? '¡Libre de deudas!' : 'No hay deudas pagadas'}
                </h3>
                <p className="text-[#8792a2]">
                  {activeTab === 'active' ? 'No tienes deudas activas actualmente.' : 'Aún no has cancelado ninguna deuda.'}
                </p>
              </div>
            ) : (
              displayedDebts.map(debt => {
                const currentTotal = calculateCurrentDebtTotal(debt);
                const progress = Math.min(100, (debt.paidAmount / currentTotal) * 100);
                const isPaidOff = debt.paidAmount >= currentTotal;
                
                return (
                  <div 
                    key={debt.id} 
                    className={`group bg-white p-5 md:p-6 rounded-3xl border ${isPaidOff ? 'border-emerald-200 bg-emerald-50/30' : debt.isDefaulted ? 'border-red-200 bg-red-50/10' : 'border-[#e2e8f0]'} shadow-sm hover:shadow-md transition-all relative overflow-hidden`}
                  >
                    {isPaidOff && (
                      <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-emerald-400"></div>
                    )}
                    {debt.isDefaulted && !isPaidOff && (
                      <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-red-400"></div>
                    )}

                    <div className="flex justify-between items-start mb-5 pr-12">
                      <div>
                        <h3 className="text-lg font-bold text-[#0a2540] flex items-center gap-2 mb-1">
                          {debt.name}
                          {debt.type === 'single_payment' && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                              Pago Único
                            </span>
                          )}
                          {debt.type === 'credit_card' && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">
                              T. Crédito
                            </span>
                          )}
                          {debt.isDefaulted && !isPaidOff && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 bg-red-100 px-1.5 py-0.5 rounded flex items-center gap-1">
                              <TrendingDown className="w-3 h-3" />
                              En Mora
                            </span>
                          )}
                          {isPaidOff && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                        </h3>
                        <div className="flex items-center gap-2 text-xs font-medium text-[#8792a2]">
                          <span className="bg-[#f8fafc] px-2 py-1 rounded-md border border-[#e2e8f0]">
                            Pago Q{debt.paymentPeriod === '15' ? '1' : '2'}
                          </span>
                          {debt.interestRate > 0 && (
                            <span>• {debt.interestRate}% interés anual</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-bold text-[#0a2540]">
                          {formatCurrency(currentTotal, debt.currency)}
                        </div>
                        {debt.isDefaulted && currentTotal > debt.totalAmount && (
                          <div className="text-xs text-red-500 font-medium mt-0.5">
                            + {formatCurrency(currentTotal - debt.totalAmount, debt.currency)} (Mora)
                          </div>
                        )}
                        {debt.currency === 'USD' && (
                          <div className="text-xs text-[#8792a2] mt-0.5">
                            ~ {formatCurrency(convertToCOP(currentTotal, debt.currency, state.settings.trm), 'COP')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mb-5">
                      <div className="flex justify-between text-sm mb-1.5">
                        <span className="font-semibold text-[#425466]">Progreso</span>
                        <span className={`font-bold ${isPaidOff ? 'text-emerald-600' : 'text-[#635bff]'}`}>
                          {progress.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-[#e2e8f0] rounded-full h-2.5 overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${isPaidOff ? 'bg-emerald-500' : 'bg-[#635bff]'}`} 
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-[#8792a2] mt-2 font-medium">
                        <span>Pagado: {formatCurrency(debt.paidAmount, debt.currency)}</span>
                        <span>Restante: {formatCurrency(currentTotal - debt.paidAmount, debt.currency)}</span>
                      </div>
                    </div>

                    {debt.type === 'credit_card' && debt.creditLimit && debt.creditLimit > 0 && (
                      <div className="mb-5 bg-[#f8fafc] rounded-xl p-4 border border-[#e2e8f0]">
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="font-semibold text-[#425466]">Utilización del Cupo</span>
                          <span className={`font-bold ${
                            (debt.totalAmount / debt.creditLimit) * 100 > 60 ? 'text-red-600' :
                            (debt.totalAmount / debt.creditLimit) * 100 > 30 ? 'text-amber-600' : 'text-emerald-600'
                          }`}>
                            {((debt.totalAmount / debt.creditLimit) * 100).toFixed(0)}%
                          </span>
                        </div>
                        <div className="w-full bg-[#e2e8f0] rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              (debt.totalAmount / debt.creditLimit) * 100 > 60 ? 'bg-red-500' :
                              (debt.totalAmount / debt.creditLimit) * 100 > 30 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, (debt.totalAmount / debt.creditLimit) * 100)}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-[#8792a2] mt-1.5">
                          <span>Usado: {formatCurrency(debt.totalAmount, debt.currency)}</span>
                          <span>Cupo: {formatCurrency(debt.creditLimit, debt.currency)}</span>
                        </div>
                        {debt.cutoffDay && debt.paymentDueDay && (
                          <div className="flex gap-4 mt-2 text-[10px] text-[#8792a2]">
                            <span>Corte: día {debt.cutoffDay}</span>
                            <span>Pago: día {debt.paymentDueDay}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {debt.isDefaulted && debt.negotiationDetails && !isPaidOff && (
                      <div className="mb-5 bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800">
                        <span className="font-bold block mb-1 text-amber-900">Detalles de Negociación:</span>
                        {debt.negotiationDetails}
                      </div>
                    )}

                    {debt.isDefaulted && !isPaidOff && (
                      <div className="mb-5 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-800 flex items-center gap-2">
                        <TrendingDown className="w-4 h-4 text-red-600" />
                        <span className="font-bold">Pago programado para:</span>
                        {debt.defaultPaymentDate ? (
                          <span>
                            {new Date(debt.defaultPaymentDate + 'T00:00:00').toLocaleDateString('es-CO', { 
                              day: 'numeric', 
                              month: 'long', 
                              year: 'numeric' 
                            })}
                          </span>
                        ) : (
                          <span>
                            Día {debt.paymentPeriod === '15' ? '15' : '30'} de {new Date().toLocaleString('es-CO', { month: 'long' })}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-4 border-t border-[#e2e8f0] gap-4">
                      <div>
                        <span className="block text-[10px] text-[#8792a2] uppercase tracking-wider font-bold mb-0.5">Cuota Mensual</span>
                        <span className="text-lg font-bold text-[#0a2540]">{formatCurrency(Math.min(debt.monthlyPayment, currentTotal - debt.paidAmount), debt.currency)}</span>
                      </div>
                      
                      {!isPaidOff && (
                        <div className="bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-lg text-xs font-medium text-[#635bff]">
                          Faltan {Math.ceil((currentTotal - debt.paidAmount) / debt.monthlyPayment)} cuotas (aprox. {Math.ceil((currentTotal - debt.paidAmount) / debt.monthlyPayment)} meses)
                        </div>
                      )}
                      
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        {!isPaidOff && (
                          <button 
                            onClick={() => handlePayment(debt.id, debt.paidAmount, Math.min(debt.monthlyPayment, currentTotal - debt.paidAmount), currentTotal)}
                            className="flex-1 sm:flex-none bg-[#f8fafc] hover:bg-[#e2e8f0] text-[#0a2540] px-4 py-2 rounded-xl text-sm font-bold transition-colors border border-[#e2e8f0]"
                          >
                            Registrar Pago
                          </button>
                        )}
                        <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => handleEdit(debt)}
                            className="p-2 text-[#8792a2] hover:text-[#635bff] hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Editar"
                          >
                            <Edit2 className="w-5 h-5" />
                          </button>
                          <button 
                            onClick={() => deleteDebt(debt.id)}
                            className="p-2 text-[#8792a2] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Mobile Floating Action Button */}
      {!isAdding && (
        <button
          onClick={() => {
            setIsAdding(true);
            setEditingId(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="md:hidden fixed bottom-6 right-6 w-14 h-14 bg-[#0a2540] text-white rounded-full shadow-lg shadow-[#0a2540]/30 flex items-center justify-center z-40 hover:scale-105 transition-transform"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}
    </div>
  );
}
