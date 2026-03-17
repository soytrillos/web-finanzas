import React from 'react';
import { HealthScore, formatCurrency } from '../utils';
import { Heart, TrendingDown, Wallet, PiggyBank, AlertTriangle } from 'lucide-react';

const LEVEL_CONFIG = {
  excellent: { label: 'Excelente', color: '#10b981', bg: 'bg-emerald-50', ring: 'text-emerald-500' },
  good:      { label: 'Buena',     color: '#22c55e', bg: 'bg-green-50',   ring: 'text-green-500' },
  fair:      { label: 'Regular',   color: '#eab308', bg: 'bg-yellow-50',  ring: 'text-yellow-500' },
  risk:      { label: 'En riesgo', color: '#f97316', bg: 'bg-orange-50',  ring: 'text-orange-500' },
  critical:  { label: 'Crítica',   color: '#ef4444', bg: 'bg-red-50',     ring: 'text-red-500' },
} as const;

interface Props {
  score: HealthScore;
}

function CircularGauge({ value, color }: { value: number; color: string }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative w-32 h-32 flex-shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="8" />
        <circle
          cx="60" cy="60" r={radius} fill="none"
          stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.8s ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-[#0a2540]">{value}</span>
        <span className="text-[10px] font-medium text-[#8792a2] uppercase tracking-wider">/ 100</span>
      </div>
    </div>
  );
}

function ComponentBar({ label, icon, score, max, detail }: {
  label: string;
  icon: React.ReactNode;
  score: number;
  max: number;
  detail: string;
}) {
  const pct = (score / max) * 100;
  const barColor = pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-yellow-500' : pct > 0 ? 'bg-orange-500' : 'bg-red-500';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <span className="text-xs font-medium text-[#0a2540]">{label}</span>
        </div>
        <span className="text-xs font-semibold text-[#425466]">{score}/{max}</span>
      </div>
      <div className="h-1.5 bg-[#f1f5f9] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{ width: `${pct}%`, transition: 'width 0.6s ease-out' }}
        />
      </div>
      <p className="text-[10px] text-[#8792a2]">{detail}</p>
    </div>
  );
}

export function SaludFinanciera({ score }: Props) {
  const cfg = LEVEL_CONFIG[score.level];
  const { debtRatio, availableMargin, emergencyFund, debtHealth } = score.components;

  return (
    <div className={`rounded-xl border border-[#e2e8f0] shadow-sm overflow-hidden ${cfg.bg}`}>
      <div className="p-5">
        <div className="flex items-start gap-6">
          <CircularGauge value={score.total} color={cfg.color} />

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2 mb-3">
              <Heart className="w-4 h-4" style={{ color: cfg.color }} />
              <h3 className="text-sm font-semibold text-[#0a2540]">Salud Financiera</h3>
              <span
                className="px-2 py-0.5 text-xs font-bold rounded-full text-white"
                style={{ backgroundColor: cfg.color }}
              >
                {cfg.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ComponentBar
                label="Ratio deuda/ingreso"
                icon={<TrendingDown className="w-3.5 h-3.5 text-[#8792a2]" />}
                score={debtRatio.score}
                max={debtRatio.max}
                detail={`${debtRatio.pct.toFixed(1)}% de tu ingreso va a deudas`}
              />
              <ComponentBar
                label="Margen disponible"
                icon={<Wallet className="w-3.5 h-3.5 text-[#8792a2]" />}
                score={availableMargin.score}
                max={availableMargin.max}
                detail={`${availableMargin.pct.toFixed(1)}% de margen mensual`}
              />
              <ComponentBar
                label="Fondo de emergencia"
                icon={<PiggyBank className="w-3.5 h-3.5 text-[#8792a2]" />}
                score={emergencyFund.score}
                max={emergencyFund.max}
                detail={`Cubre ${emergencyFund.months >= 99 ? '∞' : emergencyFund.months.toFixed(1)} meses de gastos`}
              />
              <ComponentBar
                label="Salud de deudas"
                icon={<AlertTriangle className="w-3.5 h-3.5 text-[#8792a2]" />}
                score={debtHealth.score}
                max={debtHealth.max}
                detail={debtHealth.defaultedCount === 0 ? 'Sin deudas en mora' : `${debtHealth.defaultedCount} deuda(s) en mora`}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
