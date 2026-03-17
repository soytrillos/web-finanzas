import React, { useState, useMemo } from 'react';
import { useStore } from '../store';
import { formatCurrency, convertToCOP } from '../utils';
import { Scale, Calculator, AlertCircle, TrendingUp, Wallet, ArrowRight } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';

export function Capacidad() {
  const { state } = useStore();
  const trm = state.settings.trm;

  const [interestRate, setInterestRate] = useState<string>('15'); // Annual %
  const [termMonths, setTermMonths] = useState<string>('36');
  const [usagePercentage, setUsagePercentage] = useState<number>(100); // % of capacity to use

  const totalIncomeCOP = state.income.firstHalfCOP + state.income.secondHalfCOP;
  const totalIncomeUSD = state.income.firstHalfUSD + state.income.secondHalfUSD;
  const totalIncome = totalIncomeCOP + (totalIncomeUSD * trm);

  const totalObligations = state.expenses.filter(e => e.isObligation).reduce((a, b) => a + convertToCOP(b.amount, b.currency, trm), 0) +
                           state.debts.filter(d => d.paidAmount < d.totalAmount).reduce((a, b) => a + convertToCOP(Math.min(b.monthlyPayment, b.totalAmount - b.paidAmount), b.currency, trm), 0);
  
  const variableExpenses = state.expenses.filter(e => !e.isObligation).reduce((acc, exp) => acc + convertToCOP(exp.amount, exp.currency, trm), 0);
  const totalExpenses = totalObligations + variableExpenses;
  
  const availableIncome = Math.max(0, totalIncome - totalExpenses);
  const currentDTI = totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0;

  // Calculate max loan
  const monthlyCapacityToUse = availableIncome * (usagePercentage / 100);
  
  const maxLoanAmount = useMemo(() => {
    const rate = Number(interestRate);
    const months = Number(termMonths);
    
    if (rate <= 0 || months <= 0 || monthlyCapacityToUse <= 0) return 0;

    // Convert Effective Annual Rate (E.A.) to Monthly Effective Rate
    const monthlyRate = Math.pow(1 + (rate / 100), 1 / 12) - 1;
    
    // PV = PMT * ((1 - (1 + r)^-n) / r)
    const pv = monthlyCapacityToUse * ((1 - Math.pow(1 + monthlyRate, -months)) / monthlyRate);
    return pv;
  }, [interestRate, termMonths, monthlyCapacityToUse]);

  const newTotalExpenses = totalExpenses + monthlyCapacityToUse;
  const newDTI = totalIncome > 0 ? (newTotalExpenses / totalIncome) * 100 : 0;
  const newAvailableIncome = totalIncome - newTotalExpenses;

  const chartData = [
    { name: 'Gastos Actuales', value: totalExpenses, color: '#ef4444' },
    { name: 'Nueva Cuota', value: monthlyCapacityToUse, color: '#635bff' },
    { name: 'Disponible Restante', value: Math.max(0, newAvailableIncome), color: '#10b981' }
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#0a2540]">Capacidad de Endeudamiento</h1>
        <p className="text-[#425466] mt-1">Calcula cuánto podrías prestarte según tus ingresos y gastos actuales.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Scale className="w-5 h-5 text-blue-600" />
            </div>
            <h3 className="font-semibold text-[#0a2540]">Capacidad Mensual</h3>
          </div>
          <div className="text-3xl font-bold text-[#0a2540] mb-2">{formatCurrency(availableIncome, 'COP')}</div>
          <p className="text-sm text-[#425466]">Es tu dinero disponible después de todos tus gastos y deudas actuales.</p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-emerald-50 rounded-lg">
              <Wallet className="w-5 h-5 text-emerald-600" />
            </div>
            <h3 className="font-semibold text-[#0a2540]">Ingresos Totales</h3>
          </div>
          <div className="text-3xl font-bold text-[#0a2540] mb-2">{formatCurrency(totalIncome, 'COP')}</div>
          <p className="text-sm text-[#425466]">Base para el cálculo de tu nivel de endeudamiento.</p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-amber-50 rounded-lg">
              <TrendingUp className="w-5 h-5 text-amber-600" />
            </div>
            <h3 className="font-semibold text-[#0a2540]">Nivel de Endeudamiento</h3>
          </div>
          <div className="text-3xl font-bold text-[#0a2540] mb-2">{currentDTI.toFixed(1)}%</div>
          <div className="w-full bg-[#e2e8f0] rounded-full h-2 mt-2">
            <div 
              className={`h-2 rounded-full ${currentDTI > 70 ? 'bg-red-500' : currentDTI > 40 ? 'bg-amber-500' : 'bg-emerald-500'}`} 
              style={{ width: `${Math.min(100, currentDTI)}%` }}
            ></div>
          </div>
          <p className="text-xs text-[#425466] mt-2">
            {currentDTI > 40 ? 'Tu nivel de gastos es alto respecto a tus ingresos.' : 'Tienes un nivel de gastos saludable.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Calculadora */}
        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            <Calculator className="w-5 h-5 text-[#635bff]" />
            <h2 className="text-lg font-semibold text-[#0a2540]">Simulador de Nuevo Préstamo</h2>
          </div>

          <div className="space-y-6">
            <div>
              <div className="flex justify-between mb-2">
                <label className="text-sm font-semibold text-[#425466]">
                  ¿Cuánto de tu capacidad deseas usar?
                </label>
                <span className="text-sm font-bold text-[#635bff]">{usagePercentage}%</span>
              </div>
              <input 
                type="range" 
                min="10" 
                max="100" 
                step="5"
                value={usagePercentage}
                onChange={(e) => setUsagePercentage(Number(e.target.value))}
                className="w-full h-2 bg-[#e2e8f0] rounded-lg appearance-none cursor-pointer accent-[#635bff]"
              />
              <div className="flex justify-between mt-2 text-xs text-[#8792a2]">
                <span>Conservador (10%)</span>
                <span>Máximo (100%)</span>
              </div>
            </div>

            <div className="p-4 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
              <div className="text-sm text-[#425466] mb-1">Cuota mensual a simular:</div>
              <div className="text-2xl font-bold text-[#0a2540]">{formatCurrency(monthlyCapacityToUse, 'COP')}</div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#425466] mb-2">
                  Tasa de Interés (E.A. %)
                </label>
                <input
                  type="number"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  className="w-full px-4 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                  placeholder="Ej. 15"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#425466] mb-2">
                  Plazo (Meses)
                </label>
                <input
                  type="number"
                  value={termMonths}
                  onChange={(e) => setTermMonths(e.target.value)}
                  className="w-full px-4 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                  placeholder="Ej. 36"
                />
              </div>
            </div>

            <div className="pt-6 border-t border-[#e2e8f0]">
              <div className="bg-emerald-50 p-6 rounded-xl border border-emerald-100 text-center">
                <div className="text-sm font-semibold text-emerald-800 mb-2">Monto Máximo que te podrían prestar</div>
                <div className="text-4xl font-black text-emerald-600">{formatCurrency(maxLoanAmount, 'COP')}</div>
                <p className="text-xs text-emerald-700 mt-3">
                  Basado en una cuota de {formatCurrency(monthlyCapacityToUse, 'COP')} a {termMonths} meses con {interestRate}% E.A.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Impacto */}
        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm flex flex-col">
          <h2 className="text-lg font-semibold text-[#0a2540] mb-6">Impacto en tus Finanzas</h2>
          
          <div className="flex-1 flex flex-col justify-center">
            <div className="h-64 mb-6">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    formatter={(value: number) => formatCurrency(value, 'COP')}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-[#f8fafc] rounded-lg border border-[#e2e8f0]">
                <span className="text-sm font-medium text-[#425466]">Nivel de Endeudamiento</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#0a2540]">{currentDTI.toFixed(1)}%</span>
                  <ArrowRight className="w-4 h-4 text-[#8792a2]" />
                  <span className={`text-sm font-bold ${newDTI > 40 ? 'text-red-500' : 'text-emerald-500'}`}>
                    {newDTI.toFixed(1)}%
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-[#f8fafc] rounded-lg border border-[#e2e8f0]">
                <span className="text-sm font-medium text-[#425466]">Disponible Restante</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#0a2540]">{formatCurrency(availableIncome, 'COP')}</span>
                  <ArrowRight className="w-4 h-4 text-[#8792a2]" />
                  <span className="text-sm font-bold text-[#635bff]">
                    {formatCurrency(newAvailableIncome, 'COP')}
                  </span>
                </div>
              </div>

              {newDTI > 40 && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 rounded-lg border border-amber-200">
                  <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-800">
                    Tomar este préstamo elevaría tu nivel de endeudamiento por encima del 40% recomendado. Considera usar un menor porcentaje de tu capacidad o buscar una tasa más baja.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
