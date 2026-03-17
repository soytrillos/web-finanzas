import React, { useState } from 'react';
import { useStore } from '../store';
import { Calculator, AlertTriangle, CheckCircle2, TrendingUp, PiggyBank } from 'lucide-react';
import { formatCurrency, convertToCOP } from '../utils';
import { Currency } from '../types';

export function Simulador() {
  const { state } = useStore();
  const trm = state.settings.trm;
  
  const [purchase, setPurchase] = useState({
    name: '',
    price: '',
    currency: 'COP' as Currency,
    installments: '12',
    interestRate: '0' // monthly interest rate
  });

  const totalIncomeCOP = state.income.firstHalfCOP + state.income.secondHalfCOP;
  const totalIncomeUSD = state.income.firstHalfUSD + state.income.secondHalfUSD;
  const totalIncome = totalIncomeCOP + (totalIncomeUSD * trm);

  const totalExpenses = state.expenses.reduce((acc, exp) => acc + convertToCOP(exp.amount, exp.currency, trm), 0);
  const totalMonthlyDebtPayments = state.debts.reduce((acc, debt) => acc + convertToCOP(debt.monthlyPayment, debt.currency, trm), 0);
  const currentAvailable = totalIncome - totalExpenses - totalMonthlyDebtPayments;

  const calculateMonthlyPayment = () => {
    const p = Number(purchase.price);
    const n = Number(purchase.installments);
    const r = Number(purchase.interestRate) / 100;

    if (!p || !n) return 0;
    if (r === 0) return p / n;

    // Amortization formula: A = P * (r(1+r)^n) / ((1+r)^n - 1)
    const payment = p * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    return payment;
  };

  const monthlyPayment = calculateMonthlyPayment();
  const totalPayment = monthlyPayment * Number(purchase.installments);
  const totalInterest = totalPayment - Number(purchase.price);
  
  const monthlyPaymentCOP = convertToCOP(monthlyPayment, purchase.currency, trm);
  const newAvailable = currentAvailable - monthlyPaymentCOP;
  const isViable = newAvailable > 0;
  
  // Savings plan alternative
  const priceCOP = convertToCOP(Number(purchase.price), purchase.currency, trm);
  const savingsMonths = Math.ceil(priceCOP / (currentAvailable * 0.5 || 1)); // Save 50% of available income

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#0a2540]">Simulador de Compras a Cuotas</h1>
        <p className="text-[#425466] mt-1">Evalúa si es viable realizar una nueva compra a crédito.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form */}
        <div className="lg:col-span-1 bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm h-fit">
          <h2 className="text-lg font-semibold text-[#0a2540] mb-6 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#635bff]" />
            Detalles de la Compra
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#425466] mb-1">¿Qué quieres comprar?</label>
              <input 
                type="text" 
                value={purchase.name}
                onChange={e => setPurchase({...purchase, name: e.target.value})}
                className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent"
                placeholder="Ej. Laptop nueva"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block text-sm font-medium text-[#425466] mb-1">Moneda</label>
                <select 
                  value={purchase.currency}
                  onChange={e => setPurchase({...purchase, currency: e.target.value as Currency})}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent"
                >
                  <option value="COP">COP</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-[#425466] mb-1">Precio Total</label>
                <input 
                  type="number" 
                  value={purchase.price}
                  onChange={e => setPurchase({...purchase, price: e.target.value})}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent"
                  placeholder="0.00"
                  min="0"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#425466] mb-1">Número de Cuotas (Meses)</label>
              <select 
                value={purchase.installments}
                onChange={e => setPurchase({...purchase, installments: e.target.value})}
                className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent"
              >
                <option value="3">3 meses</option>
                <option value="6">6 meses</option>
                <option value="12">12 meses</option>
                <option value="18">18 meses</option>
                <option value="24">24 meses</option>
                <option value="36">36 meses</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#425466] mb-1">Tasa de Interés Mensual (%)</label>
              <input 
                type="number" 
                value={purchase.interestRate}
                onChange={e => setPurchase({...purchase, interestRate: e.target.value})}
                className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent"
                placeholder="0.00"
                min="0"
                step="0.1"
              />
              <p className="text-xs text-[#8792a2] mt-1">Pon 0 si es a meses sin intereses.</p>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="lg:col-span-2 space-y-6">
          {Number(purchase.price) > 0 ? (
            <>
              <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
                <h2 className="text-lg font-semibold text-[#0a2540] mb-6">Impacto en tus Finanzas</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                  <div className="p-4 bg-[#f8fafc] rounded-lg border border-[#e2e8f0] text-center">
                    <div className="text-sm font-medium text-[#425466] mb-1">Cuota Mensual</div>
                    <div className="text-2xl font-bold text-[#0a2540]">{formatCurrency(monthlyPayment, purchase.currency)}</div>
                    {purchase.currency === 'USD' && (
                      <div className="text-xs text-[#8792a2] mt-1">~ {formatCurrency(monthlyPaymentCOP, 'COP')}</div>
                    )}
                  </div>
                  <div className="p-4 bg-[#f8fafc] rounded-lg border border-[#e2e8f0] text-center">
                    <div className="text-sm font-medium text-[#425466] mb-1">Total a Pagar</div>
                    <div className="text-2xl font-bold text-[#0a2540]">{formatCurrency(totalPayment, purchase.currency)}</div>
                  </div>
                  <div className="p-4 bg-[#f8fafc] rounded-lg border border-[#e2e8f0] text-center">
                    <div className="text-sm font-medium text-[#425466] mb-1">Intereses Totales</div>
                    <div className="text-2xl font-bold text-red-500">{formatCurrency(totalInterest, purchase.currency)}</div>
                  </div>
                </div>

                <div className={`p-6 rounded-xl border ${isViable ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                  <div className="flex items-start gap-4">
                    {isViable ? (
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 flex-shrink-0 mt-1" />
                    ) : (
                      <AlertTriangle className="w-8 h-8 text-red-500 flex-shrink-0 mt-1" />
                    )}
                    <div>
                      <h3 className={`text-lg font-bold ${isViable ? 'text-emerald-800' : 'text-red-800'}`}>
                        {isViable ? 'Compra Viable' : 'Compra No Recomendada'}
                      </h3>
                      <p className={`mt-1 ${isViable ? 'text-emerald-700' : 'text-red-700'}`}>
                        {isViable 
                          ? `Después de pagar esta cuota, te quedarán ${formatCurrency(newAvailable, 'COP')} disponibles cada mes.` 
                          : `Esta cuota supera tu dinero disponible mensual. Te faltarían ${formatCurrency(Math.abs(newAvailable), 'COP')} para cubrirla.`}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Alternative */}
              <div className="bg-white p-6 rounded-xl border border-[#e2e8f0] shadow-sm">
                <h2 className="text-lg font-semibold text-[#0a2540] mb-4 flex items-center gap-2">
                  <PiggyBank className="w-5 h-5 text-[#635bff]" />
                  Alternativa: Plan de Ahorro
                </h2>
                <p className="text-[#425466] mb-4">
                  En lugar de endeudarte y pagar intereses, considera ahorrar para comprarlo de contado.
                </p>
                
                {currentAvailable > 0 ? (
                  <div className="p-4 bg-[#f6f9fc] rounded-lg border border-[#e2e8f0]">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm text-[#635bff] font-bold text-xl">
                        {savingsMonths}
                      </div>
                      <div>
                        <p className="font-medium text-[#0a2540]">Meses de ahorro necesarios</p>
                        <p className="text-sm text-[#425466]">
                          Ahorrando el 50% de tu disponible actual ({formatCurrency(currentAvailable * 0.5, 'COP')}/mes)
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-red-50 rounded-lg border border-red-200 text-red-700 text-sm">
                    Actualmente no tienes dinero disponible para ahorrar. Te recomendamos reducir tus gastos primero.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white p-12 rounded-xl border border-[#e2e8f0] shadow-sm text-center h-full flex flex-col items-center justify-center">
              <TrendingUp className="w-16 h-16 text-[#e2e8f0] mb-4" />
              <h3 className="text-xl font-semibold text-[#0a2540] mb-2">Ingresa los datos de tu compra</h3>
              <p className="text-[#425466] max-w-md mx-auto">
                Llena el formulario de la izquierda para ver cómo impactará esta compra en tus finanzas mensuales y descubrir alternativas de ahorro.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
