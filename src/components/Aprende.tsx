import React, { useState, useEffect } from 'react';
import {
  Lightbulb, BookOpen, PiggyBank, CreditCard, Landmark, TrendingUp,
  BarChart3, Loader2, Search, GraduationCap, Star, ChevronDown, ChevronUp,
  Sparkles
} from 'lucide-react';
import { tipsApi, FinancialTip } from '../api';

const CATEGORIES = [
  { key: 'all',         label: 'Todos',        icon: BookOpen,    color: 'text-[#635bff] bg-indigo-50' },
  { key: 'ahorro',      label: 'Ahorro',       icon: PiggyBank,   color: 'text-emerald-600 bg-emerald-50' },
  { key: 'deudas',      label: 'Deudas',       icon: CreditCard,  color: 'text-red-600 bg-red-50' },
  { key: 'impuestos',   label: 'Impuestos',    icon: Landmark,    color: 'text-amber-600 bg-amber-50' },
  { key: 'inversion',   label: 'Inversión',    icon: TrendingUp,  color: 'text-blue-600 bg-blue-50' },
  { key: 'presupuesto', label: 'Presupuesto',  icon: BarChart3,   color: 'text-purple-600 bg-purple-50' },
  { key: 'datos',       label: 'Datos Colombia', icon: Star,      color: 'text-orange-600 bg-orange-50' },
];

const LEVEL_LABELS: Record<string, { label: string; color: string }> = {
  basico:     { label: 'Básico',      color: 'bg-emerald-100 text-emerald-700' },
  intermedio: { label: 'Intermedio',  color: 'bg-amber-100 text-amber-700' },
  avanzado:   { label: 'Avanzado',    color: 'bg-red-100 text-red-700' },
};

function TipCard({ tip, expanded, onToggle }: { tip: FinancialTip; expanded: boolean; onToggle: () => void }) {
  const catMeta = CATEGORIES.find(c => c.key === tip.category) || CATEGORIES[0];
  const Icon = catMeta.icon;
  const levelMeta = LEVEL_LABELS[tip.level] || LEVEL_LABELS.basico;

  return (
    <div
      className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden"
      onClick={onToggle}
    >
      <div className="p-5">
        <div className="flex items-start gap-3">
          <div className={`p-2.5 rounded-xl ${catMeta.color} shrink-0`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h3 className="font-semibold text-[#0a2540] text-sm">{tip.title}</h3>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${levelMeta.color}`}>
                {levelMeta.label}
              </span>
            </div>
            <p className={`text-[#425466] text-sm leading-relaxed ${expanded ? '' : 'line-clamp-2'}`}>
              {tip.content}
            </p>
          </div>
          <div className="shrink-0 mt-1 text-[#8792a2]">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Aprende() {
  const [tips, setTips] = useState<FinancialTip[]>([]);
  const [contextualTips, setContextualTips] = useState<FinancialTip[]>([]);
  const [dailyTip, setDailyTip] = useState<FinancialTip | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeLevel, setActiveLevel] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      tipsApi.getAll(),
      tipsApi.getTipOfDay(),
    ])
      .then(([allTips, todData]) => {
        setTips(allTips);
        setDailyTip(todData.tip);
        setContextualTips(todData.contextual_tips);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = tips.filter(t => {
    if (activeCategory !== 'all' && t.category !== activeCategory) return false;
    if (activeLevel && t.level !== activeLevel) return false;
    if (search) {
      const q = search.toLowerCase();
      return t.title.toLowerCase().includes(q) || t.content.toLowerCase().includes(q);
    }
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-[#635bff]" />
      </div>
    );
  }

  return (
    <div className="pb-24 md:pb-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#0a2540] flex items-center gap-2">
          <GraduationCap className="w-7 h-7 text-[#635bff]" />
          Aprende sobre Finanzas
        </h1>
        <p className="text-[#425466] mt-1 text-sm">
          Tips, datos y estrategias para mejorar tu salud financiera. Aprende algo nuevo cada día.
        </p>
      </div>

      {/* Tip of the day */}
      {dailyTip && (
        <div className="mb-8 bg-gradient-to-r from-[#635bff] to-[#5851db] rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="w-5 h-5 text-yellow-300" />
              <span className="text-sm font-semibold text-white/90">Tip del día</span>
            </div>
            <h2 className="text-lg font-bold mb-2">{dailyTip.title}</h2>
            <p className="text-white/85 text-sm leading-relaxed">{dailyTip.content}</p>
          </div>
        </div>
      )}

      {/* Contextual tips */}
      {contextualTips.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-[#0a2540] mb-3 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            Recomendados para ti
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {contextualTips.map(tip => (
              <TipCard
                key={tip.id}
                tip={tip}
                expanded={expandedId === tip.id}
                onToggle={() => setExpandedId(expandedId === tip.id ? null : tip.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="mb-6 space-y-4">
        <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-[#e2e8f0]">
          <Search className="w-4 h-4 text-[#8792a2] ml-2" />
          <input
            type="text"
            placeholder="Buscar tips..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-sm outline-none text-[#0a2540] placeholder-[#8792a2]"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {CATEGORIES.map(cat => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                onClick={() => setActiveCategory(cat.key)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all border ${
                  isActive
                    ? 'bg-[#635bff] text-white border-[#635bff] shadow-sm'
                    : 'bg-white text-[#425466] border-[#e2e8f0] hover:border-[#635bff]/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          {Object.entries(LEVEL_LABELS).map(([key, meta]) => (
            <button
              key={key}
              onClick={() => setActiveLevel(activeLevel === key ? null : key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                activeLevel === key
                  ? `${meta.color} border-current`
                  : 'bg-white text-[#425466] border-[#e2e8f0] hover:border-[#635bff]/40'
              }`}
            >
              {meta.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tips grid */}
      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map(tip => (
          <TipCard
            key={tip.id}
            tip={tip}
            expanded={expandedId === tip.id}
            onToggle={() => setExpandedId(expandedId === tip.id ? null : tip.id)}
          />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12">
          <BookOpen className="w-12 h-12 text-[#8792a2] mx-auto mb-3" />
          <p className="text-[#425466] text-sm">No se encontraron tips con esos filtros.</p>
        </div>
      )}

      <div className="mt-8 text-center text-xs text-[#8792a2]">
        {tips.length} tips disponibles &middot; Se actualiza diariamente
      </div>
    </div>
  );
}
