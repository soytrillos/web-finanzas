import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppState, Expense, Debt, Income, Settings, Scenario, Savings, CustomCategory, PaymentRecord, ExtraIncome, FinancialGoal, Asset, TaxProfile } from './types';
import { api } from './api';

const emptyState: AppState = {
  expenses: [],
  debts: [],
  income: { firstHalfCOP: 0, secondHalfCOP: 0, firstHalfUSD: 0, secondHalfUSD: 0 },
  settings: { trm: 3950, projectionMonths: 24, hideDashboardDetails: false },
  savings: { actualCOP: 0, actualUSD: 0, marginPercentage: 10 },
  scenarios: [],
  customCategories: [],
  paymentRecords: [],
  extraIncomes: [],
  goals: [],
  assets: [],
  taxProfile: {
    regime: 'asalariado',
    year: 2026,
    ingresosBrutosAnuales: 0,
    retencionesPagadas: 0,
    aportesSaludAnual: 0,
    aportesPensionAnual: 0,
    interesesVivienda: 0,
    dependientes: 0,
    medicinaPrepagada: 0,
    aportesVoluntariosPension: 0,
    aportesAFC: 0,
    cesantiasRecibidas: 0,
    uvtValue: 49799,
  },
};

interface StoreContextType {
  state: AppState;
  isLoading: boolean;
  addExpense: (expense: Omit<Expense, 'id'>) => Promise<Expense | null>;
  updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addDebt: (debt: Omit<Debt, 'id'>) => Promise<void>;
  updateDebt: (id: string, updates: Partial<Debt>) => Promise<void>;
  deleteDebt: (id: string) => Promise<void>;
  updateIncome: (income: Income) => Promise<void>;
  updateSettings: (settings: Settings) => Promise<void>;
  updateSavings: (savings: Savings) => Promise<void>;
  addScenario: (scenario: Omit<Scenario, 'id'>) => Promise<void>;
  updateScenario: (id: string, updates: Partial<Scenario>) => Promise<void>;
  deleteScenario: (id: string) => Promise<void>;
  addCustomCategory: (category: Omit<CustomCategory, 'id'>) => Promise<void>;
  deleteCustomCategory: (id: string) => Promise<void>;
  addPaymentRecord: (record: Omit<PaymentRecord, 'id'>) => Promise<void>;
  updatePaymentRecord: (id: string, updates: Partial<PaymentRecord>) => Promise<void>;
  addExtraIncome: (extra: Omit<ExtraIncome, 'id'>) => Promise<void>;
  updateExtraIncome: (id: string, updates: Partial<ExtraIncome>) => Promise<void>;
  deleteExtraIncome: (id: string) => Promise<void>;
  addGoal: (goal: Omit<FinancialGoal, 'id'>) => Promise<void>;
  updateGoal: (id: string, updates: Partial<FinancialGoal>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  addAsset: (asset: Omit<Asset, 'id'>) => Promise<void>;
  updateAsset: (id: string, updates: Partial<Asset>) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  updateTaxProfile: (taxProfile: TaxProfile) => Promise<void>;
}

// Keep updatePaymentRecord on state for backward compat in Dashboard
type StateWithHelper = AppState & {
  updatePaymentRecord: (id: string, updates: Partial<PaymentRecord>) => Promise<void>;
  addPaymentRecord: (record: Omit<PaymentRecord, 'id'>) => Promise<void>;
};

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AppState>(emptyState);
  const [isLoading, setIsLoading] = useState(true);

  // Load full state from API on mount
  useEffect(() => {
    setIsLoading(true);
    api.get<AppState>('/state')
      .then(data => setState(data))
      .catch(err => console.error('Error loading state:', err))
      .finally(() => setIsLoading(false));
  }, []);

  // --- Expenses ---
  const addExpense = async (expense: Omit<Expense, 'id'>): Promise<Expense | null> => {
    const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
    setState(prev => ({ ...prev, expenses: [{ ...expense, id: tempId }, ...prev.expenses] }));
    try {
      const saved = await api.post<Expense>('/expenses', expense);
      setState(prev => ({ ...prev, expenses: prev.expenses.map(e => e.id === tempId ? saved : e) }));
      return saved;
    } catch (err) {
      setState(prev => ({ ...prev, expenses: prev.expenses.filter(e => e.id !== tempId) }));
      throw err;
    }
  };

  const updateExpense = async (id: string, updates: Partial<Expense>) => {
    const prev_expense = state.expenses.find(e => e.id === id);
    setState(prev => ({ ...prev, expenses: prev.expenses.map(e => e.id === id ? { ...e, ...updates } : e) }));
    try {
      const merged = { ...prev_expense, ...updates };
      await api.put(`/expenses/${id}`, merged);
    } catch (err) {
      if (prev_expense) setState(prev => ({ ...prev, expenses: prev.expenses.map(e => e.id === id ? prev_expense : e) }));
      throw err;
    }
  };

  const deleteExpense = async (id: string) => {
    const backup = state.expenses.find(e => e.id === id);
    setState(prev => ({ ...prev, expenses: prev.expenses.filter(e => e.id !== id) }));
    try {
      await api.delete(`/expenses/${id}`);
    } catch (err) {
      if (backup) setState(prev => ({ ...prev, expenses: [...prev.expenses, backup] }));
      throw err;
    }
  };

  // --- Debts ---
  const addDebt = async (debt: Omit<Debt, 'id'>) => {
    const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
    setState(prev => ({ ...prev, debts: [{ ...debt, id: tempId }, ...prev.debts] }));
    try {
      const saved = await api.post<Debt>('/debts', debt);
      setState(prev => ({ ...prev, debts: prev.debts.map(d => d.id === tempId ? saved : d) }));
    } catch (err) {
      setState(prev => ({ ...prev, debts: prev.debts.filter(d => d.id !== tempId) }));
      throw err;
    }
  };

  const updateDebt = async (id: string, updates: Partial<Debt>) => {
    const prev_debt = state.debts.find(d => d.id === id);
    setState(prev => ({ ...prev, debts: prev.debts.map(d => d.id === id ? { ...d, ...updates } : d) }));
    try {
      const merged = { ...prev_debt, ...updates };
      await api.put(`/debts/${id}`, merged);
    } catch (err) {
      if (prev_debt) setState(prev => ({ ...prev, debts: prev.debts.map(d => d.id === id ? prev_debt : d) }));
      throw err;
    }
  };

  const deleteDebt = async (id: string) => {
    const backup = state.debts.find(d => d.id === id);
    setState(prev => ({ ...prev, debts: prev.debts.filter(d => d.id !== id) }));
    try {
      await api.delete(`/debts/${id}`);
    } catch (err) {
      if (backup) setState(prev => ({ ...prev, debts: [...prev.debts, backup] }));
      throw err;
    }
  };

  // --- Income ---
  const updateIncome = async (income: Income) => {
    const backup = state.income;
    setState(prev => ({ ...prev, income }));
    try {
      await api.put('/income', income);
    } catch (err) {
      setState(prev => ({ ...prev, income: backup }));
      throw err;
    }
  };

  // --- Settings ---
  const updateSettings = async (settings: Settings) => {
    const backup = state.settings;
    setState(prev => ({ ...prev, settings: { ...prev.settings, ...settings } }));
    try {
      await api.put('/settings', { ...state.settings, ...settings });
    } catch (err) {
      setState(prev => ({ ...prev, settings: backup }));
      throw err;
    }
  };

  // --- Savings ---
  const updateSavings = async (savings: Savings) => {
    const backup = state.savings;
    setState(prev => ({ ...prev, savings }));
    try {
      await api.put('/savings', savings);
    } catch (err) {
      setState(prev => ({ ...prev, savings: backup }));
      throw err;
    }
  };

  // --- Scenarios ---
  const addScenario = async (scenario: Omit<Scenario, 'id'>) => {
    const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
    setState(prev => ({ ...prev, scenarios: [...prev.scenarios, { ...scenario, id: tempId }] }));
    try {
      const saved = await api.post<Scenario>('/scenarios', scenario);
      setState(prev => ({ ...prev, scenarios: prev.scenarios.map(s => s.id === tempId ? saved : s) }));
    } catch (err) {
      setState(prev => ({ ...prev, scenarios: prev.scenarios.filter(s => s.id !== tempId) }));
      throw err;
    }
  };

  const updateScenario = async (id: string, updates: Partial<Scenario>) => {
    const prev_scenario = state.scenarios.find(s => s.id === id);
    setState(prev => ({ ...prev, scenarios: prev.scenarios.map(s => s.id === id ? { ...s, ...updates } : s) }));
    try {
      const merged = { ...prev_scenario, ...updates };
      await api.put(`/scenarios/${id}`, merged);
    } catch (err) {
      if (prev_scenario) setState(prev => ({ ...prev, scenarios: prev.scenarios.map(s => s.id === id ? prev_scenario : s) }));
      throw err;
    }
  };

  const deleteScenario = async (id: string) => {
    const backup = state.scenarios.find(s => s.id === id);
    setState(prev => ({ ...prev, scenarios: prev.scenarios.filter(s => s.id !== id) }));
    try {
      await api.delete(`/scenarios/${id}`);
    } catch (err) {
      if (backup) setState(prev => ({ ...prev, scenarios: [...prev.scenarios, backup] }));
      throw err;
    }
  };

  // --- Custom Categories ---
  const addCustomCategory = async (category: Omit<CustomCategory, 'id'>) => {
    const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
    setState(prev => ({ ...prev, customCategories: [...(prev.customCategories || []), { ...category, id: tempId }] }));
    try {
      const saved = await api.post<CustomCategory>('/categories', category);
      setState(prev => ({ ...prev, customCategories: (prev.customCategories || []).map(c => c.id === tempId ? saved : c) }));
    } catch (err) {
      setState(prev => ({ ...prev, customCategories: (prev.customCategories || []).filter(c => c.id !== tempId) }));
      throw err;
    }
  };

  const deleteCustomCategory = async (id: string) => {
    const backup = state.customCategories?.find(c => c.id === id);
    setState(prev => ({ ...prev, customCategories: (prev.customCategories || []).filter(c => c.id !== id) }));
    try {
      await api.delete(`/categories/${id}`);
    } catch (err) {
      if (backup) setState(prev => ({ ...prev, customCategories: [...(prev.customCategories || []), backup] }));
      throw err;
    }
  };

  // --- Payment Records ---
  const addPaymentRecord = async (record: Omit<PaymentRecord, 'id'>) => {
    const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
    setState(prev => ({ ...prev, paymentRecords: [...(prev.paymentRecords || []), { ...record, id: tempId }] }));
    try {
      const saved = await api.post<PaymentRecord>('/payment-records', record);
      setState(prev => ({ ...prev, paymentRecords: (prev.paymentRecords || []).map(r => r.id === tempId ? saved : r) }));
    } catch (err) {
      setState(prev => ({ ...prev, paymentRecords: (prev.paymentRecords || []).filter(r => r.id !== tempId) }));
      throw err;
    }
  };

  const updatePaymentRecord = async (id: string, updates: Partial<PaymentRecord>) => {
    const prev_record = state.paymentRecords?.find(r => r.id === id);
    setState(prev => ({ ...prev, paymentRecords: (prev.paymentRecords || []).map(r => r.id === id ? { ...r, ...updates } : r) }));
    try {
      await api.put(`/payment-records/${id}`, updates);
    } catch (err) {
      if (prev_record) setState(prev => ({ ...prev, paymentRecords: (prev.paymentRecords || []).map(r => r.id === id ? prev_record : r) }));
      throw err;
    }
  };

  // --- Extra Incomes ---
  const addExtraIncome = async (extra: Omit<ExtraIncome, 'id'>) => {
    const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
    setState(prev => ({ ...prev, extraIncomes: [...(prev.extraIncomes || []), { ...extra, id: tempId }] }));
    try {
      const saved = await api.post<ExtraIncome>('/extra-incomes', extra);
      setState(prev => ({ ...prev, extraIncomes: (prev.extraIncomes || []).map(e => e.id === tempId ? saved : e) }));
    } catch (err) {
      setState(prev => ({ ...prev, extraIncomes: (prev.extraIncomes || []).filter(e => e.id !== tempId) }));
      throw err;
    }
  };

  const updateExtraIncome = async (id: string, updates: Partial<ExtraIncome>) => {
    const prev_extra = state.extraIncomes?.find(e => e.id === id);
    setState(prev => ({ ...prev, extraIncomes: (prev.extraIncomes || []).map(e => e.id === id ? { ...e, ...updates } : e) }));
    try {
      await api.put(`/extra-incomes/${id}`, updates);
    } catch (err) {
      if (prev_extra) setState(prev => ({ ...prev, extraIncomes: (prev.extraIncomes || []).map(e => e.id === id ? prev_extra : e) }));
      throw err;
    }
  };

  const deleteExtraIncome = async (id: string) => {
    const backup = state.extraIncomes?.find(e => e.id === id);
    setState(prev => ({ ...prev, extraIncomes: (prev.extraIncomes || []).filter(e => e.id !== id) }));
    try {
      await api.delete(`/extra-incomes/${id}`);
    } catch (err) {
      if (backup) setState(prev => ({ ...prev, extraIncomes: [...(prev.extraIncomes || []), backup] }));
      throw err;
    }
  };

  // --- Goals ---
  const addGoal = async (goal: Omit<FinancialGoal, 'id'>) => {
    const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
    setState(prev => ({ ...prev, goals: [...(prev.goals || []), { ...goal, id: tempId }] }));
    try {
      const saved = await api.post<FinancialGoal>('/goals', goal);
      setState(prev => ({ ...prev, goals: (prev.goals || []).map(g => g.id === tempId ? saved : g) }));
    } catch (err) {
      setState(prev => ({ ...prev, goals: (prev.goals || []).filter(g => g.id !== tempId) }));
      throw err;
    }
  };

  const updateGoal = async (id: string, updates: Partial<FinancialGoal>) => {
    const prev_goal = state.goals?.find(g => g.id === id);
    setState(prev => ({ ...prev, goals: (prev.goals || []).map(g => g.id === id ? { ...g, ...updates } : g) }));
    try {
      const merged = { ...prev_goal, ...updates };
      await api.put(`/goals/${id}`, merged);
    } catch (err) {
      if (prev_goal) setState(prev => ({ ...prev, goals: (prev.goals || []).map(g => g.id === id ? prev_goal : g) }));
      throw err;
    }
  };

  const deleteGoal = async (id: string) => {
    const backup = state.goals?.find(g => g.id === id);
    setState(prev => ({ ...prev, goals: (prev.goals || []).filter(g => g.id !== id) }));
    try {
      await api.delete(`/goals/${id}`);
    } catch (err) {
      if (backup) setState(prev => ({ ...prev, goals: [...(prev.goals || []), backup] }));
      throw err;
    }
  };

  // --- Assets ---
  const addAsset = async (asset: Omit<Asset, 'id'>) => {
    const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
    setState(prev => ({ ...prev, assets: [...(prev.assets || []), { ...asset, id: tempId }] }));
    try {
      const saved = await api.post<Asset>('/assets', asset);
      setState(prev => ({ ...prev, assets: (prev.assets || []).map(a => a.id === tempId ? saved : a) }));
    } catch (err) {
      setState(prev => ({ ...prev, assets: (prev.assets || []).filter(a => a.id !== tempId) }));
      throw err;
    }
  };

  const updateAsset = async (id: string, updates: Partial<Asset>) => {
    const prev_asset = state.assets?.find(a => a.id === id);
    setState(prev => ({ ...prev, assets: (prev.assets || []).map(a => a.id === id ? { ...a, ...updates } : a) }));
    try {
      const merged = { ...prev_asset, ...updates };
      await api.put(`/assets/${id}`, merged);
    } catch (err) {
      if (prev_asset) setState(prev => ({ ...prev, assets: (prev.assets || []).map(a => a.id === id ? prev_asset : a) }));
      throw err;
    }
  };

  const deleteAsset = async (id: string) => {
    const backup = state.assets?.find(a => a.id === id);
    setState(prev => ({ ...prev, assets: (prev.assets || []).filter(a => a.id !== id) }));
    try {
      await api.delete(`/assets/${id}`);
    } catch (err) {
      if (backup) setState(prev => ({ ...prev, assets: [...(prev.assets || []), backup] }));
      throw err;
    }
  };

  // --- Tax Profile ---
  const updateTaxProfile = async (taxProfile: TaxProfile) => {
    const backup = state.taxProfile;
    setState(prev => ({ ...prev, taxProfile }));
    try {
      await api.put('/tax-profile', taxProfile);
    } catch (err) {
      setState(prev => ({ ...prev, taxProfile: backup }));
      throw err;
    }
  };

  // Attach helpers on state for Dashboard backward compat (state.updatePaymentRecord / state.addPaymentRecord)
  const stateWithHelpers: StateWithHelper = {
    ...state,
    updatePaymentRecord,
    addPaymentRecord,
  };

  return (
    <StoreContext.Provider value={{
      state: stateWithHelpers as AppState,
      isLoading,
      addExpense, updateExpense, deleteExpense,
      addDebt, updateDebt, deleteDebt,
      updateIncome, updateSettings, updateSavings,
      addScenario, updateScenario, deleteScenario,
      addCustomCategory, deleteCustomCategory,
      addPaymentRecord, updatePaymentRecord,
      addExtraIncome, updateExtraIncome, deleteExtraIncome,
      addGoal, updateGoal, deleteGoal,
      addAsset, updateAsset, deleteAsset,
      updateTaxProfile,
    }}>
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used within StoreProvider');
  return context;
};
