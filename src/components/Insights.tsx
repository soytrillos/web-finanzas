import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Loader2,
  AlertCircle,
  Lightbulb,
  BarChart3,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { formatCurrency } from '../utils';
import { aiApi, ExpenseInsights, CategoryInsight } from '../api';

const CATEGORY_COLORS: Record<string, string> = {
  'Alimentación': '#f97316',
  'Transporte': '#3b82f6',
  'Servicios': '#eab308',
  'Ocio': '#a855f7',
  'Salud': '#ef4444',
  'Otros': '#64748b',
};

function getTrendIcon(trend: string) {
  if (trend === 'up') return <TrendingUp className="w-4 h-4 text-red-500" />;
  if (trend === 'down') return <TrendingDown className="w-4 h-4 text-emerald-500" />;
  return <Minus className="w-4 h-4 text-gray-400" />;
}

function getTrendColor(trend: string) {
  if (trend === 'up') return 'text-red-600 bg-red-50 border-red-200';
  if (trend === 'down') return 'text-emerald-600 bg-emerald-50 border-emerald-200';
  return 'text-gray-600 bg-gray-50 border-gray-200';
}

export function Insights() {
  const [data, setData] = useState<ExpenseInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await aiApi.getInsights();
      setData(result);
    } catch (e) {
      setError('No se pudieron cargar los insights.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#635bff]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-center py-20">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
        <p className="text-[#425466]">{error || 'Sin datos'}</p>
        <button onClick={loadData} className="mt-4 text-sm text-[#635bff] hover:underline">
          Reintentar
        </button>
      </div>
    );
  }

  const chartData = data.insights
    .filter(i => i.currentMonth > 0 || i.previousMonth > 0)
    .map(i => ({
      name: i.category,
      'Mes actual': i.currentMonth,
      'Mes anterior': i.previousMonth,
      'Promedio 3m': i.average3Months,
    }));

  const totalChange = data.totalPreviousMonth > 0
    ? ((data.totalCurrentMonth - data.totalPreviousMonth) / data.totalPreviousMonth * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0a2540]">Insights de Gastos</h1>
          <p className="text-[#425466] mt-1 text-sm">Análisis inteligente de tus patrones de consumo</p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#635bff] bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Actualizar
        </button>
      </div>

      {/* Top Insight */}
      {data.topInsight && (
        <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl p-4 flex items-start gap-3">
          <Lightbulb className="w-5 h-5 text-[#635bff] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#0a2540]">Insight principal</p>
            <p className="text-sm text-[#425466] mt-0.5">{data.topInsight}</p>
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4">
          <p className="text-xs text-[#8792a2] font-medium">Gastos este mes</p>
          <p className="text-xl font-bold text-[#0a2540] mt-1">{formatCurrency(data.totalCurrentMonth, 'COP')}</p>
          <div className={`inline-flex items-center gap-1 mt-2 text-xs font-medium px-2 py-0.5 rounded-full ${
            totalChange > 0 ? 'text-red-600 bg-red-50' : totalChange < 0 ? 'text-emerald-600 bg-emerald-50' : 'text-gray-500 bg-gray-50'
          }`}>
            {totalChange > 0 ? <TrendingUp className="w-3 h-3" /> : totalChange < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
            {Math.abs(totalChange).toFixed(1)}% vs mes anterior
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4">
          <p className="text-xs text-[#8792a2] font-medium">Mes anterior</p>
          <p className="text-xl font-bold text-[#0a2540] mt-1">{formatCurrency(data.totalPreviousMonth, 'COP')}</p>
        </div>

        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4">
          <p className="text-xs text-[#8792a2] font-medium">Predicción próximo mes</p>
          <p className="text-xl font-bold text-[#635bff] mt-1">{formatCurrency(data.predictedNextMonth, 'COP')}</p>
          <p className="text-[10px] text-[#8792a2] mt-1">Basado en promedio móvil 3 meses</p>
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-[#635bff]" />
            <h2 className="font-bold text-[#0a2540]">Comparativa por Categoría</h2>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#8792a2' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#8792a2' }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(value: number) => formatCurrency(value, 'COP')}
                contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
              />
              <Bar dataKey="Mes anterior" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Mes actual" radius={[4, 4, 0, 0]}>
                {chartData.map((entry, idx) => (
                  <Cell key={idx} fill={CATEGORY_COLORS[entry.name] || '#635bff'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Category breakdown cards */}
      <div className="space-y-3">
        <h2 className="font-bold text-[#0a2540] flex items-center gap-2">
          <ArrowRight className="w-4 h-4 text-[#635bff]" />
          Detalle por Categoría
        </h2>
        {data.insights.length === 0 ? (
          <p className="text-sm text-[#8792a2] text-center py-8">No hay datos de gastos suficientes para generar insights.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.insights.map(insight => (
              <div
                key={insight.category}
                className="bg-white rounded-xl border border-[#e2e8f0] shadow-sm p-4 flex items-center gap-4"
              >
                <div
                  className="w-3 h-12 rounded-full shrink-0"
                  style={{ backgroundColor: CATEGORY_COLORS[insight.category] || '#635bff' }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#0a2540] truncate">{insight.category}</p>
                    {getTrendIcon(insight.trend)}
                  </div>
                  <p className="text-lg font-bold text-[#0a2540]">
                    {formatCurrency(insight.currentMonth, 'COP')}
                  </p>
                  <div className="flex items-center gap-3 mt-1 text-[10px] text-[#8792a2]">
                    <span>Ant: {formatCurrency(insight.previousMonth, 'COP')}</span>
                    <span>Prom: {formatCurrency(insight.average3Months, 'COP')}</span>
                  </div>
                </div>
                <div className={`px-2 py-1 rounded-lg border text-xs font-medium shrink-0 ${getTrendColor(insight.trend)}`}>
                  {insight.changePercent > 0 ? '+' : ''}{insight.changePercent.toFixed(0)}%
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
