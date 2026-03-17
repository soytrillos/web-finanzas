import React, { useState, useMemo } from 'react';
import { useStore } from '../store';
import { TaxProfile } from '../types';
import {
  formatCurrency,
  calculateImpuestoRenta,
  UVT_2026,
} from '../utils';
import {
  Calculator,
  FileText,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  Building2,
  Heart,
  Users,
  Home,
  PiggyBank,
  Landmark,
  Receipt,
  Save,
} from 'lucide-react';

const regimeLabels: Record<TaxProfile['regime'], string> = {
  asalariado: 'Asalariado',
  independiente: 'Independiente',
  pensionado: 'Pensionado',
};

const defaultTaxProfile: TaxProfile = {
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
  uvtValue: UVT_2026,
};

export const Fiscal = () => {
  const { state, updateTaxProfile } = useStore();
  const taxProfile = state.taxProfile ?? defaultTaxProfile;
  const [isEditing, setIsEditing] = useState(false);
  const [showOptimizations, setShowOptimizations] = useState(true);
  const [form, setForm] = useState<TaxProfile>(taxProfile);

  const taxResult = useMemo(
    () => calculateImpuestoRenta(taxProfile, taxProfile.uvtValue || UVT_2026),
    [taxProfile]
  );

  const handleSave = async () => {
    await updateTaxProfile(form);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setForm(taxProfile);
    setIsEditing(false);
  };

  const uvt = taxProfile.uvtValue || UVT_2026;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Módulo Fiscal DIAN</h1>
          <p className="text-gray-600 mt-1">Estimación de renta y optimización tributaria - Colombia</p>
        </div>
        <div className="text-right text-sm text-gray-500">
          <p>Año gravable: <span className="font-semibold">{taxProfile.year}</span></p>
          <p>UVT: <span className="font-semibold">{formatCurrency(uvt, 'COP')}</span></p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`p-4 rounded-xl border-2 ${
          taxResult.obligadoDeclarar
            ? 'bg-amber-50 border-amber-200'
            : 'bg-green-50 border-green-200'
        }`}>
          <div className="flex items-center gap-3">
            {taxResult.obligadoDeclarar ? (
              <AlertTriangle className="w-8 h-8 text-amber-600" />
            ) : (
              <CheckCircle className="w-8 h-8 text-green-600" />
            )}
            <div>
              <p className="text-sm font-medium text-gray-600">Estado DIAN</p>
              <p className={`text-lg font-bold ${
                taxResult.obligadoDeclarar ? 'text-amber-700' : 'text-green-700'
              }`}>
                {taxResult.obligadoDeclarar ? 'Obligado a declarar' : 'No obligado a declarar'}
              </p>
            </div>
          </div>
          {taxResult.motivosDeclaracion.length > 0 && (
            <ul className="mt-2 text-xs text-amber-700 space-y-1">
              {taxResult.motivosDeclaracion.map((m, i) => (
                <li key={i}>• {m}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-blue-50 p-4 rounded-xl border border-blue-200">
          <div className="flex items-center gap-3">
            <Calculator className="w-8 h-8 text-blue-600" />
            <div>
              <p className="text-sm font-medium text-gray-600">Impuesto estimado anual</p>
              <p className="text-xl font-bold text-blue-700">
                {formatCurrency(taxResult.impuestoAnual + taxProfile.retencionesPagadas, 'COP')}
              </p>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Retención ya pagada: {formatCurrency(taxProfile.retencionesPagadas, 'COP')}
          </p>
          {taxResult.impuestoAnual > 0 && (
            <p className="text-xs text-red-600 mt-1 font-medium">
              Saldo a pagar: {formatCurrency(taxResult.impuestoAnual, 'COP')}
            </p>
          )}
        </div>

        <div className="bg-purple-50 p-4 rounded-xl border border-purple-200">
          <div className="flex items-center gap-3">
            <TrendingUp className="w-8 h-8 text-purple-600" />
            <div>
              <p className="text-sm font-medium text-gray-600">Tarifa efectiva</p>
              <p className="text-xl font-bold text-purple-700">
                {taxResult.tarifaEfectiva.toFixed(1)}%
              </p>
            </div>
          </div>
          <div className="mt-2 text-xs text-gray-600 space-y-1">
            <p>Renta líquida: {formatCurrency(taxResult.rentaLiquidaGravable, 'COP')}</p>
            <p>({taxResult.rentaLiquidaGravableUVT.toFixed(0)} UVT)</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-gray-600" />
            <h2 className="text-lg font-semibold text-gray-900">Perfil Tributario</h2>
          </div>
          {!isEditing ? (
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            >
              Editar
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={handleCancel}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                Guardar
              </button>
            </div>
          )}
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Building2 className="w-4 h-4" /> Régimen
              </label>
              {isEditing ? (
                <select
                  value={form.regime}
                  onChange={e => setForm({ ...form, regime: e.target.value as TaxProfile['regime'] })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  {Object.entries(regimeLabels).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              ) : (
                <p className="text-gray-900 font-medium">{regimeLabels[taxProfile.regime]}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Receipt className="w-4 h-4" /> Ingresos Brutos Anuales
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.ingresosBrutosAnuales}
                  onChange={e => setForm({ ...form, ingresosBrutosAnuales: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.ingresosBrutosAnuales, 'COP')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Landmark className="w-4 h-4" /> Retenciones Pagadas
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.retencionesPagadas}
                  onChange={e => setForm({ ...form, retencionesPagadas: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.retencionesPagadas, 'COP')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Heart className="w-4 h-4" /> Aportes Salud Anual
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.aportesSaludAnual}
                  onChange={e => setForm({ ...form, aportesSaludAnual: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.aportesSaludAnual, 'COP')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <PiggyBank className="w-4 h-4" /> Aportes Pensión Anual
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.aportesPensionAnual}
                  onChange={e => setForm({ ...form, aportesPensionAnual: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.aportesPensionAnual, 'COP')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Home className="w-4 h-4" /> Intereses Crédito Vivienda
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.interesesVivienda}
                  onChange={e => setForm({ ...form, interesesVivienda: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.interesesVivienda, 'COP')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Users className="w-4 h-4" /> Dependientes
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.dependientes}
                  onChange={e => setForm({ ...form, dependientes: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  min={0}
                  max={4}
                />
              ) : (
                <p className="text-gray-900 font-medium">{taxProfile.dependientes} persona(s)</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Heart className="w-4 h-4" /> Medicina Prepagada
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.medicinaPrepagada}
                  onChange={e => setForm({ ...form, medicinaPrepagada: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.medicinaPrepagada, 'COP')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <PiggyBank className="w-4 h-4" /> Aportes Voluntarios Pensión
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.aportesVoluntariosPension}
                  onChange={e => setForm({ ...form, aportesVoluntariosPension: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.aportesVoluntariosPension, 'COP')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Home className="w-4 h-4" /> Aportes AFC (Vivienda)
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.aportesAFC}
                  onChange={e => setForm({ ...form, aportesAFC: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.aportesAFC, 'COP')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Receipt className="w-4 h-4" /> Cesantías Recibidas
              </label>
              {isEditing ? (
                <input
                  type="number"
                  value={form.cesantiasRecibidas}
                  onChange={e => setForm({ ...form, cesantiasRecibidas: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900 font-medium">{formatCurrency(taxProfile.cesantiasRecibidas, 'COP')}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <button
          onClick={() => setShowOptimizations(!showOptimizations)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-yellow-500" />
            <h2 className="text-lg font-semibold text-gray-900">
              Optimizaciones Tributarias ({taxResult.optimizaciones.length})
            </h2>
          </div>
          {showOptimizations ? (
            <ChevronUp className="w-5 h-5 text-gray-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-gray-400" />
          )}
        </button>

        {showOptimizations && (
          <div className="px-6 pb-6">
            {taxResult.optimizaciones.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <CheckCircle className="w-12 h-12 mx-auto text-green-400 mb-2" />
                <p>Estás aprovechando todos los beneficios tributarios disponibles</p>
              </div>
            ) : (
              <div className="space-y-4">
                {taxResult.optimizaciones.map(opt => (
                  <div
                    key={opt.id}
                    className="p-4 bg-gradient-to-r from-yellow-50 to-amber-50 rounded-lg border border-yellow-200"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-gray-900">{opt.title}</h3>
                        <p className="text-sm text-gray-600 mt-1">{opt.description}</p>
                        <p className="text-xs text-gray-500 mt-2 italic">
                          Acción: {opt.actionRequired}
                        </p>
                      </div>
                      <div className="text-right shrink-0 ml-4">
                        <p className="text-xs text-gray-500">Ahorro potencial</p>
                        <p className="text-lg font-bold text-green-600">
                          {formatCurrency(opt.potentialSavings, 'COP')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-gradient-to-r from-gray-800 to-gray-900 rounded-xl p-6 text-white">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Calculator className="w-5 h-5" />
          Resumen de Cálculo
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-gray-400">Ingresos brutos</p>
            <p className="text-lg font-semibold">{formatCurrency(taxProfile.ingresosBrutosAnuales, 'COP')}</p>
            <p className="text-xs text-gray-500">{taxResult.ingresosBrutosUVT.toFixed(0)} UVT</p>
          </div>
          <div>
            <p className="text-gray-400">Rentas exentas</p>
            <p className="text-lg font-semibold">{formatCurrency(taxResult.rentaExentaTotal, 'COP')}</p>
            <p className="text-xs text-gray-500">{taxResult.rentaExentaUVT.toFixed(0)} UVT</p>
          </div>
          <div>
            <p className="text-gray-400">Renta líquida gravable</p>
            <p className="text-lg font-semibold">{formatCurrency(taxResult.rentaLiquidaGravable, 'COP')}</p>
            <p className="text-xs text-gray-500">{taxResult.rentaLiquidaGravableUVT.toFixed(0)} UVT</p>
          </div>
          <div>
            <p className="text-gray-400">Impuesto total</p>
            <p className="text-lg font-semibold text-red-400">
              {formatCurrency(taxResult.impuestoAnual + taxProfile.retencionesPagadas, 'COP')}
            </p>
            <p className="text-xs text-gray-500">Tarifa: {taxResult.tarifaEfectiva.toFixed(1)}%</p>
          </div>
        </div>
      </div>

      <div className="text-xs text-gray-400 text-center">
        <p>
          Este cálculo es una estimación basada en la información proporcionada y la normativa vigente DIAN 2026.
          Para una declaración formal, consulta a un contador público.
        </p>
      </div>
    </div>
  );
};

export default Fiscal;
