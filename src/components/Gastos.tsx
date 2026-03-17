import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useStore } from '../store';
import { 
  Plus, Trash2, Edit2, Search, 
  ShoppingCart, Car, Zap, Coffee, HeartPulse, MoreHorizontal,
  Wallet, Receipt, Calendar, ArrowDownCircle, ArrowUpCircle,
  PieChart, TrendingDown, X,
  Briefcase, Gift, Home, Music, Smartphone, Plane, Book, Dumbbell, Video, ShoppingBag, Settings,
  Sparkles, Loader2
} from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { formatCurrency, convertToCOP } from '../utils';
import { Currency, Expense } from '../types';
import { aiApi, CategorySuggestion, AntExpenseResult } from '../api';

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  'Alimentación': ShoppingCart,
  'Transporte': Car,
  'Servicios': Zap,
  'Ocio': Coffee,
  'Salud': HeartPulse,
  'Otros': MoreHorizontal
};

const CATEGORY_STYLES: Record<string, { bg: string, text: string, border: string, fill: string }> = {
  'Alimentación': { bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-orange-200', fill: 'bg-orange-500' },
  'Transporte': { bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-blue-200', fill: 'bg-blue-500' },
  'Servicios': { bg: 'bg-yellow-50', text: 'text-yellow-600', border: 'border-yellow-200', fill: 'bg-yellow-500' },
  'Ocio': { bg: 'bg-purple-50', text: 'text-purple-600', border: 'border-purple-200', fill: 'bg-purple-500' },
  'Salud': { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200', fill: 'bg-red-500' },
  'Otros': { bg: 'bg-slate-50', text: 'text-slate-600', border: 'border-slate-200', fill: 'bg-slate-500' }
};

const AVAILABLE_ICONS: Record<string, React.ElementType> = {
  Briefcase, Gift, Home, Music, Smartphone, Plane, Book, Dumbbell, Video, ShoppingBag
};

const COLOR_MAP: Record<string, { bg: string, text: string, border: string, fill: string }> = {
  blue: { bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-blue-200', fill: 'bg-blue-500' },
  green: { bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-200', fill: 'bg-emerald-500' },
  red: { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200', fill: 'bg-red-500' },
  yellow: { bg: 'bg-amber-50', text: 'text-amber-600', border: 'border-amber-200', fill: 'bg-amber-500' },
  purple: { bg: 'bg-purple-50', text: 'text-purple-600', border: 'border-purple-200', fill: 'bg-purple-500' },
  orange: { bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-orange-200', fill: 'bg-orange-500' },
  pink: { bg: 'bg-pink-50', text: 'text-pink-600', border: 'border-pink-200', fill: 'bg-pink-500' },
  teal: { bg: 'bg-teal-50', text: 'text-teal-600', border: 'border-teal-200', fill: 'bg-teal-500' },
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-600', border: 'border-indigo-200', fill: 'bg-indigo-500' },
};

export function Gastos() {
  const { state, addExpense, updateExpense, deleteExpense, addCustomCategory, deleteCustomCategory } = useStore();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'variable' | 'obligation'>('all');
  const [filterFortnight, setFilterFortnight] = useState<'all' | '15' | '30'>('all');
  const [isManagingCategories, setIsManagingCategories] = useState(false);
  const [antAlert, setAntAlert] = useState<AntExpenseResult | null>(null);

  const [newCategory, setNewCategory] = useState({
    name: '',
    iconName: 'Briefcase',
    color: 'blue'
  });

  const [newExpense, setNewExpense] = useState({
    description: '',
    amount: '',
    currency: 'COP' as Currency,
    category: 'Alimentación',
    date: new Date().toISOString().split('T')[0],
    isObligation: false,
    paymentPeriod: '15' as '15' | '30'
  });

  const [suggestion, setSuggestion] = useState<CategorySuggestion | null>(null);
  const [suggestionLoading, setSuggestionLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const requestSuggestion = useCallback((description: string, cats: string[]) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (description.trim().length < 3) {
      setSuggestion(null);
      return;
    }
    setSuggestionLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const result = await aiApi.suggestCategory(description, cats);
        setSuggestion(result);
      } catch {
        setSuggestion(null);
      } finally {
        setSuggestionLoading(false);
      }
    }, 600);
  }, []);

  useEffect(() => {
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, []);

  const getCategoryIcon = (catName: string) => {
    if (CATEGORY_ICONS[catName]) return CATEGORY_ICONS[catName];
    const custom = (state.customCategories || []).find(c => c.name === catName);
    if (custom && AVAILABLE_ICONS[custom.iconName]) return AVAILABLE_ICONS[custom.iconName];
    return MoreHorizontal;
  };

  const getCategoryStyles = (catName: string) => {
    if (CATEGORY_STYLES[catName]) return CATEGORY_STYLES[catName];
    const custom = (state.customCategories || []).find(c => c.name === catName);
    if (custom && COLOR_MAP[custom.color]) return COLOR_MAP[custom.color];
    return CATEGORY_STYLES['Otros'];
  };

  const allCategories = useMemo(() => {
    return [
      ...Object.keys(CATEGORY_ICONS).map(name => ({ name, isCustom: false })),
      ...(state.customCategories || []).map(c => ({ name: c.name, isCustom: true }))
    ];
  }, [state.customCategories]);

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.name.trim()) return;
    
    // Check if category already exists
    if (allCategories.some(c => c.name.toLowerCase() === newCategory.name.trim().toLowerCase())) {
      alert('Esta categoría ya existe.');
      return;
    }

    addCustomCategory({
      name: newCategory.name.trim(),
      iconName: newCategory.iconName,
      color: newCategory.color
    });
    setNewCategory({ name: '', iconName: 'Briefcase', color: 'blue' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpense.description || !newExpense.amount) return;
    
    const expenseData = {
      description: newExpense.description,
      amount: Number(newExpense.amount),
      currency: newExpense.currency,
      category: newExpense.category,
      date: new Date(newExpense.date).toISOString(),
      isObligation: newExpense.isObligation,
      paymentPeriod: newExpense.isObligation ? newExpense.paymentPeriod : undefined
    };

    if (editingId) {
      updateExpense(editingId, expenseData);
      setEditingId(null);
    } else {
      const saved = await addExpense(expenseData);
      if (saved && !expenseData.isObligation) {
        try {
          const result = await aiApi.detectAntExpense(saved.id);
          if (result.isAntExpense) {
            setAntAlert(result);
            window.dispatchEvent(new CustomEvent('ant-expense-detected', { detail: result }));
            setTimeout(() => setAntAlert(null), 8000);
          }
        } catch { /* detection is best-effort */ }
      }
    }
    
    setNewExpense({
      description: '',
      amount: '',
      currency: 'COP',
      category: 'Alimentación',
      date: new Date().toISOString().split('T')[0],
      isObligation: false,
      paymentPeriod: '15'
    });
    setIsAdding(false);
  };

  const handleEdit = (expense: Expense) => {
    setNewExpense({
      description: expense.description || '',
      amount: expense.amount != null ? expense.amount.toString() : '0',
      currency: expense.currency || 'COP',
      category: expense.category || 'Alimentación',
      date: expense.date ? expense.date.split('T')[0] : new Date().toISOString().split('T')[0],
      isObligation: expense.isObligation || false,
      paymentPeriod: expense.paymentPeriod || '15'
    });
    setEditingId(expense.id);
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredExpenses = state.expenses.filter(exp => {
    const matchesSearch = exp.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          exp.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' ? true :
                        filterType === 'obligation' ? exp.isObligation : !exp.isObligation;
    const matchesFortnight = (() => {
      if (filterFortnight === 'all') return true;
      if (exp.isObligation) return exp.paymentPeriod === filterFortnight;
      if (!exp.date) return false;
      const day = new Date(exp.date).getDate();
      return filterFortnight === '15' ? day <= 15 : day > 15;
    })();
    return matchesSearch && matchesType && matchesFortnight;
  });

  // Calculations for the dynamic sidebar (respects quincena filter)
  const { totalCOP, totalVariables, totalObligations, categoryBreakdown } = useMemo(() => {
    let vars = 0;
    let obs = 0;
    const cats: Record<string, number> = {};

    state.expenses.forEach(e => {
      // Apply quincena filter to sidebar totals
      if (filterFortnight !== 'all') {
        if (e.isObligation && e.paymentPeriod !== filterFortnight) return;
        if (!e.isObligation) {
          if (!e.date) return;
          const day = new Date(e.date).getDate();
          if (filterFortnight === '15' && day > 15) return;
          if (filterFortnight === '30' && day <= 15) return;
        }
      }

      const amountCOP = convertToCOP(e.amount, e.currency, state.settings.trm);
      if (e.isObligation) obs += amountCOP;
      else vars += amountCOP;

      cats[e.category] = (cats[e.category] || 0) + amountCOP;
    });

    const total = vars + obs;

    const breakdown = Object.entries(cats)
      .map(([name, amount]) => ({
        name,
        amount,
        percentage: total > 0 ? (amount / total) * 100 : 0
      }))
      .sort((a, b) => b.amount - a.amount);

    return { totalCOP: total, totalVariables: vars, totalObligations: obs, categoryBreakdown: breakdown };
  }, [state.expenses, state.settings.trm, filterFortnight]);

  return (
    <div className="pb-24 md:pb-8">
      {antAlert && (
        <div className="mb-4 p-4 bg-amber-50 border border-amber-300 rounded-xl flex items-start gap-3 animate-pulse">
          <span className="text-2xl">🐜</span>
          <div className="flex-1">
            <p className="font-semibold text-amber-800 text-sm">Alerta de Gasto Hormiga</p>
            <p className="text-amber-700 text-sm mt-1">{antAlert.message}</p>
          </div>
          <button onClick={() => setAntAlert(null)} className="text-amber-400 hover:text-amber-600 shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0a2540]">Gastos y Obligaciones</h1>
          <p className="text-[#425466] mt-1 text-sm md:text-base">Administra tus salidas de dinero y analiza tus patrones de consumo.</p>
        </div>
        <button 
          onClick={() => {
            setIsAdding(true);
            setEditingId(null);
            setNewExpense({
              description: '',
              amount: '',
              currency: 'COP',
              category: 'Alimentación',
              date: new Date().toISOString().split('T')[0],
              isObligation: false,
              paymentPeriod: '15'
            });
          }}
          className="hidden md:flex bg-[#0a2540] hover:bg-[#635bff] text-white px-5 py-2.5 rounded-xl font-medium transition-all items-center gap-2 shadow-sm hover:shadow-md"
        >
          <Plus className="w-5 h-5" />
          Nuevo Registro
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
                <Wallet className="w-5 h-5" />
                <h2 className="font-medium text-sm uppercase tracking-wider">Total Mensual</h2>
              </div>
              <div className="text-4xl font-bold tracking-tight mb-6">
                {formatCurrency(totalCOP, 'COP')}
              </div>
              
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-indigo-100 flex items-center gap-1.5"><TrendingDown className="w-4 h-4"/> Variables</span>
                    <span className="font-semibold">{formatCurrency(totalVariables, 'COP')}</span>
                  </div>
                  <div className="h-2 w-full bg-black/20 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-emerald-400 rounded-full" 
                      style={{ width: `${totalCOP > 0 ? (totalVariables / totalCOP) * 100 : 0}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-indigo-100 flex items-center gap-1.5"><Calendar className="w-4 h-4"/> Fijos</span>
                    <span className="font-semibold">{formatCurrency(totalObligations, 'COP')}</span>
                  </div>
                  <div className="h-2 w-full bg-black/20 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-amber-400 rounded-full" 
                      style={{ width: `${totalCOP > 0 ? (totalObligations / totalCOP) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="bg-white rounded-3xl p-6 border border-[#e2e8f0] shadow-sm">
            <div className="flex items-center gap-2 mb-6">
              <PieChart className="w-5 h-5 text-[#635bff]" />
              <h3 className="font-bold text-[#0a2540]">Distribución por Categoría</h3>
            </div>
            
            {categoryBreakdown.length === 0 ? (
              <p className="text-sm text-[#8792a2] text-center py-4">No hay datos suficientes.</p>
            ) : (
              <div className="space-y-5">
                {categoryBreakdown.map((cat) => {
                  const Icon = getCategoryIcon(cat.name);
                  const styles = getCategoryStyles(cat.name);
                  
                  return (
                    <div key={cat.name}>
                      <div className="flex justify-between items-center mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className={`p-1.5 rounded-lg ${styles.bg} ${styles.text}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="text-sm font-semibold text-[#425466]">{cat.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-bold text-[#0a2540]">{formatCurrency(cat.amount, 'COP')}</span>
                          <span className="text-xs text-[#8792a2] ml-2">{cat.percentage.toFixed(1)}%</span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-[#f8fafc] rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${styles.fill}`} 
                          style={{ width: `${cat.percentage}%` }}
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
                {editingId ? 'Editar Registro' : 'Nuevo Gasto u Obligación'}
              </h2>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Descripción</label>
                    <input 
                      type="text" 
                      value={newExpense.description}
                      onChange={e => {
                        const val = e.target.value;
                        setNewExpense({...newExpense, description: val});
                        const catNames = allCategories.map(c => c.name);
                        requestSuggestion(val, catNames);
                      }}
                      className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                      placeholder="Ej. Mercado semanal, Netflix..."
                      required
                    />
                    {(suggestionLoading || suggestion) && (
                      <div className="flex items-center gap-2 mt-1.5">
                        {suggestionLoading ? (
                          <span className="flex items-center gap-1.5 text-xs text-[#8792a2]">
                            <Loader2 className="w-3 h-3 animate-spin" /> Analizando...
                          </span>
                        ) : suggestion && !suggestion.error && suggestion.score > 0.3 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setNewExpense({...newExpense, category: suggestion.category});
                              setSuggestion(null);
                            }}
                            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#635bff] bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors border border-indigo-200"
                          >
                            <Sparkles className="w-3 h-3" />
                            Sugerencia: <strong>{suggestion.category}</strong> ({(suggestion.score * 100).toFixed(0)}%)
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Monto</label>
                    <div className="relative flex">
                      <input 
                        type="number" 
                        value={newExpense.amount}
                        onChange={e => setNewExpense({...newExpense, amount: e.target.value})}
                        className="w-full pl-4 pr-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-l-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all border-r-0"
                        placeholder="0.00"
                        min="0"
                        step="0.01"
                        required
                      />
                      <select 
                        value={newExpense.currency}
                        onChange={e => setNewExpense({...newExpense, currency: e.target.value as Currency})}
                        className="px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-r-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all text-[#0a2540] font-semibold"
                      >
                        <option value="COP">COP</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-semibold text-[#425466]">Categoría</label>
                    <button 
                      type="button"
                      onClick={() => setIsManagingCategories(true)}
                      className="text-xs font-semibold text-[#635bff] hover:text-[#0a2540] flex items-center gap-1"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Gestionar Categorías
                    </button>
                  </div>
                  <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                    {allCategories.map(cat => {
                      const Icon = getCategoryIcon(cat.name);
                      const isSelected = newExpense.category === cat.name;
                      const styles = getCategoryStyles(cat.name);
                      
                      return (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => setNewExpense({...newExpense, category: cat.name})}
                          className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${
                            isSelected 
                              ? `border-[#635bff] ${styles.bg} ${styles.text} shadow-sm` 
                              : 'border-transparent bg-[#f8fafc] text-[#8792a2] hover:bg-[#e2e8f0]'
                          }`}
                        >
                          <Icon className="w-6 h-6 mb-1.5" />
                          <span className="text-xs font-semibold text-center truncate w-full">{cat.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Fecha</label>
                    <input 
                      type="date" 
                      value={newExpense.date}
                      onChange={e => setNewExpense({...newExpense, date: e.target.value})}
                      className="w-full px-4 py-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent transition-all"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#425466]">Tipo de Gasto</label>
                    <div className="flex flex-col gap-3 p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <div className={`w-11 h-6 rounded-full transition-colors relative ${newExpense.isObligation ? 'bg-[#635bff]' : 'bg-[#cbd5e1]'}`}>
                          <input 
                            type="checkbox" 
                            checked={newExpense.isObligation}
                            onChange={e => setNewExpense({...newExpense, isObligation: e.target.checked})}
                            className="sr-only"
                          />
                          <div className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform ${newExpense.isObligation ? 'transform translate-x-5' : ''}`} />
                        </div>
                        <span className="text-sm font-semibold text-[#0a2540]">Es una obligación fija</span>
                      </label>

                      {newExpense.isObligation && (
                        <div className="flex items-center gap-2 pt-2 border-t border-[#e2e8f0]">
                          <span className="text-xs font-medium text-[#8792a2]">Quincena:</span>
                          <div className="flex bg-white rounded-lg border border-[#e2e8f0] p-1 w-full">
                            <button
                              type="button"
                              onClick={() => setNewExpense({...newExpense, paymentPeriod: '15'})}
                              className={`flex-1 py-1 text-xs font-semibold rounded-md transition-colors ${newExpense.paymentPeriod === '15' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#425466] hover:bg-[#f8fafc]'}`}
                            >
                              Día 15
                            </button>
                            <button
                              type="button"
                              onClick={() => setNewExpense({...newExpense, paymentPeriod: '30'})}
                              className={`flex-1 py-1 text-xs font-semibold rounded-md transition-colors ${newExpense.paymentPeriod === '30' ? 'bg-[#635bff] text-white shadow-sm' : 'text-[#425466] hover:bg-[#f8fafc]'}`}
                            >
                              Día 30
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button 
                    type="submit"
                    className="w-full bg-[#0a2540] hover:bg-[#635bff] text-white px-8 py-3.5 rounded-xl font-bold transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                  >
                    {editingId ? 'Guardar Cambios' : 'Añadir Registro'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Category Management Modal */}
          {isManagingCategories && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                <div className="p-6 border-b border-[#e2e8f0] flex justify-between items-center">
                  <h2 className="text-xl font-bold text-[#0a2540]">Gestionar Categorías</h2>
                  <button onClick={() => setIsManagingCategories(false)} className="text-[#8792a2] hover:text-[#0a2540]">
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <div className="p-6 space-y-6">
                  {/* Add New Category Form */}
                  <form onSubmit={handleAddCategory} className="space-y-4 bg-[#f8fafc] p-4 rounded-2xl border border-[#e2e8f0]">
                    <h3 className="text-sm font-bold text-[#425466]">Añadir Nueva Categoría</h3>
                    
                    <div>
                      <label className="block text-xs font-semibold text-[#8792a2] mb-1.5">Nombre</label>
                      <input 
                        type="text" 
                        value={newCategory.name}
                        onChange={e => setNewCategory({...newCategory, name: e.target.value})}
                        className="w-full px-3 py-2 bg-white border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff]"
                        placeholder="Ej. Mascotas, Educación..."
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#8792a2] mb-1.5">Ícono</label>
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {Object.keys(AVAILABLE_ICONS).map(iconKey => {
                          const Icon = AVAILABLE_ICONS[iconKey];
                          return (
                            <button
                              key={iconKey}
                              type="button"
                              onClick={() => setNewCategory({...newCategory, iconName: iconKey})}
                              className={`p-2 rounded-lg border transition-all shrink-0 ${
                                newCategory.iconName === iconKey 
                                  ? 'border-[#635bff] bg-indigo-50 text-[#635bff]' 
                                  : 'border-[#e2e8f0] bg-white text-[#8792a2] hover:bg-[#f8fafc]'
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#8792a2] mb-1.5">Color</label>
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {Object.keys(COLOR_MAP).map(colorKey => {
                          const colorObj = COLOR_MAP[colorKey];
                          return (
                            <button
                              key={colorKey}
                              type="button"
                              onClick={() => setNewCategory({...newCategory, color: colorKey})}
                              className={`w-8 h-8 rounded-full border-2 transition-all shrink-0 ${colorObj.fill} ${
                                newCategory.color === colorKey 
                                  ? 'border-[#0a2540] scale-110' 
                                  : 'border-transparent opacity-70 hover:opacity-100'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <button 
                      type="submit"
                      className="w-full bg-[#635bff] hover:bg-[#0a2540] text-white px-4 py-2 rounded-lg font-semibold transition-colors text-sm"
                    >
                      Crear Categoría
                    </button>
                  </form>

                  {/* Existing Custom Categories */}
                  <div>
                    <h3 className="text-sm font-bold text-[#425466] mb-3">Tus Categorías Personalizadas</h3>
                    {(!state.customCategories || state.customCategories.length === 0) ? (
                      <p className="text-sm text-[#8792a2] text-center py-4 bg-[#f8fafc] rounded-xl border border-[#e2e8f0] border-dashed">
                        Aún no has creado categorías personalizadas.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                        {state.customCategories.map(cat => {
                          const Icon = AVAILABLE_ICONS[cat.iconName] || MoreHorizontal;
                          const styles = COLOR_MAP[cat.color] || COLOR_MAP['blue'];
                          return (
                            <div key={cat.id} className="flex items-center justify-between p-3 bg-white border border-[#e2e8f0] rounded-xl">
                              <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg ${styles.bg} ${styles.text}`}>
                                  <Icon className="w-4 h-4" />
                                </div>
                                <span className="font-semibold text-[#0a2540]">{cat.name}</span>
                              </div>
                              <button 
                                onClick={() => deleteCustomCategory(cat.id)}
                                className="p-1.5 text-[#8792a2] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Filters and Search Bar */}
          <div className="flex flex-col gap-2 bg-white p-2 rounded-2xl border border-[#e2e8f0] shadow-sm">
            <div className="flex flex-col sm:flex-row gap-2 items-center justify-between">
              {/* Type filter */}
              <div className="flex w-full sm:w-auto bg-[#f8fafc] p-1 rounded-xl">
                <button 
                  onClick={() => setFilterType('all')}
                  className={`flex-1 sm:flex-none px-4 py-2 text-sm font-semibold rounded-lg transition-all ${filterType === 'all' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
                >
                  Todos
                </button>
                <button 
                  onClick={() => setFilterType('variable')}
                  className={`flex-1 sm:flex-none px-4 py-2 text-sm font-semibold rounded-lg transition-all ${filterType === 'variable' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
                >
                  Variables
                </button>
                <button 
                  onClick={() => setFilterType('obligation')}
                  className={`flex-1 sm:flex-none px-4 py-2 text-sm font-semibold rounded-lg transition-all ${filterType === 'obligation' ? 'bg-white text-[#0a2540] shadow-sm' : 'text-[#8792a2] hover:text-[#425466]'}`}
                >
                  Fijos
                </button>
              </div>

              {/* Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-[#8792a2]" />
                <input 
                  type="text" 
                  placeholder="Buscar gastos..." 
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-transparent border-none focus:ring-0 text-sm font-medium text-[#0a2540] placeholder-[#8792a2]"
                />
              </div>
            </div>

            {/* Fortnight filter */}
            <div className="flex w-full bg-[#f8fafc] p-1 rounded-xl border-t border-[#e2e8f0]">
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

          {/* Expense List */}
          <div className="space-y-3">
            {filteredExpenses.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#e2e8f0] p-12 text-center shadow-sm">
                <div className="w-20 h-20 bg-[#f8fafc] rounded-full flex items-center justify-center mx-auto mb-5">
                  <Receipt className="w-10 h-10 text-[#cbd5e1]" />
                </div>
                <h3 className="text-xl font-bold text-[#0a2540] mb-2">Todo en orden</h3>
                <p className="text-[#8792a2]">No se encontraron registros que coincidan con tu búsqueda.</p>
              </div>
            ) : (
              filteredExpenses.map((expense) => {
                const Icon = getCategoryIcon(expense.category);
                const styles = getCategoryStyles(expense.category);
                
                return (
                  <div 
                    key={expense.id} 
                    className="group bg-white p-4 md:p-5 rounded-2xl border border-[#e2e8f0] shadow-sm hover:shadow-md hover:border-[#635bff]/30 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden"
                  >
                    {/* Left side indicator for obligations */}
                    {expense.isObligation && (
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400"></div>
                    )}

                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${styles.bg} ${styles.text}`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-bold text-[#0a2540] text-base leading-tight mb-1">{expense.description}</h3>
                        <div className="flex items-center gap-2 text-xs font-medium text-[#8792a2]">
                          <span>{format(new Date(expense.date), 'd MMM yyyy', { locale: es })}</span>
                          <span>•</span>
                          <span>{expense.category}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6 sm:w-auto w-full border-t sm:border-t-0 border-[#e2e8f0] pt-3 sm:pt-0">
                      <div className="flex flex-col items-start sm:items-end">
                        <span className="font-bold text-lg text-[#0a2540]">
                          {formatCurrency(expense.amount, expense.currency)}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          {expense.currency === 'USD' && (
                            <span className="text-xs font-medium text-[#8792a2]">
                              ~ {formatCurrency(convertToCOP(expense.amount, expense.currency, state.settings.trm), 'COP')}
                            </span>
                          )}
                          {expense.isObligation ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                              Fijo Q{expense.paymentPeriod === '15' ? '1' : '2'}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              Variable
                            </span>
                          )}
                        </div>
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => handleEdit(expense)}
                          className="p-2.5 text-[#8792a2] hover:text-[#635bff] hover:bg-indigo-50 rounded-xl transition-colors"
                          title="Editar"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => deleteExpense(expense.id)}
                          className="p-2.5 text-[#8792a2] hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
