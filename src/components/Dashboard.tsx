import React, { useMemo, useState, useEffect } from 'react';
import { useStore } from '../store';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend, ComposedChart, Line } from 'recharts';
import { ArrowUpRight, ArrowDownRight, DollarSign, Wallet, Edit2, Save, Settings as SettingsIcon, Eye, EyeOff, CheckCircle2, AlertCircle, MessageSquare, Scale, CreditCard, Filter, X as XIcon, AlertOctagon, Info, ChevronDown, ChevronUp, Landmark, Target, FileText, Lightbulb, Gift, ArrowRight } from 'lucide-react';
import { formatCurrency, convertToCOP, calculateCurrentDebtTotal, calculateHealthScore, generateAlerts, FinancialAlert, calculateImpuestoRenta, UVT_2026 } from '../utils';
import { tipsApi, FinancialTip, primaApi, PrimaStatus } from '../api';
import { subMonths, addMonths, startOfMonth, endOfMonth, isWithinInterval, format } from 'date-fns';
import { es } from 'date-fns/locale';
import { ExtraIncome } from '../types';
import { SaludFinanciera } from './SaludFinanciera';

function appliesToPeriod(extra: ExtraIncome, year: number, month: number, fortnight: 'all' | '15' | '30'): boolean {
  // Check fortnight filter first
  if (fortnight !== 'all' && extra.paymentPeriod && extra.paymentPeriod !== fortnight) return false;

  if (extra.recurrence === 'monthly') return true;

  if (extra.recurrence === 'once') {
    if (!extra.date) return false;
    const d = new Date(extra.date);
    if (d.getFullYear() !== year || d.getMonth() !== month) return false;
    if (fortnight === '15') return d.getDate() <= 15;
    if (fortnight === '30') return d.getDate() > 15;
    return true;
  }

  if (extra.recurrence === 'semiannual' || extra.recurrence === 'annual') {
    if (!extra.months || !extra.months.includes(month)) return false;
    return true;
  }

  return false;
}

export function Dashboard({ onNavigate }: { onNavigate?: (path: string) => void }) {
  const { state, updateIncome, updateSettings, addPaymentRecord, updatePaymentRecord } = useStore();
  const [isEditingIncome, setIsEditingIncome] = useState(false);
  const [isEditingSettings, setIsEditingSettings] = useState(false);
  
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth()); // 0-11
  const [selectedFortnight, setSelectedFortnight] = useState<'all' | '15' | '30'>('all');

  const [incomeForm, setIncomeForm] = useState({
    firstHalfCOP: state.income.firstHalfCOP.toString(),
    secondHalfCOP: state.income.secondHalfCOP.toString(),
    firstHalfUSD: state.income.firstHalfUSD.toString(),
    secondHalfUSD: state.income.secondHalfUSD.toString()
  });

  const [settingsForm, setSettingsForm] = useState({
    trm: state.settings.trm.toString()
  });

  const handleSaveIncome = () => {
    updateIncome({
      firstHalfCOP: Number(incomeForm.firstHalfCOP) || 0,
      secondHalfCOP: Number(incomeForm.secondHalfCOP) || 0,
      firstHalfUSD: Number(incomeForm.firstHalfUSD) || 0,
      secondHalfUSD: Number(incomeForm.secondHalfUSD) || 0
    });
    setIsEditingIncome(false);
  };

  const handleSaveSettings = () => {
    updateSettings({
      trm: Number(settingsForm.trm) || 3950
    });
    setIsEditingSettings(false);
  };

  const toggleDashboardDetails = () => {
    updateSettings({
      hideDashboardDetails: !state.settings.hideDashboardDetails
    });
  };

  const trm = state.settings.trm;
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set());
  const [alertsExpanded, setAlertsExpanded] = useState(true);

  const healthScore = useMemo(() => calculateHealthScore(state, trm), [state, trm]);
  const allAlerts = useMemo(() => generateAlerts(state, trm), [state, trm]);
  const alerts = allAlerts.filter(a => !dismissedAlerts.has(a.id));
  const taxResult = useMemo(
    () => calculateImpuestoRenta(state.taxProfile, state.taxProfile?.uvtValue || UVT_2026),
    [state.taxProfile]
  );
  const hasCritical = alerts.some(a => a.severity === 'critical');

  // Filtered Income (base salary)
  const totalIncomeCOP = selectedFortnight === 'all' ? state.income.firstHalfCOP + state.income.secondHalfCOP : (selectedFortnight === '15' ? state.income.firstHalfCOP : state.income.secondHalfCOP);
  const totalIncomeUSD = selectedFortnight === 'all' ? state.income.firstHalfUSD + state.income.secondHalfUSD : (selectedFortnight === '15' ? state.income.firstHalfUSD : state.income.secondHalfUSD);
  const baseIncome = totalIncomeCOP + (totalIncomeUSD * trm);

  // Extra incomes for selected period
  const extraThisPeriod = (state.extraIncomes || []).filter(e => appliesToPeriod(e, selectedYear, selectedMonth, selectedFortnight));
  const extraIncomeAmount = extraThisPeriod.reduce((acc, e) => acc + convertToCOP(e.amount, e.currency, trm), 0);
  const totalIncome = baseIncome + extraIncomeAmount;
  
  // Filtered Expenses (Variable)
  const filteredVariableExpenses = state.expenses.filter(e => {
    if (e.isObligation) return false;
    if (!e.date) return false;
    const eDate = new Date(e.date);
    const isSameYear = eDate.getFullYear() === selectedYear;
    const isSameMonth = eDate.getMonth() === selectedMonth;
    if (!isSameYear || !isSameMonth) return false;
    
    if (selectedFortnight === 'all') return true;
    const day = eDate.getDate();
    if (selectedFortnight === '15') return day <= 15;
    return day > 15;
  });
  const actualVariableExpenses = filteredVariableExpenses.reduce((acc, e) => acc + convertToCOP(e.amount, e.currency, trm), 0);

  // Filtered Obligations (Projected)
  const projectedObligations = state.expenses
    .filter(e => e.isObligation)
    .filter(e => selectedFortnight === 'all' || e.paymentPeriod === selectedFortnight)
    .reduce((acc, e) => acc + convertToCOP(e.amount, e.currency, trm), 0);

  const projectedDebts = state.debts
    .filter(d => selectedFortnight === 'all' || d.paymentPeriod === selectedFortnight)
    .filter(d => d.paidAmount < calculateCurrentDebtTotal(d))
    .reduce((acc, d) => acc + convertToCOP(Math.min(d.monthlyPayment, calculateCurrentDebtTotal(d) - d.paidAmount), d.currency, trm), 0);

  // Gastos y Obligaciones (sin deudas): obligaciones fijas + gastos variables
  const totalGastosObligaciones = projectedObligations + actualVariableExpenses;
  const totalDeudas = projectedDebts;

  // Actual Payments (Obligations & Debts)
  const periodPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const filteredPaymentRecords = state.paymentRecords?.filter(r => {
    if (!r.period.startsWith(periodPrefix)) return false;
    if (selectedFortnight === 'all') return true;
    return r.period.endsWith(`-${selectedFortnight}`);
  }) || [];

  const actualObligationPayments = filteredPaymentRecords
    .filter(r => r.status === 'paid')
    .reduce((acc, r) => acc + r.amount, 0);
  const paidGastos = filteredPaymentRecords
    .filter(r => r.status === 'paid' && r.type === 'expense')
    .reduce((acc, r) => acc + r.amount, 0);
  const paidDeudas = filteredPaymentRecords
    .filter(r => r.status === 'paid' && r.type === 'debt')
    .reduce((acc, r) => acc + r.amount, 0);

  // GMF (4x1000) automatic calculation
  const gmfAmount = state.settings.gmfEnabled
    ? Math.max(0, (totalGastosObligaciones + totalDeudas - (state.settings.gmfExemptAmount || 0))) * 0.004
    : 0;

  // Disponible = Ingreso - (Gastos + Deudas + GMF)
  const remainingIncome = totalIncome - (totalGastosObligaciones + totalDeudas + gmfAmount);

  // Net worth
  const totalAssetsCOP = (state.assets || []).reduce((a, asset) => a + convertToCOP(asset.value, asset.currency, trm), 0);
  const totalDebtsCOP = state.debts.reduce((a, d) => {
    const current = calculateCurrentDebtTotal(d);
    return a + convertToCOP(Math.max(0, current - d.paidAmount), d.currency, trm);
  }, 0);
  const netWorth = totalAssetsCOP - totalDebtsCOP;

  // Quincena: gastos (obligaciones fijas) y deudas separados
  const gastosQ1 = state.expenses.filter(e => e.isObligation && e.paymentPeriod === '15').reduce((a, b) => a + convertToCOP(b.amount, b.currency, trm), 0);
  const deudasQ1 = state.debts.filter(d => d.paymentPeriod === '15' && d.paidAmount < calculateCurrentDebtTotal(d)).reduce((a, b) => a + convertToCOP(Math.min(b.monthlyPayment, calculateCurrentDebtTotal(b) - b.paidAmount), b.currency, trm), 0);
  const gastosQ2 = state.expenses.filter(e => e.isObligation && e.paymentPeriod === '30').reduce((a, b) => a + convertToCOP(b.amount, b.currency, trm), 0);
  const deudasQ2 = state.debts.filter(d => d.paymentPeriod === '30' && d.paidAmount < calculateCurrentDebtTotal(d)).reduce((a, b) => a + convertToCOP(Math.min(b.monthlyPayment, calculateCurrentDebtTotal(b) - b.paidAmount), b.currency, trm), 0);

  const expensesByCategory = useMemo(() => {
    const categories: Record<string, number> = {};
    state.expenses.forEach(exp => {
      categories[exp.category] = (categories[exp.category] || 0) + convertToCOP(exp.amount, exp.currency, trm);
    });
    return Object.entries(categories)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [state.expenses, trm]);

  const [chartView, setChartView] = useState<'historical' | 'projected'>('historical');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<{ id: string, relatedId: string, type: 'expense' | 'debt', name: string, amount: number, periodKey: string } | null>(null);
  const [paymentNote, setPaymentNote] = useState('');
  const [dailyTip, setDailyTip] = useState<FinancialTip | null>(null);
  const [primaStatus, setPrimaStatus] = useState<PrimaStatus | null>(null);

  useEffect(() => {
    tipsApi.getTipOfDay().then(data => setDailyTip(data.tip)).catch(() => {});
    const currentMonth = new Date().getMonth();
    if ([4, 5, 10, 11].includes(currentMonth)) {
      primaApi.getStatus().then(setPrimaStatus).catch(() => {});
    }
  }, []);

  const chartData = useMemo(() => {
    const data = [];
    const now = new Date();
    const monthlyIncome = state.income.firstHalfCOP + state.income.secondHalfCOP + ((state.income.firstHalfUSD + state.income.secondHalfUSD) * trm);
    
    // Calculate total fixed obligations for projection
    const fixedObligations = state.expenses.filter(e => e.isObligation).reduce((a, b) => a + convertToCOP(b.amount, b.currency, trm), 0) +
                             state.debts.filter(d => d.paidAmount < calculateCurrentDebtTotal(d)).reduce((a, b) => a + convertToCOP(Math.min(b.monthlyPayment, calculateCurrentDebtTotal(b) - b.paidAmount), b.currency, trm), 0);

    if (chartView === 'historical') {
      // Find earliest date
      const earliestExpenseDate = state.expenses.reduce((earliest, exp) => {
        if (!exp.date) return earliest;
        const expDate = new Date(exp.date);
        return expDate < earliest ? expDate : earliest;
      }, new Date());

      const earliestPaymentDate = state.paymentRecords?.reduce((earliest, rec) => {
        if (!rec.period) return earliest;
        const recDate = new Date(rec.period);
        return recDate < earliest ? recDate : earliest;
      }, new Date()) || new Date();

      const earliestDate = earliestExpenseDate < earliestPaymentDate ? earliestExpenseDate : earliestPaymentDate;
      
      const hasHistoricalData = state.expenses.length > 0 || (state.paymentRecords && state.paymentRecords.length > 0);

      if (!hasHistoricalData) {
        return [];
      }

      // If no expenses, just show current month
      const monthsDiff = Math.max(0, (now.getFullYear() - earliestDate.getFullYear()) * 12 + (now.getMonth() - earliestDate.getMonth()));
      const monthsToShow = Math.min(12, monthsDiff + 1); // Show up to 12 months

      for (let i = monthsToShow - 1; i >= 0; i--) {
        const monthDate = subMonths(now, i);
        const start = startOfMonth(monthDate);
        const end = endOfMonth(monthDate);
        const periodPrefix = format(monthDate, 'yyyy-MM');
        
        const variableForMonth = state.expenses
          .filter(e => !e.isObligation)
          .filter(e => {
            if (!e.date) return false;
            const eDate = new Date(e.date);
            return isWithinInterval(eDate, { start, end });
          })
          .reduce((acc, e) => acc + convertToCOP(e.amount, e.currency, trm), 0);
          
        const paymentsForMonth = state.paymentRecords?.filter(r => r.period.startsWith(periodPrefix) && r.status === 'paid').reduce((acc, r) => acc + r.amount, 0) || 0;
          
        const totalMonthExpenses = paymentsForMonth + variableForMonth;
        
        data.push({
          name: format(monthDate, 'MMM', { locale: es }).toUpperCase(),
          Ingresos: monthlyIncome,
          Gastos: totalMonthExpenses,
          Flujo: monthlyIncome - totalMonthExpenses
        });
      }
    } else {
      // Projected (Future 6 months)
      for (let i = 1; i <= 6; i++) {
        const monthDate = addMonths(now, i);
        // Assuming projected expenses will be roughly equal to current total expenses (fixed + average variable)
        const projectedExpenses = fixedObligations;
        
        data.push({
          name: format(monthDate, 'MMM', { locale: es }).toUpperCase(),
          Ingresos: monthlyIncome,
          Gastos: projectedExpenses,
          Flujo: monthlyIncome - projectedExpenses
        });
      }
    }
    
    return data;
  }, [state.expenses, state.debts, state.paymentRecords, state.income, trm, chartView]);

  // Next Payments Logic
  const nextPayments = useMemo(() => {
    const payments: { id: string, relatedId: string, type: 'expense' | 'debt', name: string, amount: number, isPaid: boolean, notes?: string, periodKey: string }[] = [];
    
    const periods = selectedFortnight === 'all' ? ['15', '30'] : [selectedFortnight];
    const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;

    periods.forEach(period => {
      const pKey = `${monthPrefix}-${period}`;
      
      state.expenses.filter(e => e.isObligation && e.paymentPeriod === period).forEach(e => {
        const record = state.paymentRecords?.find(r => r.relatedId === e.id && r.period === pKey);
        payments.push({
          id: record?.id || `temp-${e.id}-${pKey}`,
          relatedId: e.id,
          type: 'expense',
          name: `${e.description} (Día ${period})`,
          amount: convertToCOP(e.amount, e.currency, trm),
          isPaid: record?.status === 'paid',
          notes: record?.notes,
          periodKey: pKey
        });
      });

      state.debts.filter(d => d.paymentPeriod === period && d.paidAmount < calculateCurrentDebtTotal(d)).forEach(d => {
        const record = state.paymentRecords?.find(r => r.relatedId === d.id && r.period === pKey);
        const remaining = calculateCurrentDebtTotal(d) - d.paidAmount;
        const amountToPay = Math.min(d.monthlyPayment, remaining);
        payments.push({
          id: record?.id || `temp-${d.id}-${pKey}`,
          relatedId: d.id,
          type: 'debt',
          name: `${d.name} (Día ${period})`,
          amount: convertToCOP(amountToPay, d.currency, trm),
          isPaid: record?.status === 'paid',
          notes: record?.notes,
          periodKey: pKey
        });
      });
    });

    return payments;
  }, [state.expenses, state.debts, state.paymentRecords, selectedYear, selectedMonth, selectedFortnight, trm]);

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayment) return;

    const existingRecord = state.paymentRecords?.find(r => r.relatedId === selectedPayment.relatedId && r.period === selectedPayment.periodKey);
    
    if (existingRecord) {
      updatePaymentRecord(existingRecord.id, { status: 'paid', notes: paymentNote });
    } else {
      addPaymentRecord({
        relatedId: selectedPayment.relatedId,
        type: selectedPayment.type,
        period: selectedPayment.periodKey,
        amount: selectedPayment.amount,
        status: 'paid',
        notes: paymentNote
      });
    }

    setShowPaymentModal(false);
    setSelectedPayment(null);
    setPaymentNote('');
  };

  return (
    <div className="space-y-8">
      {/* Global Filters */}
      <div className="bg-white p-4 rounded-xl border border-[#e2e8f0] shadow-sm flex flex-col sm:flex-row items-center gap-4 sticky top-0 z-10">
        <div className="flex items-center gap-2 text-[#425466] font-semibold">
          <Filter className="w-5 h-5 text-[#635bff]" />
          <span>Filtros:</span>
        </div>
        <div className="flex flex-wrap gap-3 flex-1">
          <select 
            value={selectedYear} 
            onChange={e => setSelectedYear(Number(e.target.value))}
            className="px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-sm font-medium text-[#0a2540] focus:outline-none focus:border-[#635bff]"
          >
            {[...Array(5)].map((_, i) => {
              const year = new Date().getFullYear() - 2 + i;
              return <option key={year} value={year}>{year}</option>;
            })}
          </select>
          <select 
            value={selectedMonth} 
            onChange={e => setSelectedMonth(Number(e.target.value))}
            className="px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-sm font-medium text-[#0a2540] focus:outline-none focus:border-[#635bff]"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i} value={i}>{format(new Date(2000, i, 1), 'MMMM', { locale: es }).toUpperCase()}</option>
            ))}
          </select>
          <select 
            value={selectedFortnight} 
            onChange={e => setSelectedFortnight(e.target.value as 'all' | '15' | '30')}
            className="px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-sm font-medium text-[#0a2540] focus:outline-none focus:border-[#635bff]"
          >
            <option value="all">Mes Completo</option>
            <option value="15">1ra Quincena (Día 15)</option>
            <option value="30">2da Quincena (Día 30)</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row justify-between items-start gap-4">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0a2540]">Dashboard</h1>
            <p className="text-[#425466] mt-1">Resumen de tu situación financiera actual (Valores en COP).</p>
          </div>
          <button 
            onClick={toggleDashboardDetails}
            className="p-2 text-[#8792a2] hover:text-[#635bff] hover:bg-indigo-50 rounded-xl transition-colors"
            title={state.settings.hideDashboardDetails ? "Mostrar detalles" : "Ocultar detalles"}
          >
            {state.settings.hideDashboardDetails ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
        
        {!state.settings.hideDashboardDetails && (
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Settings Configuration */}
            <div className="bg-white p-4 rounded-xl border border-[#e2e8f0] shadow-sm w-full sm:w-64">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-sm font-semibold text-[#0a2540] flex items-center gap-2">
                  <SettingsIcon className="w-4 h-4 text-[#635bff]" />
                  Configuración TRM
                </h3>
                {!isEditingSettings ? (
                  <button onClick={() => setIsEditingSettings(true)} className="text-[#8792a2] hover:text-[#635bff]">
                    <Edit2 className="w-4 h-4" />
                  </button>
                ) : (
                  <button onClick={handleSaveSettings} className="text-[#635bff] hover:text-[#0a2540]">
                    <Save className="w-4 h-4" />
                  </button>
                )}
              </div>
              
              {isEditingSettings ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#425466] w-16">1 USD =</label>
                    <input 
                      type="number" 
                      value={settingsForm.trm}
                      onChange={e => setSettingsForm({...settingsForm, trm: e.target.value})}
                      className="flex-1 px-2 py-1 text-sm border border-[#e2e8f0] rounded focus:outline-none focus:border-[#635bff]"
                    />
                    <span className="text-xs text-[#425466]">COP</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#425466]">Tasa de Cambio:</span>
                    <span className="font-medium text-[#0a2540]">{formatCurrency(state.settings.trm, 'COP')}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Income Configuration */}
            <div className="bg-white p-4 rounded-xl border border-[#e2e8f0] shadow-sm w-full sm:w-80">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-sm font-semibold text-[#0a2540] flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#635bff]" />
                  Ingresos Mensuales
                </h3>
                {!isEditingIncome ? (
                  <button onClick={() => setIsEditingIncome(true)} className="text-[#8792a2] hover:text-[#635bff]">
                    <Edit2 className="w-4 h-4" />
                  </button>
                ) : (
                  <button onClick={handleSaveIncome} className="text-[#635bff] hover:text-[#0a2540]">
                    <Save className="w-4 h-4" />
                  </button>
                )}
              </div>
              
              {isEditingIncome ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-xs text-[#425466] font-medium mb-1">
                    <span>COP</span>
                    <span>USD</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#425466] w-12">Q1:</label>
                    <input 
                      type="number" 
                      value={incomeForm.firstHalfCOP}
                      onChange={e => setIncomeForm({...incomeForm, firstHalfCOP: e.target.value})}
                      className="w-full px-2 py-1 text-sm border border-[#e2e8f0] rounded focus:outline-none focus:border-[#635bff]"
                    />
                    <input 
                      type="number" 
                      value={incomeForm.firstHalfUSD}
                      onChange={e => setIncomeForm({...incomeForm, firstHalfUSD: e.target.value})}
                      className="w-full px-2 py-1 text-sm border border-[#e2e8f0] rounded focus:outline-none focus:border-[#635bff]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#425466] w-12">Q2:</label>
                    <input 
                      type="number" 
                      value={incomeForm.secondHalfCOP}
                      onChange={e => setIncomeForm({...incomeForm, secondHalfCOP: e.target.value})}
                      className="w-full px-2 py-1 text-sm border border-[#e2e8f0] rounded focus:outline-none focus:border-[#635bff]"
                    />
                    <input 
                      type="number" 
                      value={incomeForm.secondHalfUSD}
                      onChange={e => setIncomeForm({...incomeForm, secondHalfUSD: e.target.value})}
                      className="w-full px-2 py-1 text-sm border border-[#e2e8f0] rounded focus:outline-none focus:border-[#635bff]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#425466]">1ra Quincena:</span>
                    <span className="font-medium text-[#0a2540]">
                      {formatCurrency(state.income.firstHalfCOP, 'COP')}
                      {state.income.firstHalfUSD > 0 && ` + ${formatCurrency(state.income.firstHalfUSD, 'USD')}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#425466]">2da Quincena:</span>
                    <span className="font-medium text-[#0a2540]">
                      {formatCurrency(state.income.secondHalfCOP, 'COP')}
                      {state.income.secondHalfUSD > 0 && ` + ${formatCurrency(state.income.secondHalfUSD, 'USD')}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1 border-t border-[#e2e8f0] mt-1">
                    <span className="text-[#0a2540]">Total (COP):</span>
                    <span className="text-[#635bff]">{formatCurrency(totalIncome, 'COP')}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Alerts Panel */}
      {alerts.length > 0 && (
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm overflow-hidden">
          <button
            onClick={() => setAlertsExpanded(v => !v)}
            className="w-full flex items-center justify-between p-4 hover:bg-[#f8fafc] transition-colors"
          >
            <div className="flex items-center gap-2">
              <AlertOctagon className={`w-5 h-5 ${hasCritical ? 'text-red-500' : 'text-amber-500'}`} />
              <span className="text-sm font-semibold text-[#0a2540]">
                {alerts.length} alerta{alerts.length > 1 ? 's' : ''} financiera{alerts.length > 1 ? 's' : ''}
              </span>
              {hasCritical && (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-red-100 text-red-700 uppercase">Atención</span>
              )}
            </div>
            {alertsExpanded ? <ChevronUp className="w-4 h-4 text-[#8792a2]" /> : <ChevronDown className="w-4 h-4 text-[#8792a2]" />}
          </button>
          {alertsExpanded && (
            <div className="border-t border-[#f1f5f9] divide-y divide-[#f1f5f9]">
              {alerts.map(alert => (
                <div key={alert.id} className="flex items-start gap-3 p-4">
                  {alert.severity === 'critical' ? (
                    <AlertOctagon className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                  ) : alert.severity === 'warning' ? (
                    <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                  ) : (
                    <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#0a2540]">{alert.title}</p>
                    <p className="text-xs text-[#425466] mt-0.5">{alert.message}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {alert.actionLabel && alert.actionPath && onNavigate && (
                      <button
                        onClick={() => onNavigate(alert.actionPath!)}
                        className="px-2.5 py-1 text-xs font-medium text-[#635bff] bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                      >
                        {alert.actionLabel}
                      </button>
                    )}
                    <button
                      onClick={() => setDismissedAlerts(prev => new Set([...prev, alert.id]))}
                      className="p-1 text-[#8792a2] hover:text-[#425466] hover:bg-gray-100 rounded transition-colors"
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Health Score */}
      <SaludFinanciera score={healthScore} />

      {/* Net Worth + Goals Preview Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Net Worth Mini-Widget */}
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5 text-[#635bff]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-[#8792a2] font-medium">Patrimonio Neto</p>
            <div className="flex items-center gap-2">
              <span className={`text-lg font-bold ${netWorth >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatCurrency(netWorth, 'COP')}
              </span>
              {netWorth >= 0 ? <ArrowUpRight className="w-4 h-4 text-emerald-500" /> : <ArrowDownRight className="w-4 h-4 text-red-500" />}
            </div>
            <p className="text-[10px] text-[#8792a2]">{(state.assets || []).length} activo(s) · {state.debts.length} pasivo(s)</p>
          </div>
          {onNavigate && (
            <button onClick={() => onNavigate('patrimonio')} className="px-2.5 py-1 text-xs font-medium text-[#635bff] bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors shrink-0">
              Ver
            </button>
          )}
        </div>

        {/* Goals Preview */}
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[#635bff]" />
              <span className="text-xs font-semibold text-[#0a2540]">Metas Financieras</span>
            </div>
            {onNavigate && (
              <button onClick={() => onNavigate('metas')} className="text-xs font-medium text-[#635bff] hover:text-[#5851db]">
                Ver todas
              </button>
            )}
          </div>
          {(state.goals || []).length === 0 ? (
            <p className="text-xs text-[#8792a2]">Sin metas definidas</p>
          ) : (
            <div className="space-y-2">
              {(state.goals || []).slice(0, 3).map(g => {
                const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
                return (
                  <div key={g.id}>
                    <div className="flex items-center justify-between text-xs mb-0.5">
                      <span className="text-[#425466] font-medium truncate mr-2">{g.name}</span>
                      <span className="text-[#8792a2] shrink-0">{pct.toFixed(0)}%</span>
                    </div>
                    <div className="h-1.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                      <div className="h-full bg-[#635bff] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* GMF Info */}
      {state.settings.gmfEnabled && gmfAmount > 0 && (
        <div className="flex items-center gap-3 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl">
          <Info className="w-4 h-4 text-amber-600 shrink-0" />
          <p className="text-xs text-amber-800">
            <span className="font-semibold">GMF (4x1000):</span> {formatCurrency(gmfAmount, 'COP')} estimado este periodo
            {(state.settings.gmfExemptAmount || 0) > 0 && <span className="text-amber-600"> · Exento: {formatCurrency(state.settings.gmfExemptAmount || 0, 'COP')}</span>}
          </p>
        </div>
      )}

      {/* DIAN Tax Summary Mini-Widget */}
      {state.taxProfile && state.taxProfile.ingresosBrutosAnuales > 0 && (
        <div className={`rounded-xl border shadow-sm p-4 flex items-center gap-4 ${
          taxResult.obligadoDeclarar
            ? 'bg-amber-50 border-amber-200'
            : 'bg-emerald-50 border-emerald-200'
        }`}>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            taxResult.obligadoDeclarar ? 'bg-amber-100' : 'bg-emerald-100'
          }`}>
            <FileText className={`w-5 h-5 ${taxResult.obligadoDeclarar ? 'text-amber-600' : 'text-emerald-600'}`} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-[#8792a2] font-medium">Estado DIAN</p>
            <div className="flex items-center gap-2">
              <span className={`text-sm font-bold ${taxResult.obligadoDeclarar ? 'text-amber-700' : 'text-emerald-700'}`}>
                {taxResult.obligadoDeclarar ? 'Obligado a declarar' : 'No obligado'}
              </span>
            </div>
            <p className="text-[10px] text-[#8792a2]">
              Impuesto est.: {formatCurrency(taxResult.impuestoAnual + (state.taxProfile?.retencionesPagadas || 0), 'COP')}
              {' · '}Tarifa: {taxResult.tarifaEfectiva.toFixed(1)}%
            </p>
          </div>
          {onNavigate && (
            <button onClick={() => onNavigate('fiscal')} className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors shrink-0 ${
              taxResult.obligadoDeclarar
                ? 'text-amber-700 bg-amber-100 hover:bg-amber-200'
                : 'text-emerald-700 bg-emerald-100 hover:bg-emerald-200'
            }`}>
              Ver detalle
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <StatCard 
          title="Ingresos Totales (COP)" 
          value={totalIncome} 
          icon={<Wallet className="w-5 h-5 text-[#635bff]" />}
          trend={extraIncomeAmount > 0 ? `Base: ${formatCurrency(baseIncome, 'COP')} + Extras: ${formatCurrency(extraIncomeAmount, 'COP')}` : 'Mensual'}
          trendUp={true}
        />
        <StatCard 
          title="Gastos y Obligaciones (COP)" 
          value={totalGastosObligaciones} 
          icon={<ArrowDownRight className="w-5 h-5 text-red-500" />}
          trend={`Pagado: ${formatCurrency(paidGastos + actualVariableExpenses, 'COP')}`}
          trendUp={false}
        />
        <StatCard 
          title="Deudas (COP)" 
          value={totalDeudas} 
          icon={<CreditCard className="w-5 h-5 text-amber-500" />}
          trend={`Pagado: ${formatCurrency(paidDeudas, 'COP')}`}
          trendUp={false}
        />
        <StatCard 
          title="Disponible (COP)" 
          value={remainingIncome} 
          icon={<DollarSign className="w-5 h-5 text-emerald-500" />}
          trend={remainingIncome >= 0 ? "Saludable" : "En riesgo"}
          trendUp={remainingIncome >= 0}
        />
        <StatCard 
          title="Capacidad Endeudamiento" 
          value={Math.max(0, remainingIncome)} 
          icon={<Scale className="w-5 h-5 text-blue-500" />}
          trend={selectedFortnight === 'all' ? 'Cuota Máx. (Mes)' : selectedFortnight === '15' ? 'Cuota Máx. (1ra Q)' : 'Cuota Máx. (2da Q)'}
          trendUp={remainingIncome >= 0}
        />
      </div>

      {/* Quincenas Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <QuincenaCard 
          title="Primera Quincena (Día 15)" 
          income={state.income.firstHalfCOP + (state.income.firstHalfUSD * trm)}
          gastosObligaciones={gastosQ1}
          deudas={deudasQ1}
        />
        <QuincenaCard 
          title="Segunda Quincena (Día 30)" 
          income={state.income.secondHalfCOP + (state.income.secondHalfUSD * trm)}
          gastosObligaciones={gastosQ2}
          deudas={deudasQ2}
        />
      </div>

      {/* Comparativa Ingresos vs Gastos */}
      <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <h2 className="text-lg font-semibold text-[#0a2540]">Ingresos vs. Gastos y Flujo de Caja</h2>
          <div className="flex bg-[#f8fafc] p-1 rounded-xl">
            <button 
              onClick={() => setChartView('historical')}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${chartView === 'historical' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
            >
              Histórico
            </button>
            <button 
              onClick={() => setChartView('projected')}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${chartView === 'projected' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
            >
              Proyectado
            </button>
          </div>
        </div>
        <div className="h-80 min-w-0">
          {chartData.length === 0 && chartView === 'historical' ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#8792a2]">
              <AlertCircle className="w-8 h-8 mb-2 text-[#e2e8f0]" />
              <p>No hay datos históricos disponibles aún.</p>
              <p className="text-sm">Comienza a registrar gastos o pagos para ver tu historial.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#425466', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#425466', fontSize: 12 }} tickFormatter={(value) => `$${(value/1000000).toFixed(1)}M`} />
                <Tooltip 
                  cursor={{ fill: '#f6f9fc' }}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  formatter={(value: number, name: string) => [formatCurrency(value, 'COP'), name]}
                />
                <Legend wrapperStyle={{ paddingTop: '20px' }} />
                <Bar dataKey="Ingresos" fill="#10b981" radius={[4, 4, 0, 0]} name="Ingresos" />
                <Bar dataKey="Gastos" fill="#ef4444" radius={[4, 4, 0, 0]} name="Gastos" />
                <Line type="monotone" dataKey="Flujo" stroke="#635bff" strokeWidth={3} dot={{ r: 4, fill: '#635bff', strokeWidth: 2, stroke: '#fff' }} name="Flujo de Caja" />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Próximos Pagos */}
      <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
        <div className="flex items-center gap-2 mb-6">
          <AlertCircle className="w-5 h-5 text-amber-500" />
          <h2 className="text-lg font-semibold text-[#0a2540]">Pagos del Periodo Seleccionado</h2>
        </div>
        
        <div className="space-y-3">
          {nextPayments.length === 0 ? (
            <p className="text-sm text-[#8792a2]">No hay pagos programados para este periodo.</p>
          ) : (
            nextPayments.map(payment => (
              <div key={payment.id} className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${payment.isPaid ? 'bg-emerald-50 border-emerald-200' : 'bg-[#f8fafc] border-[#e2e8f0]'}`}>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className={`font-bold ${payment.isPaid ? 'text-emerald-900' : 'text-[#0a2540]'}`}>{payment.name}</h3>
                    {payment.isPaid && <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">Pagado</span>}
                  </div>
                  <div className="text-sm font-semibold text-[#635bff]">
                    {formatCurrency(payment.amount, 'COP')}
                  </div>
                  {payment.notes && (
                    <div className="mt-2 text-xs text-[#425466] flex items-start gap-1 bg-white p-2 rounded border border-emerald-100">
                      <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>{payment.notes}</span>
                    </div>
                  )}
                </div>
                
                {!payment.isPaid && (
                  <button 
                    onClick={() => {
                      setSelectedPayment(payment);
                      setShowPaymentModal(true);
                    }}
                    className="flex items-center justify-center gap-2 bg-white border border-[#e2e8f0] hover:border-emerald-500 hover:text-emerald-600 text-[#425466] px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Confirmar Pago
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
          <h2 className="text-lg font-semibold text-[#0a2540] mb-6">Gastos por Categoría (COP)</h2>
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expensesByCategory} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#425466', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#425466', fontSize: 12 }} tickFormatter={(value) => `$${(value/1000)}k`} />
                <Tooltip 
                  cursor={{ fill: '#f6f9fc' }}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  formatter={(value: number) => [formatCurrency(value, 'COP'), 'Monto']}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {expensesByCategory.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#635bff' : '#a8a2ff'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
          <h2 className="text-lg font-semibold text-[#0a2540] mb-6">Resumen de Deudas</h2>
          <div className="space-y-4 max-h-72 overflow-y-auto pr-2">
            {state.debts.length === 0 ? (
              <p className="text-[#425466] text-sm">No tienes deudas registradas.</p>
            ) : (
              state.debts.map(debt => {
                const progress = Math.min(100, (debt.paidAmount / debt.totalAmount) * 100);
                return (
                  <div key={debt.id} className="p-4 rounded-lg border border-[#e2e8f0] bg-[#f8fafc]">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-medium text-[#0a2540]">{debt.name}</span>
                      <span className="text-sm font-semibold text-[#635bff]">{formatCurrency(debt.totalAmount, debt.currency)}</span>
                    </div>
                    <div className="w-full bg-[#e2e8f0] rounded-full h-2 mb-2">
                      <div className="bg-[#635bff] h-2 rounded-full" style={{ width: `${progress}%` }}></div>
                    </div>
                    <div className="flex justify-between text-xs text-[#425466]">
                      <span>Pagado: {formatCurrency(debt.paidAmount, debt.currency)}</span>
                      <span>Cuota: {formatCurrency(debt.monthlyPayment, debt.currency)}/mes (Día {debt.paymentPeriod})</span>
                    </div>
                    <div className="mt-2 text-xs font-medium text-[#635bff] bg-indigo-50 p-2 rounded border border-indigo-100">
                      Faltan {Math.ceil((calculateCurrentDebtTotal(debt) - debt.paidAmount) / debt.monthlyPayment)} cuotas (aprox. {Math.ceil((calculateCurrentDebtTotal(debt) - debt.paidAmount) / debt.monthlyPayment)} meses)
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Prima Alert */}
      {primaStatus && primaStatus.prima_amount > 0 && primaStatus.days_until_payment <= 60 && (
        <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-2xl p-5 border border-purple-200 flex items-center gap-4">
          <div className="p-3 bg-[#635bff] rounded-xl shrink-0">
            <Gift className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-[#0a2540] text-sm">
              Tu prima de {formatCurrency(primaStatus.prima_amount, 'COP')} llega en {primaStatus.days_until_payment} días
            </p>
            <p className="text-xs text-[#425466] mt-0.5">
              {primaStatus.allocation.strategy === 'manual'
                ? `Distribución: ${primaStatus.allocation.debt_pct}% deudas, ${primaStatus.allocation.savings_pct}% ahorro, ${primaStatus.allocation.goals_pct}% metas, ${primaStatus.allocation.free_pct}% libre`
                : '¿Ya tienes un plan para tu prima? Configura tu estrategia.'}
            </p>
          </div>
          {onNavigate && (
            <button
              onClick={() => onNavigate('prima')}
              className="shrink-0 flex items-center gap-1 px-4 py-2 bg-[#635bff] hover:bg-[#5851db] text-white text-xs font-medium rounded-lg transition-colors"
            >
              Planificar <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Tip of the Day */}
      {dailyTip && (
        <div className="bg-gradient-to-r from-[#635bff]/5 to-indigo-50 rounded-2xl p-5 border border-[#635bff]/15 flex items-start gap-4">
          <div className="p-2.5 bg-[#635bff] rounded-xl shrink-0">
            <Lightbulb className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#635bff] mb-1 uppercase tracking-wide">Tip del día</p>
            <p className="font-semibold text-[#0a2540] text-sm mb-1">{dailyTip.title}</p>
            <p className="text-[#425466] text-sm leading-relaxed">{dailyTip.content}</p>
          </div>
        </div>
      )}

      {/* Payment Confirmation Modal */}
      {showPaymentModal && selectedPayment && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-[#e2e8f0]">
              <h2 className="text-xl font-bold text-[#0a2540]">Confirmar Pago</h2>
              <p className="text-sm text-[#425466] mt-1">¿Deseas registrar este pago como realizado?</p>
            </div>
            
            <form onSubmit={handleConfirmPayment} className="p-6 space-y-6">
              <div className="bg-[#f8fafc] p-4 rounded-xl border border-[#e2e8f0]">
                <div className="font-semibold text-[#0a2540] mb-1">{selectedPayment.name}</div>
                <div className="text-lg font-bold text-[#635bff]">{formatCurrency(selectedPayment.amount, 'COP')}</div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#425466] mb-2">
                  Novedades o Notas (Opcional)
                </label>
                <textarea 
                  value={paymentNote}
                  onChange={e => setPaymentNote(e.target.value)}
                  placeholder="Ej. Se pagó con otra tarjeta, hubo un recargo por mora, etc."
                  className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all resize-none h-24 text-sm"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => {
                    setShowPaymentModal(false);
                    setSelectedPayment(null);
                    setPaymentNote('');
                  }}
                  className="flex-1 px-4 py-3 bg-white border border-[#e2e8f0] text-[#425466] rounded-xl font-semibold hover:bg-[#f8fafc] transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-4 py-3 bg-[#10b981] hover:bg-[#059669] text-white rounded-xl font-semibold transition-colors shadow-sm flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Confirmar Pago
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, icon, trend, trendUp }: { title: string, value: number, icon: React.ReactNode, trend: string, trendUp: boolean }) {
  return (
    <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm flex flex-col">
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-sm font-medium text-[#425466]">{title}</h3>
        <div className="p-2 bg-[#f6f9fc] rounded-lg">
          {icon}
        </div>
      </div>
      <div className="mt-auto">
        <div className="text-2xl font-bold text-[#0a2540] mb-2">{formatCurrency(value, 'COP')}</div>
        <div className={`text-sm font-medium flex items-center gap-1 ${trendUp ? 'text-emerald-600' : 'text-red-600'}`}>
          {trendUp ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
          {trend}
        </div>
      </div>
    </div>
  );
}

function QuincenaCard({ title, income, gastosObligaciones, deudas }: { title: string, income: number, gastosObligaciones: number, deudas: number }) {
  const available = income - (gastosObligaciones + deudas);
  const isHealthy = available >= 0;

  return (
    <div className="bg-white p-5 rounded-xl border border-[#e2e8f0] shadow-sm">
      <h3 className="text-md font-semibold text-[#0a2540] mb-4">{title}</h3>
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-sm text-[#425466]">Ingresos</span>
          <span className="text-sm font-medium text-[#0a2540]">{formatCurrency(income, 'COP')}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-sm text-[#425466]">Gastos y Obligaciones</span>
          <span className="text-sm font-medium text-red-500">-{formatCurrency(gastosObligaciones, 'COP')}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-sm text-[#425466]">Deudas</span>
          <span className="text-sm font-medium text-amber-600">-{formatCurrency(deudas, 'COP')}</span>
        </div>
        <div className="pt-3 border-t border-[#e2e8f0] flex justify-between items-center">
          <span className="text-sm font-semibold text-[#0a2540]">Disponible</span>
          <span className={`text-lg font-bold ${isHealthy ? 'text-emerald-600' : 'text-red-600'}`}>
            {formatCurrency(available, 'COP')}
          </span>
        </div>
      </div>
    </div>
  );
}
