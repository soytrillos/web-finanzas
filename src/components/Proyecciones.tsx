import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { TrendingUp, PiggyBank, CreditCard, Plus, Edit2, Trash2, Save, X, Settings as SettingsIcon } from 'lucide-react';
import { formatCurrency, convertToCOP, calculateCurrentDebtTotal } from '../utils';
import { Debt, Expense, Scenario, ExtraIncome } from '../types';

interface ExtraIncomeProjection {
  amount: number;
  currency: 'COP' | 'USD';
  recurrence: string;
  months?: number[];
}

const calculateProjection = (
  debts: Debt[],
  expenses: Expense[],
  incomeCOP: number,
  incomeUSD: number,
  trm: number,
  months: number,
  actualSavingsMonthly: number,
  extraIncomes: ExtraIncomeProjection[] = []
) => {
  const data = [];
  const startMonth = new Date().getMonth();
  
  let currentDebts = debts.map(d => ({ 
    ...d, 
    remaining: calculateCurrentDebtTotal(d) - d.paidAmount 
  }));
  
  let currentSavings = 0;

  for (let i = 0; i <= months; i++) {
    let monthDebt = 0;
    let monthlyDebtPayment = 0;

    currentDebts.forEach(d => {
      if (d.remaining > 0) {
        const remainingCOP = convertToCOP(d.remaining, d.currency, trm);
        monthDebt += remainingCOP;
        
        const payment = Math.min(d.monthlyPayment, d.remaining);
        monthlyDebtPayment += convertToCOP(payment, d.currency, trm);
        
        d.remaining -= payment;
        
        if (d.remaining > 0) {
          const rate = (d.isDefaulted && d.defaultInterestRate) ? d.defaultInterestRate : (d.interestRate / 12);
          d.remaining += d.remaining * (rate / 100);
        }
      }
    });

    let extraThisMonth = 0;
    if (i > 0) {
      const calMonth = (startMonth + i) % 12;
      for (const extra of extraIncomes) {
        const amt = extra.currency === 'COP' ? extra.amount : extra.amount * trm;
        if (extra.recurrence === 'monthly') {
          extraThisMonth += amt;
        } else if ((extra.recurrence === 'semiannual' || extra.recurrence === 'annual') && extra.months) {
          if (extra.months.includes(calMonth)) {
            extraThisMonth += amt;
          }
        }
      }
      currentSavings += actualSavingsMonthly + extraThisMonth;
    }

    data.push({
      month: i === 0 ? 'Hoy' : `Mes ${i}`,
      Deuda: Math.round(monthDebt),
      Ahorro: Math.round(currentSavings),
      Extras: Math.round(extraThisMonth),
      PagoDeudaMensual: Math.round(monthlyDebtPayment),
    });
  }

  return data;
};

export function Proyecciones() {
  const { state, addScenario, updateScenario, deleteScenario, updateSettings, updateSavings } = useStore();
  const trm = state.settings.trm;
  const projectionMonths = state.settings.projectionMonths || 24;
  const savings = state.savings || { actualCOP: 0, actualUSD: 0, marginPercentage: 10 };

  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [isEditingScenario, setIsEditingScenario] = useState(false);
  const [isEditingSettings, setIsEditingSettings] = useState(false);
  
  const [scenarioForm, setScenarioForm] = useState<Partial<Scenario>>({
    name: '',
    disabledExpenseIds: [],
    disabledDebtIds: [],
    extraIncomeCOP: 0,
    extraIncomeUSD: 0
  });

  const [settingsForm, setSettingsForm] = useState({
    projectionMonths: projectionMonths,
    marginPercentage: savings.marginPercentage,
    actualCOP: savings.actualCOP,
    actualUSD: savings.actualUSD
  });

  // Calculate available money and recommended savings
  const totalIncomeCOP = state.income.firstHalfCOP + state.income.secondHalfCOP;
  const totalIncomeUSD = state.income.firstHalfUSD + state.income.secondHalfUSD;
  const totalIncome = totalIncomeCOP + (totalIncomeUSD * trm);
  
  const variableExpenses = state.expenses
    .filter(e => !e.isObligation)
    .reduce((acc, e) => acc + convertToCOP(e.amount, e.currency, trm), 0);
    
  const monthlyObligations = state.expenses
    .filter(e => e.isObligation)
    .reduce((acc, e) => acc + convertToCOP(e.amount, e.currency, trm), 0);

  const totalMonthlyDebtPayments = state.debts
    .filter(d => d.paidAmount < calculateCurrentDebtTotal(d))
    .reduce((acc, debt) => acc + convertToCOP(Math.min(debt.monthlyPayment, calculateCurrentDebtTotal(debt) - debt.paidAmount), debt.currency, trm), 0);

  const availableMoney = totalIncome - monthlyObligations - variableExpenses - totalMonthlyDebtPayments;
  const recommendedSavings = Math.max(0, availableMoney * (1 - savings.marginPercentage / 100));
  const actualSavingsMonthly = savings.actualCOP + (savings.actualUSD * trm);

  const handleSaveSettings = () => {
    updateSettings({ ...state.settings, projectionMonths: settingsForm.projectionMonths });
    updateSavings({
      actualCOP: settingsForm.actualCOP,
      actualUSD: settingsForm.actualUSD,
      marginPercentage: settingsForm.marginPercentage
    });
    setIsEditingSettings(false);
  };

  const handleCreateScenario = () => {
    setScenarioForm({
      name: 'Nuevo Escenario',
      disabledExpenseIds: [],
      disabledDebtIds: [],
      extraIncomeCOP: 0,
      extraIncomeUSD: 0
    });
    setIsEditingScenario(true);
    setActiveScenarioId(null);
  };

  const handleEditScenario = (scenario: Scenario) => {
    setScenarioForm(scenario);
    setIsEditingScenario(true);
  };

  const handleSaveScenario = () => {
    if (!scenarioForm.name) return;
    
    if (scenarioForm.id) {
      updateScenario(scenarioForm.id, scenarioForm);
      setActiveScenarioId(scenarioForm.id);
    } else {
      const newId = Math.random().toString(36).substr(2, 9);
      addScenario({
        name: scenarioForm.name,
        disabledExpenseIds: scenarioForm.disabledExpenseIds || [],
        disabledDebtIds: scenarioForm.disabledDebtIds || [],
        extraIncomeCOP: scenarioForm.extraIncomeCOP || 0,
        extraIncomeUSD: scenarioForm.extraIncomeUSD || 0
      });
      setActiveScenarioId(newId);
    }
    setIsEditingScenario(false);
  };

  const handleDeleteScenario = (id: string) => {
    deleteScenario(id);
    if (activeScenarioId === id) setActiveScenarioId(null);
  };

  const extraIncomeProjections: ExtraIncomeProjection[] = useMemo(() =>
    (state.extraIncomes || [])
      .filter(e => e.recurrence === 'semiannual' || e.recurrence === 'annual' || e.recurrence === 'monthly')
      .map(e => ({
        amount: e.amount,
        currency: e.currency as 'COP' | 'USD',
        recurrence: e.recurrence,
        months: e.months,
      })),
    [state.extraIncomes],
  );

  const projectionData = useMemo(() => {
    const realData = calculateProjection(
      state.debts, 
      state.expenses, 
      totalIncomeCOP, 
      totalIncomeUSD, 
      trm,
      projectionMonths,
      actualSavingsMonthly,
      extraIncomeProjections
    );

    let scenarioData: any[] | null = null;
    if (activeScenarioId) {
      const scenario = state.scenarios.find(s => s.id === activeScenarioId);
      if (scenario) {
        const scenarioDebts = state.debts.filter(d => !scenario.disabledDebtIds.includes(d.id));
        const scenarioExpenses = state.expenses.filter(e => !scenario.disabledExpenseIds.includes(e.id));
        const scenarioIncomeCOP = totalIncomeCOP + scenario.extraIncomeCOP;
        const scenarioIncomeUSD = totalIncomeUSD + scenario.extraIncomeUSD;
        
        const extraIncomeTotal = scenario.extraIncomeCOP + (scenario.extraIncomeUSD * trm);
        const scenarioSavingsMonthly = actualSavingsMonthly + extraIncomeTotal;

        scenarioData = calculateProjection(
          scenarioDebts, 
          scenarioExpenses, 
          scenarioIncomeCOP, 
          scenarioIncomeUSD, 
          trm,
          projectionMonths,
          scenarioSavingsMonthly,
          extraIncomeProjections
        );
      }
    }

    return realData.map((rd, i) => ({
      ...rd,
      DeudaEscenario: scenarioData ? scenarioData[i].Deuda : undefined,
      AhorroEscenario: scenarioData ? scenarioData[i].Ahorro : undefined,
      PagoDeudaMensualEscenario: scenarioData ? scenarioData[i].PagoDeudaMensual : undefined,
    }));
  }, [state, trm, activeScenarioId, projectionMonths, actualSavingsMonthly, totalIncomeCOP, totalIncomeUSD, extraIncomeProjections]);

  const finalSavings = projectionData[projectionData.length - 1].Ahorro;
  const debtFreeMonth = projectionData.findIndex(d => d.Deuda <= 0);
  
  const finalSavingsEscenario = projectionData[projectionData.length - 1].AhorroEscenario;
  const debtFreeMonthEscenario = projectionData.findIndex(d => d.DeudaEscenario !== undefined && d.DeudaEscenario <= 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0a2540]">Proyecciones y Escenarios</h1>
          <p className="text-[#425466] mt-1">Simula cómo cambiaría tu futuro financiero al modificar tus hábitos.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={() => setIsEditingSettings(!isEditingSettings)}
            className="p-2 text-[#425466] hover:bg-white border border-[#e2e8f0] rounded-lg bg-[#f8fafc] transition-colors"
            title="Configurar Proyección"
          >
            <SettingsIcon className="w-5 h-5" />
          </button>

          <select 
            value={activeScenarioId || ''}
            onChange={e => setActiveScenarioId(e.target.value || null)}
            className="px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff] bg-white text-sm"
          >
            <option value="">Realidad Actual</option>
            {state.scenarios.map(s => (
              <option key={s.id} value={s.id}>Escenario: {s.name}</option>
            ))}
          </select>
          
          {activeScenarioId && !isEditingScenario && (
            <>
              <button 
                onClick={() => handleEditScenario(state.scenarios.find(s => s.id === activeScenarioId)!)}
                className="p-2 text-[#8792a2] hover:text-[#635bff] bg-white border border-[#e2e8f0] rounded-lg"
                title="Editar Escenario"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button 
                onClick={() => handleDeleteScenario(activeScenarioId)}
                className="p-2 text-[#8792a2] hover:text-red-600 bg-white border border-[#e2e8f0] rounded-lg"
                title="Eliminar Escenario"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
          
          <button 
            onClick={handleCreateScenario}
            className="bg-[#635bff] hover:bg-[#0a2540] text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 text-sm"
          >
            <Plus className="w-4 h-4" />
            Nuevo Escenario
          </button>
        </div>
      </div>

      {isEditingSettings && (
        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-[#0a2540] flex items-center gap-2">
              <SettingsIcon className="w-5 h-5 text-[#635bff]" />
              Configuración de Proyección y Ahorro
            </h2>
            <button onClick={() => setIsEditingSettings(false)} className="text-[#8792a2] hover:text-[#0a2540]">
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#425466] mb-1">Período a Proyectar</label>
                <select 
                  value={settingsForm.projectionMonths}
                  onChange={e => setSettingsForm({...settingsForm, projectionMonths: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff]"
                >
                  <option value={6}>6 Meses</option>
                  <option value={12}>1 Año</option>
                  <option value={24}>2 Años</option>
                  <option value={36}>3 Años</option>
                  <option value={48}>4 Años</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#425466] mb-1">Margen de Seguridad (%)</label>
                <input 
                  type="number" 
                  value={settingsForm.marginPercentage}
                  onChange={e => setSettingsForm({...settingsForm, marginPercentage: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff]"
                  min="0" max="100"
                />
                <p className="text-xs text-[#8792a2] mt-1">Porcentaje de tu dinero libre que quieres dejar sin ahorrar para imprevistos.</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#425466] mb-1">Ahorro Real Mensual (COP)</label>
                <input 
                  type="number" 
                  value={settingsForm.actualCOP}
                  onChange={e => setSettingsForm({...settingsForm, actualCOP: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#425466] mb-1">Ahorro Real Mensual (USD)</label>
                <input 
                  type="number" 
                  value={settingsForm.actualUSD}
                  onChange={e => setSettingsForm({...settingsForm, actualUSD: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff]"
                />
              </div>
            </div>

            <div className="bg-[#f8fafc] p-4 rounded-lg border border-[#e2e8f0] space-y-3">
              <div>
                <div className="text-sm font-medium text-[#425466]">Dinero Libre Mensual</div>
                <div className="text-lg font-bold text-[#0a2540]">{formatCurrency(availableMoney, 'COP')}</div>
              </div>
              <div>
                <div className="text-sm font-medium text-[#425466]">Ahorro Recomendado</div>
                <div className="text-lg font-bold text-emerald-600">{formatCurrency(recommendedSavings, 'COP')}</div>
              </div>
              <div>
                <div className="text-sm font-medium text-[#425466]">Ahorro Real Configurado</div>
                <div className={`text-lg font-bold ${actualSavingsMonthly >= recommendedSavings ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {formatCurrency(actualSavingsMonthly, 'COP')}
                </div>
              </div>
            </div>
          </div>
          
          <div className="mt-6 flex justify-end">
            <button 
              onClick={handleSaveSettings}
              className="bg-[#635bff] hover:bg-[#0a2540] text-white px-6 py-2 rounded-lg font-medium transition-colors flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Guardar Configuración
            </button>
          </div>
        </div>
      )}

      {/* Scenario Editor Modal */}
      {isEditingScenario && (
        <div className="bg-white p-6 rounded-xl border border-[#635bff] shadow-md mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-[#0a2540]">Configurar Escenario</h2>
            <button onClick={() => setIsEditingScenario(false)} className="text-[#8792a2] hover:text-[#0a2540]">
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#425466] mb-1">Nombre del Escenario</label>
                <input 
                  type="text" 
                  value={scenarioForm.name}
                  onChange={e => setScenarioForm({...scenarioForm, name: e.target.value})}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff]"
                  placeholder="Ej. Si pago el carro y gano más"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#425466] mb-1">Ingreso Extra (COP)</label>
                  <input 
                    type="number" 
                    value={scenarioForm.extraIncomeCOP}
                    onChange={e => setScenarioForm({...scenarioForm, extraIncomeCOP: Number(e.target.value)})}
                    className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#425466] mb-1">Ingreso Extra (USD)</label>
                  <input 
                    type="number" 
                    value={scenarioForm.extraIncomeUSD}
                    onChange={e => setScenarioForm({...scenarioForm, extraIncomeUSD: Number(e.target.value)})}
                    className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff]"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#425466] mb-2">Gastos y Obligaciones a Incluir</label>
                <div className="max-h-32 overflow-y-auto border border-[#e2e8f0] rounded-lg p-2 space-y-1 bg-[#f8fafc]">
                  {state.expenses.map(exp => {
                    const isIncluded = !scenarioForm.disabledExpenseIds?.includes(exp.id);
                    return (
                      <label key={exp.id} className="flex items-center gap-2 text-sm cursor-pointer p-1 hover:bg-white rounded">
                        <input 
                          type="checkbox" 
                          checked={isIncluded}
                          onChange={(e) => {
                            const disabled = scenarioForm.disabledExpenseIds || [];
                            if (e.target.checked) {
                              setScenarioForm({...scenarioForm, disabledExpenseIds: disabled.filter(id => id !== exp.id)});
                            } else {
                              setScenarioForm({...scenarioForm, disabledExpenseIds: [...disabled, exp.id]});
                            }
                          }}
                          className="text-[#635bff] rounded border-[#e2e8f0] focus:ring-[#635bff]"
                        />
                        <span className={isIncluded ? 'text-[#0a2540]' : 'text-[#8792a2] line-through'}>
                          {exp.description} ({formatCurrency(exp.amount, exp.currency)})
                        </span>
                      </label>
                    );
                  })}
                  {state.expenses.length === 0 && <span className="text-xs text-[#8792a2]">No hay gastos registrados</span>}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#425466] mb-2">Deudas a Incluir</label>
                <div className="max-h-32 overflow-y-auto border border-[#e2e8f0] rounded-lg p-2 space-y-1 bg-[#f8fafc]">
                  {state.debts.map(debt => {
                    const isIncluded = !scenarioForm.disabledDebtIds?.includes(debt.id);
                    return (
                      <label key={debt.id} className="flex items-center gap-2 text-sm cursor-pointer p-1 hover:bg-white rounded">
                        <input 
                          type="checkbox" 
                          checked={isIncluded}
                          onChange={(e) => {
                            const disabled = scenarioForm.disabledDebtIds || [];
                            if (e.target.checked) {
                              setScenarioForm({...scenarioForm, disabledDebtIds: disabled.filter(id => id !== debt.id)});
                            } else {
                              setScenarioForm({...scenarioForm, disabledDebtIds: [...disabled, debt.id]});
                            }
                          }}
                          className="text-[#635bff] rounded border-[#e2e8f0] focus:ring-[#635bff]"
                        />
                        <span className={isIncluded ? 'text-[#0a2540]' : 'text-[#8792a2] line-through'}>
                          {debt.name} (Cuota: {formatCurrency(debt.monthlyPayment, debt.currency)})
                        </span>
                      </label>
                    );
                  })}
                  {state.debts.length === 0 && <span className="text-xs text-[#8792a2]">No hay deudas registradas</span>}
                </div>
              </div>
            </div>
          </div>
          
          <div className="mt-6 flex justify-end">
            <button 
              onClick={handleSaveScenario}
              className="bg-[#635bff] hover:bg-[#0a2540] text-white px-6 py-2 rounded-lg font-medium transition-colors flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Guardar Escenario
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm flex items-start gap-4">
          <div className="p-3 bg-emerald-50 rounded-lg">
            <PiggyBank className="w-6 h-6 text-emerald-600" />
          </div>
          <div className="w-full">
            <h3 className="text-sm font-medium text-[#425466]">
              Ahorro Proyectado (
              {projectionMonths === 12
                ? '1 año'
                : projectionMonths === 24
                ? '2 años'
                : projectionMonths === 36
                ? '3 años'
                : projectionMonths === 48
                ? '4 años'
                : `${projectionMonths} meses`}
              )
            </h3>
            <div className="flex justify-between items-end mt-1">
              <div>
                <div className="text-2xl font-bold text-[#0a2540]">{formatCurrency(finalSavings, 'COP')}</div>
                <p className="text-xs text-[#8792a2] mt-1">Realidad Actual</p>
              </div>
              {activeScenarioId && finalSavingsEscenario !== undefined && (
                <div className="text-right">
                  <div className="text-xl font-bold text-[#635bff]">{formatCurrency(finalSavingsEscenario, 'COP')}</div>
                  <p className="text-xs text-[#635bff] mt-1">En Escenario</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm flex items-start gap-4">
          <div className="p-3 bg-indigo-50 rounded-lg">
            <CreditCard className="w-6 h-6 text-[#635bff]" />
          </div>
          <div className="w-full">
            <h3 className="text-sm font-medium text-[#425466]">Libertad Financiera</h3>
            <div className="flex justify-between items-end mt-1">
              <div>
                <div className="text-2xl font-bold text-[#0a2540]">
                  {debtFreeMonth === 0 ? '¡Sin deudas!' : debtFreeMonth === -1 ? `Más de ${projectionMonths} meses` : `En ${debtFreeMonth} meses`}
                </div>
                <p className="text-xs text-[#8792a2] mt-1">Realidad Actual</p>
              </div>
              {activeScenarioId && debtFreeMonthEscenario !== undefined && (
                <div className="text-right">
                  <div className="text-xl font-bold text-[#635bff]">
                    {debtFreeMonthEscenario === 0 ? '¡Sin deudas!' : debtFreeMonthEscenario === -1 ? `Más de ${projectionMonths} meses` : `En ${debtFreeMonthEscenario} meses`}
                  </div>
                  <p className="text-xs text-[#635bff] mt-1">En Escenario</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
        <h2 className="text-lg font-semibold text-[#0a2540] mb-6 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#635bff]" />
          Evolución de Deuda vs Ahorro (COP)
        </h2>
        <div className="h-96 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={projectionData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis 
                dataKey="month" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#425466', fontSize: 12 }} 
                dy={10} 
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#425466', fontSize: 12 }} 
                tickFormatter={(value) => `$${(value/1000000).toFixed(1)}M`}
              />
              <Tooltip 
                contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                formatter={(value: number, name: string) => {
                  let label = name;
                  if (name === 'DeudaEscenario') label = 'Deuda (Escenario)';
                  if (name === 'AhorroEscenario') label = 'Ahorro (Escenario)';
                  if (name === 'PagoDeudaMensual') label = 'Pago mensual de deuda';
                  if (name === 'PagoDeudaMensualEscenario') label = 'Pago mensual de deuda (Escenario)';
                  return [formatCurrency(value, 'COP'), label];
                }}
              />
              <Legend wrapperStyle={{ paddingTop: '20px' }} formatter={(value) => {
                if (value === 'DeudaEscenario') return 'Deuda (Escenario)';
                if (value === 'AhorroEscenario') return 'Ahorro (Escenario)';
                 if (value === 'PagoDeudaMensual') return 'Pago mensual de deuda';
                 if (value === 'PagoDeudaMensualEscenario') return 'Pago mensual de deuda (Escenario)';
                return value;
              }} />
              
              {/* Realidad */}
              <Line type="monotone" dataKey="Deuda" stroke="#ef4444" strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="Ahorro" stroke="#10b981" strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="PagoDeudaMensual" stroke="#f97316" strokeWidth={2} strokeDasharray="4 4" dot={false} activeDot={{ r: 5 }} />
              
              {/* Escenario */}
              {activeScenarioId && (
                <>
                  <Line type="monotone" dataKey="DeudaEscenario" stroke="#fca5a5" strokeWidth={3} strokeDasharray="5 5" dot={false} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="AhorroEscenario" stroke="#6ee7b7" strokeWidth={3} strokeDasharray="5 5" dot={false} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="PagoDeudaMensualEscenario" stroke="#fed7aa" strokeWidth={2} strokeDasharray="3 3" dot={false} activeDot={{ r: 5 }} />
                </>
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
