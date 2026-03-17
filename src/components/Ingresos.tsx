import React, { useState, useMemo } from 'react';
import { useStore } from '../store';
import { ExtraIncome, Currency } from '../types';
import { formatCurrency } from '../utils';
import {
  Wallet, Edit2, Save, X, Plus, Trash2, ChevronDown, ChevronUp,
  TrendingUp, Gift, Briefcase, Info,
} from 'lucide-react';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const RECURRENCE_LABELS: Record<string, string> = {
  once: 'Una vez',
  monthly: 'Mensual',
  semiannual: 'Semestral',
  annual: 'Anual',
};

const PRESTACIONAL_PRESETS = [
  {
    name: 'Prima de Servicios',
    recurrence: 'semiannual' as const,
    months: [5, 11],
    paymentPeriod: '30' as const,
    description: 'Prima semestral (Jun y Dic) – 15 días de salario por semestre',
  },
  {
    name: 'Cesantías',
    recurrence: 'annual' as const,
    months: [1],
    paymentPeriod: '15' as const,
    description: 'Cesantías anuales (Feb) – 30 días de salario por año',
  },
  {
    name: 'Intereses de Cesantías',
    recurrence: 'annual' as const,
    months: [0],
    paymentPeriod: '15' as const,
    description: 'Intereses cesantías (Ene) – 12% anual sobre cesantías',
  },
  {
    name: 'Vacaciones',
    recurrence: 'annual' as const,
    months: [6],
    paymentPeriod: '15' as const,
    description: 'Vacaciones (15 días hábiles por año)',
  },
];

interface ExtraForm {
  name: string;
  amount: string;
  currency: Currency;
  recurrence: ExtraIncome['recurrence'];
  months: number[];
  paymentPeriod: '15' | '30' | '';
  date: string;
  description: string;
}

const emptyForm = (): ExtraForm => ({
  name: '', amount: '', currency: 'COP',
  recurrence: 'once', months: [], paymentPeriod: '', date: '', description: '',
});

function computeNet(gross: number, saludPct: number, pensionPct: number, retencionPct: number) {
  return gross * (1 - (saludPct + pensionPct + retencionPct) / 100);
}

export function Ingresos() {
  const { state, updateIncome, addExtraIncome, updateExtraIncome, deleteExtraIncome } = useStore();
  const trm = state.settings.trm;

  // ─── Salary Base panel ───────────────────────────────────────────────
  const [isEditingSalary, setIsEditingSalary] = useState(false);
  const [salaryForm, setSalaryForm] = useState({
    useGross: state.income.useGross ?? false,
    grossFirstHalfCOP: (state.income.grossFirstHalfCOP ?? state.income.firstHalfCOP).toString(),
    grossSecondHalfCOP: (state.income.grossSecondHalfCOP ?? state.income.secondHalfCOP).toString(),
    firstHalfUSD: state.income.firstHalfUSD.toString(),
    secondHalfUSD: state.income.secondHalfUSD.toString(),
    saludPct: (state.income.saludPct ?? 4).toString(),
    pensionPct: (state.income.pensionPct ?? 4).toString(),
    retencionPct: (state.income.retencionPct ?? 0).toString(),
  });

  const previewNet1 = useMemo(() => {
    const gross = Number(salaryForm.grossFirstHalfCOP) || 0;
    const s = Number(salaryForm.saludPct) || 0;
    const p = Number(salaryForm.pensionPct) || 0;
    const r = Number(salaryForm.retencionPct) || 0;
    return salaryForm.useGross ? computeNet(gross, s, p, r) : gross;
  }, [salaryForm]);

  const previewNet2 = useMemo(() => {
    const gross = Number(salaryForm.grossSecondHalfCOP) || 0;
    const s = Number(salaryForm.saludPct) || 0;
    const p = Number(salaryForm.pensionPct) || 0;
    const r = Number(salaryForm.retencionPct) || 0;
    return salaryForm.useGross ? computeNet(gross, s, p, r) : gross;
  }, [salaryForm]);

  const totalDeductions1 = useMemo(() => {
    const gross = Number(salaryForm.grossFirstHalfCOP) || 0;
    return gross - previewNet1;
  }, [salaryForm, previewNet1]);

  const totalDeductions2 = useMemo(() => {
    const gross = Number(salaryForm.grossSecondHalfCOP) || 0;
    return gross - previewNet2;
  }, [salaryForm, previewNet2]);

  const handleSaveSalary = async () => {
    const s = Number(salaryForm.saludPct) || 0;
    const p = Number(salaryForm.pensionPct) || 0;
    const r = Number(salaryForm.retencionPct) || 0;
    const gross1 = Number(salaryForm.grossFirstHalfCOP) || 0;
    const gross2 = Number(salaryForm.grossSecondHalfCOP) || 0;
    const net1 = salaryForm.useGross ? computeNet(gross1, s, p, r) : gross1;
    const net2 = salaryForm.useGross ? computeNet(gross2, s, p, r) : gross2;
    await updateIncome({
      ...state.income,
      firstHalfCOP: net1,
      secondHalfCOP: net2,
      firstHalfUSD: Number(salaryForm.firstHalfUSD) || 0,
      secondHalfUSD: Number(salaryForm.secondHalfUSD) || 0,
      grossFirstHalfCOP: salaryForm.useGross ? gross1 : undefined,
      grossSecondHalfCOP: salaryForm.useGross ? gross2 : undefined,
      saludPct: s,
      pensionPct: p,
      retencionPct: r,
      useGross: salaryForm.useGross,
    });
    setIsEditingSalary(false);
  };

  // ─── Extra Income panels ─────────────────────────────────────────────
  const [showPrestForm, setShowPrestForm] = useState(false);
  const [showNoPrestForm, setShowNoPrestForm] = useState(false);
  const [prestForm, setPrestForm] = useState<ExtraForm>(emptyForm());
  const [noPrestForm, setNoPrestForm] = useState<ExtraForm>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);

  const prestacionales = (state.extraIncomes || []).filter(e => e.type === 'prestacional');
  const noPrestacionales = (state.extraIncomes || []).filter(e => e.type === 'no_prestacional');

  const toggleMonth = (form: ExtraForm, setForm: React.Dispatch<React.SetStateAction<ExtraForm>>, m: number) => {
    setForm(f => ({
      ...f,
      months: f.months.includes(m) ? f.months.filter(x => x !== m) : [...f.months, m].sort((a, b) => a - b),
    }));
  };

  const handleApplyPreset = (preset: typeof PRESTACIONAL_PRESETS[0]) => {
    setPrestForm({
      ...emptyForm(),
      name: preset.name,
      recurrence: preset.recurrence,
      months: preset.months,
      paymentPeriod: preset.paymentPeriod,
      description: preset.description,
    });
    setShowPrestForm(true);
  };

  const submitExtra = async (form: ExtraForm, type: ExtraIncome['type'], resetForm: () => void) => {
    if (!form.name || !form.amount) return;
    const payload: Omit<ExtraIncome, 'id'> = {
      name: form.name,
      amount: Number(form.amount),
      currency: form.currency,
      type,
      recurrence: form.recurrence,
      months: (form.recurrence === 'semiannual' || form.recurrence === 'annual') ? form.months : undefined,
      paymentPeriod: form.paymentPeriod || undefined,
      date: form.recurrence === 'once' ? form.date : undefined,
      description: form.description || undefined,
    };
    if (editingId) {
      await updateExtraIncome(editingId, payload);
      setEditingId(null);
    } else {
      await addExtraIncome(payload);
    }
    resetForm();
  };

  const startEdit = (extra: ExtraIncome, setForm: React.Dispatch<React.SetStateAction<ExtraForm>>, setShow: React.Dispatch<React.SetStateAction<boolean>>) => {
    setForm({
      name: extra.name,
      amount: extra.amount.toString(),
      currency: extra.currency,
      recurrence: extra.recurrence,
      months: extra.months || [],
      paymentPeriod: extra.paymentPeriod || '',
      date: extra.date || '',
      description: extra.description || '',
    });
    setEditingId(extra.id);
    setShow(true);
  };

  const monthlyNetIncome = state.income.firstHalfCOP + state.income.secondHalfCOP + (state.income.firstHalfUSD + state.income.secondHalfUSD) * trm;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#0a2540]">Ingresos</h1>
        <p className="text-[#425466] mt-1">Gestiona tu salario, deducciones y extras.</p>
      </div>

      {/* ── Panel 1: Salario Base ── */}
      <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-[#635bff]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0a2540]">Salario Base</h2>
              <p className="text-xs text-[#8792a2]">
                Ingreso neto mensual: <span className="font-semibold text-[#0a2540]">{formatCurrency(monthlyNetIncome, 'COP')}</span>
              </p>
            </div>
          </div>
          {!isEditingSalary ? (
            <button
              onClick={() => {
                setSalaryForm({
                  useGross: state.income.useGross ?? false,
                  grossFirstHalfCOP: (state.income.grossFirstHalfCOP ?? state.income.firstHalfCOP).toString(),
                  grossSecondHalfCOP: (state.income.grossSecondHalfCOP ?? state.income.secondHalfCOP).toString(),
                  firstHalfUSD: state.income.firstHalfUSD.toString(),
                  secondHalfUSD: state.income.secondHalfUSD.toString(),
                  saludPct: (state.income.saludPct ?? 4).toString(),
                  pensionPct: (state.income.pensionPct ?? 4).toString(),
                  retencionPct: (state.income.retencionPct ?? 0).toString(),
                });
                setIsEditingSalary(true);
              }}
              className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-[#635bff] hover:bg-indigo-50 rounded-lg transition-colors"
            >
              <Edit2 className="w-4 h-4" />
              Editar
            </button>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => setIsEditingSalary(false)} className="px-3 py-1.5 text-sm font-medium text-[#8792a2] hover:bg-gray-100 rounded-lg">
                Cancelar
              </button>
              <button onClick={handleSaveSalary} className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-[#635bff] hover:bg-[#4f46e5] rounded-lg transition-colors">
                <Save className="w-4 h-4" />
                Guardar
              </button>
            </div>
          )}
        </div>

        <div className="p-5">
          {isEditingSalary ? (
            <div className="space-y-5">
              {/* Toggle gross */}
              <label className="flex items-center gap-3 cursor-pointer">
                <div
                  onClick={() => setSalaryForm(f => ({ ...f, useGross: !f.useGross }))}
                  className={`relative w-10 h-6 rounded-full transition-colors ${salaryForm.useGross ? 'bg-[#635bff]' : 'bg-[#e2e8f0]'}`}
                >
                  <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${salaryForm.useGross ? 'translate-x-4' : ''}`} />
                </div>
                <span className="text-sm font-medium text-[#0a2540]">Ingresar valor bruto y calcular deducciones automáticamente</span>
              </label>

              {salaryForm.useGross && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex gap-2">
                  <Info className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-700">El sistema calculará el neto restando salud, pensión y retención. Los valores netos se usan en todos los cálculos del dashboard.</p>
                </div>
              )}

              {/* COP inputs */}
              <div>
                <p className="text-sm font-semibold text-[#0a2540] mb-3">Salario COP</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-[#425466]">{salaryForm.useGross ? 'Bruto' : 'Neto'} 1ra Quincena (Día 15)</label>
                    <input
                      type="number"
                      value={salaryForm.grossFirstHalfCOP}
                      onChange={e => setSalaryForm(f => ({ ...f, grossFirstHalfCOP: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]"
                      placeholder="0"
                    />
                    {salaryForm.useGross && (
                      <p className="text-xs text-emerald-600">Neto estimado: <span className="font-semibold">{formatCurrency(previewNet1, 'COP')}</span></p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#425466]">{salaryForm.useGross ? 'Bruto' : 'Neto'} 2da Quincena (Día 30)</label>
                    <input
                      type="number"
                      value={salaryForm.grossSecondHalfCOP}
                      onChange={e => setSalaryForm(f => ({ ...f, grossSecondHalfCOP: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]"
                      placeholder="0"
                    />
                    {salaryForm.useGross && (
                      <p className="text-xs text-emerald-600">Neto estimado: <span className="font-semibold">{formatCurrency(previewNet2, 'COP')}</span></p>
                    )}
                  </div>
                </div>
              </div>

              {/* USD inputs */}
              <div>
                <p className="text-sm font-semibold text-[#0a2540] mb-3">Salario USD (TRM: {formatCurrency(trm, 'COP')})</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-[#425466]">1ra Quincena USD</label>
                    <input type="number" value={salaryForm.firstHalfUSD} onChange={e => setSalaryForm(f => ({ ...f, firstHalfUSD: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" placeholder="0" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#425466]">2da Quincena USD</label>
                    <input type="number" value={salaryForm.secondHalfUSD} onChange={e => setSalaryForm(f => ({ ...f, secondHalfUSD: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" placeholder="0" />
                  </div>
                </div>
              </div>

              {/* Deductions */}
              {salaryForm.useGross && (
                <div className="p-4 bg-[#f8fafc] rounded-lg border border-[#e2e8f0]">
                  <p className="text-sm font-semibold text-[#0a2540] mb-3">Porcentajes de Deducción (empleado)</p>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs text-[#425466]">Salud (%)</label>
                      <input type="number" step="0.1" value={salaryForm.saludPct} onChange={e => setSalaryForm(f => ({ ...f, saludPct: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-[#425466]">Pensión (%)</label>
                      <input type="number" step="0.1" value={salaryForm.pensionPct} onChange={e => setSalaryForm(f => ({ ...f, pensionPct: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-[#425466]">Retención (%)</label>
                      <input type="number" step="0.1" value={salaryForm.retencionPct} onChange={e => setSalaryForm(f => ({ ...f, retencionPct: e.target.value }))} className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#635bff]" />
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#e2e8f0] grid grid-cols-2 gap-2 text-xs">
                    <span className="text-[#425466]">Total deducciones 1ra quincena:</span>
                    <span className="font-semibold text-red-500 text-right">-{formatCurrency(totalDeductions1, 'COP')}</span>
                    <span className="text-[#425466]">Total deducciones 2da quincena:</span>
                    <span className="font-semibold text-red-500 text-right">-{formatCurrency(totalDeductions2, 'COP')}</span>
                    <span className="text-[#425466] font-medium">Deducciones mensuales totales:</span>
                    <span className="font-bold text-red-600 text-right">-{formatCurrency(totalDeductions1 + totalDeductions2, 'COP')}</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Read-only view */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: '1ra Quincena COP', value: state.income.firstHalfCOP, gross: state.income.grossFirstHalfCOP },
                { label: '2da Quincena COP', value: state.income.secondHalfCOP, gross: state.income.grossSecondHalfCOP },
                { label: '1ra Quincena USD', value: state.income.firstHalfUSD, usd: true },
                { label: '2da Quincena USD', value: state.income.secondHalfUSD, usd: true },
              ].map(item => (
                <div key={item.label} className="p-3 bg-[#f8fafc] rounded-lg border border-[#e2e8f0]">
                  <p className="text-xs text-[#8792a2] mb-1">{item.label}</p>
                  <p className="text-base font-bold text-[#0a2540]">
                    {item.usd ? `$${item.value.toLocaleString('es-CO')} USD` : formatCurrency(item.value, 'COP')}
                  </p>
                  {!item.usd && item.gross && state.income.useGross && (
                    <p className="text-xs text-[#8792a2] mt-0.5">Bruto: {formatCurrency(item.gross, 'COP')}</p>
                  )}
                </div>
              ))}
              {state.income.useGross && (
                <div className="sm:col-span-2 lg:col-span-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-xs font-medium text-amber-700">
                    Deducciones aplicadas — Salud: {state.income.saludPct ?? 4}% · Pensión: {state.income.pensionPct ?? 4}% · Retención: {state.income.retencionPct ?? 0}%
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Panel 2: Extras Prestacionales ── */}
      <ExtraPanel
        title="Extras Prestacionales"
        subtitle="Prima, cesantías, intereses, vacaciones y otros beneficios de ley"
        icon={<Gift className="w-5 h-5 text-emerald-600" />}
        iconBg="bg-emerald-50"
        accentColor="emerald"
        items={prestacionales}
        showForm={showPrestForm}
        form={prestForm}
        setForm={setPrestForm}
        editingId={editingId}
        onToggleForm={() => {
          if (showPrestForm) { setShowPrestForm(false); setEditingId(null); setPrestForm(emptyForm()); }
          else setShowPrestForm(true);
        }}
        onSubmit={() => submitExtra(prestForm, 'prestacional', () => { setPrestForm(emptyForm()); setShowPrestForm(false); setEditingId(null); })}
        onEdit={(e) => startEdit(e, setPrestForm, setShowPrestForm)}
        onDelete={deleteExtraIncome}
        onToggleMonth={(m) => toggleMonth(prestForm, setPrestForm, m)}
        presets={PRESTACIONAL_PRESETS}
        onApplyPreset={handleApplyPreset}
        trm={trm}
      />

      {/* ── Panel 3: Extras No Prestacionales ── */}
      <ExtraPanel
        title="Extras No Prestacionales"
        subtitle="Bonificaciones, horas extra, comisiones y otros ingresos adicionales"
        icon={<Briefcase className="w-5 h-5 text-[#635bff]" />}
        iconBg="bg-indigo-50"
        accentColor="indigo"
        items={noPrestacionales}
        showForm={showNoPrestForm}
        form={noPrestForm}
        setForm={setNoPrestForm}
        editingId={editingId}
        onToggleForm={() => {
          if (showNoPrestForm) { setShowNoPrestForm(false); setEditingId(null); setNoPrestForm(emptyForm()); }
          else setShowNoPrestForm(true);
        }}
        onSubmit={() => submitExtra(noPrestForm, 'no_prestacional', () => { setNoPrestForm(emptyForm()); setShowNoPrestForm(false); setEditingId(null); })}
        onEdit={(e) => startEdit(e, setNoPrestForm, setShowNoPrestForm)}
        onDelete={deleteExtraIncome}
        onToggleMonth={(m) => toggleMonth(noPrestForm, setNoPrestForm, m)}
        trm={trm}
      />
    </div>
  );
}

// ─── Shared ExtraPanel component ─────────────────────────────────────────────

interface ExtraPanelProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  accentColor: 'emerald' | 'indigo';
  items: ExtraIncome[];
  showForm: boolean;
  form: ExtraForm;
  setForm: React.Dispatch<React.SetStateAction<ExtraForm>>;
  editingId: string | null;
  onToggleForm: () => void;
  onSubmit: () => void;
  onEdit: (e: ExtraIncome) => void;
  onDelete: (id: string) => void;
  onToggleMonth: (m: number) => void;
  presets?: typeof PRESTACIONAL_PRESETS;
  onApplyPreset?: (preset: typeof PRESTACIONAL_PRESETS[0]) => void;
  trm: number;
}

function ExtraPanel({
  title, subtitle, icon, iconBg, accentColor, items, showForm, form, setForm,
  editingId, onToggleForm, onSubmit, onEdit, onDelete, onToggleMonth,
  presets, onApplyPreset, trm,
}: ExtraPanelProps) {
  const accent = accentColor === 'emerald'
    ? { btn: 'bg-emerald-600 hover:bg-emerald-700', ring: 'focus:border-emerald-500', badge: 'bg-emerald-100 text-emerald-700' }
    : { btn: 'bg-[#635bff] hover:bg-[#4f46e5]', ring: 'focus:border-[#635bff]', badge: 'bg-indigo-100 text-indigo-700' };

  const monthlyTotal = items.reduce((acc, e) => {
    const monthly = e.recurrence === 'monthly' ? e.amount
      : e.recurrence === 'semiannual' ? e.amount / 6
      : e.recurrence === 'annual' ? e.amount / 12
      : 0;
    const inCOP = e.currency === 'USD' ? monthly * trm : monthly;
    return acc + inCOP;
  }, 0);

  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm overflow-hidden">
      <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0]">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center`}>
            {icon}
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#0a2540]">{title}</h2>
            <p className="text-xs text-[#8792a2]">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {monthlyTotal > 0 && (
            <span className="text-xs text-[#425466]">≈ <span className="font-semibold text-[#0a2540]">{formatCurrency(monthlyTotal, 'COP')}</span>/mes</span>
          )}
          <button
            onClick={onToggleForm}
            className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white ${accent.btn} rounded-lg transition-colors`}
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Cancelar' : 'Agregar'}
          </button>
        </div>
      </div>

      {/* Presets */}
      {presets && !showForm && (
        <div className="px-5 pt-4 pb-2">
          <p className="text-xs font-medium text-[#8792a2] mb-2">Agregar rápido:</p>
          <div className="flex flex-wrap gap-2">
            {presets.map(p => (
              <button
                key={p.name}
                onClick={() => onApplyPreset?.(p)}
                className="px-3 py-1.5 text-xs font-medium bg-[#f8fafc] border border-[#e2e8f0] rounded-lg hover:border-emerald-400 hover:bg-emerald-50 transition-colors text-[#425466]"
              >
                + {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div className="p-5 border-b border-[#e2e8f0] bg-[#f8fafc]">
          <h3 className="text-sm font-semibold text-[#0a2540] mb-4">{editingId ? 'Editar extra' : 'Nuevo extra'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-[#425466]">Nombre *</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                className={`w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none ${accent.ring}`}
                placeholder="Ej: Prima de servicios"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#425466]">Descripción</label>
              <input
                type="text"
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                className={`w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none ${accent.ring}`}
                placeholder="Opcional"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#425466]">Monto *</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={form.amount}
                  onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  className={`flex-1 px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none ${accent.ring}`}
                  placeholder="0"
                />
                <select
                  value={form.currency}
                  onChange={e => setForm(f => ({ ...f, currency: e.target.value as Currency }))}
                  className="px-2 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none"
                >
                  <option value="COP">COP</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#425466]">Frecuencia</label>
              <select
                value={form.recurrence}
                onChange={e => setForm(f => ({ ...f, recurrence: e.target.value as ExtraIncome['recurrence'], months: [], date: '' }))}
                className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none"
              >
                <option value="once">Una vez (fecha específica)</option>
                <option value="monthly">Mensual</option>
                <option value="semiannual">Semestral</option>
                <option value="annual">Anual</option>
              </select>
            </div>

            {form.recurrence === 'once' && (
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-[#425466]">Fecha de pago</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                  className={`w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none ${accent.ring}`}
                />
              </div>
            )}

            {(form.recurrence === 'semiannual' || form.recurrence === 'annual') && (
              <div className="space-y-2 sm:col-span-2">
                <label className="text-xs text-[#425466]">Meses en que aplica</label>
                <div className="flex flex-wrap gap-2">
                  {MONTH_NAMES.map((mn, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onToggleMonth(i)}
                      className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
                        form.months.includes(i)
                          ? `${accent.badge} border-transparent font-semibold`
                          : 'bg-white border-[#e2e8f0] text-[#425466]'
                      }`}
                    >
                      {mn.substring(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {form.recurrence !== 'once' && (
              <div className="space-y-1">
                <label className="text-xs text-[#425466]">Quincena de pago</label>
                <select
                  value={form.paymentPeriod}
                  onChange={e => setForm(f => ({ ...f, paymentPeriod: e.target.value as '15' | '30' | '' }))}
                  className="w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg focus:outline-none"
                >
                  <option value="">Sin especificar</option>
                  <option value="15">1ra Quincena (Día 15)</option>
                  <option value="30">2da Quincena (Día 30)</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex justify-end mt-4">
            <button
              onClick={onSubmit}
              disabled={!form.name || !form.amount}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium text-white ${accent.btn} rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <Save className="w-4 h-4" />
              {editingId ? 'Actualizar' : 'Guardar'}
            </button>
          </div>
        </div>
      )}

      {/* Items list */}
      <div className="divide-y divide-[#f1f5f9]">
        {items.length === 0 && !showForm && (
          <div className="p-8 text-center">
            <TrendingUp className="w-8 h-8 text-[#e2e8f0] mx-auto mb-2" />
            <p className="text-sm text-[#8792a2]">No hay extras configurados</p>
          </div>
        )}
        {items.map(item => {
          const monthlyEquiv = item.recurrence === 'monthly' ? item.amount
            : item.recurrence === 'semiannual' ? item.amount / 6
            : item.recurrence === 'annual' ? item.amount / 12
            : null;

          return (
            <div key={item.id} className="flex items-start justify-between p-4 hover:bg-[#f8fafc] transition-colors">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[#0a2540]">{item.name}</span>
                  <span className={`px-2 py-0.5 text-xs rounded-full ${accent.badge}`}>{RECURRENCE_LABELS[item.recurrence]}</span>
                  {item.paymentPeriod && (
                    <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-[#425466]">Día {item.paymentPeriod}</span>
                  )}
                </div>
                {item.description && <p className="text-xs text-[#8792a2] mt-0.5">{item.description}</p>}
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  <span className="text-sm font-bold text-emerald-600">
                    +{item.currency === 'USD' ? `$${item.amount.toLocaleString('es-CO')} USD` : formatCurrency(item.amount, 'COP')}
                  </span>
                  {monthlyEquiv !== null && (
                    <span className="text-xs text-[#8792a2]">≈ {formatCurrency(item.currency === 'USD' ? monthlyEquiv * trm : monthlyEquiv, 'COP')}/mes</span>
                  )}
                  {item.months && item.months.length > 0 && (
                    <span className="text-xs text-[#8792a2]">
                      Meses: {item.months.map(m => MONTH_NAMES[m].substring(0, 3)).join(', ')}
                    </span>
                  )}
                  {item.recurrence === 'once' && item.date && (
                    <span className="text-xs text-[#8792a2]">{item.date}</span>
                  )}
                </div>
              </div>
              <div className="flex gap-1 ml-3 shrink-0">
                <button
                  onClick={() => onEdit(item)}
                  className="p-1.5 text-[#8792a2] hover:text-[#635bff] hover:bg-indigo-50 rounded-lg transition-colors"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDelete(item.id)}
                  className="p-1.5 text-[#8792a2] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
