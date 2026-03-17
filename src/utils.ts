import { Currency, Debt, AppState, TaxProfile } from './types';

export const formatCurrency = (amount: number, currency: Currency = 'COP') => {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: currency === 'COP' ? 0 : 2,
    maximumFractionDigits: currency === 'COP' ? 0 : 2,
  }).format(amount);
};

export const convertToCOP = (amount: number, currency: Currency, trm: number) => {
  return currency === 'USD' ? amount * trm : amount;
};

export const calculateCurrentDebtTotal = (debt: Debt): number => {
  if (!debt.isDefaulted || !debt.defaultDate || !debt.defaultInterestRate) {
    return debt.totalAmount;
  }

  const remainingPrincipal = debt.totalAmount - debt.paidAmount;
  if (remainingPrincipal <= 0) return debt.totalAmount;

  const defaultDate = new Date(debt.defaultDate);
  const now = new Date();
  
  const monthsDiff = (now.getFullYear() - defaultDate.getFullYear()) * 12 + (now.getMonth() - defaultDate.getMonth());
  const effectiveMonths = Math.max(0, monthsDiff);

  const currentRemaining = remainingPrincipal * Math.pow(1 + debt.defaultInterestRate / 100, effectiveMonths);
  
  return debt.paidAmount + currentRemaining;
};

// ── Health Score ──────────────────────────────────────────────────────────────

export interface HealthScore {
  total: number;
  level: 'excellent' | 'good' | 'fair' | 'risk' | 'critical';
  components: {
    debtRatio:       { score: number; max: 25; pct: number };
    availableMargin: { score: number; max: 25; pct: number };
    emergencyFund:   { score: number; max: 25; months: number };
    debtHealth:      { score: number; max: 25; defaultedCount: number };
  };
}

export function calculateHealthScore(state: AppState, trm: number): HealthScore {
  const monthlyIncome =
    state.income.firstHalfCOP + state.income.secondHalfCOP +
    (state.income.firstHalfUSD + state.income.secondHalfUSD) * trm;

  const totalMonthlyDebt = state.debts
    .filter(d => d.paidAmount < calculateCurrentDebtTotal(d))
    .reduce((acc, d) => acc + convertToCOP(d.monthlyPayment, d.currency, trm), 0);

  const totalObligations = state.expenses
    .filter(e => e.isObligation)
    .reduce((acc, e) => acc + convertToCOP(e.amount, e.currency, trm), 0);

  const monthlyExpenses = totalObligations + totalMonthlyDebt;
  const available = monthlyIncome - monthlyExpenses;
  const totalSavings = state.savings.actualCOP + state.savings.actualUSD * trm;

  // 1. Debt-to-income ratio (cuotas de deuda / ingreso)
  const debtRatioPct = monthlyIncome > 0 ? (totalMonthlyDebt / monthlyIncome) * 100 : 100;
  const debtRatioScore = debtRatioPct < 30 ? 25 : debtRatioPct < 40 ? 15 : debtRatioPct < 50 ? 5 : 0;

  // 2. Available margin (disponible / ingreso)
  const marginPct = monthlyIncome > 0 ? (available / monthlyIncome) * 100 : -100;
  const marginScore = marginPct > 20 ? 25 : marginPct > 10 ? 15 : marginPct > 0 ? 5 : 0;

  // 3. Emergency fund (ahorros / gastos mensuales)
  const emergencyMonths = monthlyExpenses > 0 ? totalSavings / monthlyExpenses : (totalSavings > 0 ? 99 : 0);
  const fundScore = emergencyMonths >= 6 ? 25 : emergencyMonths >= 3 ? 15 : emergencyMonths >= 1 ? 8 : 0;

  // 4. Debt health (deudas en mora)
  const defaultedCount = state.debts.filter(d => d.isDefaulted).length;
  const healthScore = defaultedCount === 0 ? 25 : defaultedCount === 1 ? 10 : 0;

  const total = debtRatioScore + marginScore + fundScore + healthScore;

  const level: HealthScore['level'] =
    total >= 80 ? 'excellent' :
    total >= 60 ? 'good' :
    total >= 40 ? 'fair' :
    total >= 20 ? 'risk' : 'critical';

  return {
    total,
    level,
    components: {
      debtRatio:       { score: debtRatioScore, max: 25, pct: debtRatioPct },
      availableMargin: { score: marginScore, max: 25, pct: marginPct },
      emergencyFund:   { score: fundScore, max: 25, months: emergencyMonths },
      debtHealth:      { score: healthScore, max: 25, defaultedCount },
    },
  };
}

// ── Alerts ────────────────────────────────────────────────────────────────────

export interface FinancialAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  actionLabel?: string;
  actionPath?: string;
}

export function generateAlerts(state: AppState, trm: number): FinancialAlert[] {
  const alerts: FinancialAlert[] = [];
  const monthlyIncome =
    state.income.firstHalfCOP + state.income.secondHalfCOP +
    (state.income.firstHalfUSD + state.income.secondHalfUSD) * trm;

  const totalMonthlyDebt = state.debts
    .filter(d => d.paidAmount < calculateCurrentDebtTotal(d))
    .reduce((acc, d) => acc + convertToCOP(d.monthlyPayment, d.currency, trm), 0);

  const totalObligations = state.expenses
    .filter(e => e.isObligation)
    .reduce((acc, e) => acc + convertToCOP(e.amount, e.currency, trm), 0);

  const monthlyExpenses = totalObligations + totalMonthlyDebt;
  const available = monthlyIncome - monthlyExpenses;
  const totalSavings = state.savings.actualCOP + state.savings.actualUSD * trm;

  // 1. Negative available
  if (available < 0) {
    alerts.push({
      id: 'negative-available',
      severity: 'critical',
      title: 'Déficit mensual',
      message: `Tu ingreso no cubre todos tus compromisos este mes. Déficit: ${formatCurrency(Math.abs(available), 'COP')}`,
      actionLabel: 'Ver gastos',
      actionPath: 'gastos',
    });
  }

  // 2. Defaulted debts
  const defaultedDebts = state.debts.filter(d => d.isDefaulted);
  if (defaultedDebts.length > 0) {
    alerts.push({
      id: 'defaulted-debts',
      severity: 'critical',
      title: `${defaultedDebts.length} deuda(s) en mora`,
      message: `Tienes ${defaultedDebts.length} deuda(s) en mora con interés punitivo: ${defaultedDebts.map(d => d.name).join(', ')}`,
      actionLabel: 'Ver deudas',
      actionPath: 'deudas',
    });
  }

  // 3. Debt-to-income > 40%
  if (monthlyIncome > 0) {
    const debtRatio = (totalMonthlyDebt / monthlyIncome) * 100;
    if (debtRatio > 40) {
      alerts.push({
        id: 'high-debt-ratio',
        severity: 'warning',
        title: 'Endeudamiento alto',
        message: `Tu endeudamiento supera el 40% del ingreso (${debtRatio.toFixed(1)}%) — límite recomendado por la SFC.`,
        actionLabel: 'Ver deudas',
        actionPath: 'deudas',
      });
    }
  }

  // 4 & 5. Emergency fund
  const emergencyMonths = monthlyExpenses > 0 ? totalSavings / monthlyExpenses : 99;
  if (emergencyMonths < 1) {
    alerts.push({
      id: 'emergency-fund-critical',
      severity: 'warning',
      title: 'Sin fondo de emergencia',
      message: `Tu fondo de emergencia cubre menos de 1 mes de gastos (${emergencyMonths.toFixed(1)} meses).`,
    });
  } else if (emergencyMonths < 3) {
    alerts.push({
      id: 'emergency-fund-low',
      severity: 'info',
      title: 'Fondo de emergencia bajo',
      message: `Tu fondo cubre ${emergencyMonths.toFixed(1)} meses. Lo recomendado es 3–6 meses de gastos.`,
    });
  }

  // 6. Low margin
  if (monthlyIncome > 0 && available >= 0) {
    const marginPct = (available / monthlyIncome) * 100;
    if (marginPct < 10 && marginPct >= 0) {
      alerts.push({
        id: 'low-margin',
        severity: 'warning',
        title: 'Margen ajustado',
        message: `Tu margen mensual disponible es solo ${marginPct.toFixed(1)}% de tu ingreso.`,
      });
    }
  }

  // 7. High-interest debts
  state.debts
    .filter(d => d.paidAmount < calculateCurrentDebtTotal(d) && d.interestRate > 30)
    .forEach(d => {
      const monthlyRate = (d.interestRate / 12).toFixed(1);
      alerts.push({
        id: `high-rate-${d.id}`,
        severity: 'info',
        title: 'Tasa alta detectada',
        message: `"${d.name}" tiene una tasa del ${d.interestRate}% E.A. (~${monthlyRate}%/mes). Considera refinanciar.`,
        actionLabel: 'Ver deudas',
        actionPath: 'deudas',
      });
    });

  return alerts;
}

// ── Debt Payoff Simulation ───────────────────────────────────────────────────

export interface PayoffDebtDetail {
  id: string;
  name: string;
  monthsToPayoff: number;
  totalInterestPaid: number;
  priorityReason: string;
}

export interface PayoffSimulation {
  method: 'avalanche' | 'snowball';
  orderedDebts: PayoffDebtDetail[];
  totalMonths: number;
  totalInterestPaid: number;
}

export function simulateDebtPayoff(
  debts: Debt[],
  trm: number,
  method: 'avalanche' | 'snowball',
  extraMonthly: number = 0,
  semiannualExtra: number = 0,
): PayoffSimulation {
  const activeDebts = debts
    .filter(d => d.paidAmount < calculateCurrentDebtTotal(d))
    .map(d => ({
      id: d.id,
      name: d.name,
      balance: convertToCOP(calculateCurrentDebtTotal(d) - d.paidAmount, d.currency, trm),
      minPayment: convertToCOP(d.monthlyPayment, d.currency, trm),
      monthlyRate: d.interestRate / 100 / 12,
      interestPaid: 0,
      monthsToPayoff: 0,
      isDefaulted: d.isDefaulted ?? false,
      annualRate: d.interestRate,
    }));

  if (activeDebts.length === 0) {
    return { method, orderedDebts: [], totalMonths: 0, totalInterestPaid: 0 };
  }

  // Sort: avalanche by highest rate, snowball by lowest balance
  if (method === 'avalanche') {
    activeDebts.sort((a, b) => b.monthlyRate - a.monthlyRate);
  } else {
    activeDebts.sort((a, b) => a.balance - b.balance);
  }

  const sim = activeDebts.map(d => ({
    ...d,
    origBalance: d.balance,
  }));

  let month = 0;
  const MAX_MONTHS = 600;

  while (sim.some(d => d.balance > 0.01) && month < MAX_MONTHS) {
    month++;

    // Apply interest to all outstanding debts
    for (const d of sim) {
      if (d.balance <= 0) continue;
      const interest = d.balance * d.monthlyRate;
      d.balance += interest;
      d.interestPaid += interest;
    }

    // Inject semiannual prima in June (6) and December (12) of simulation
    const simMonthInYear = ((new Date().getMonth() + month) % 12) + 1;
    const isPrimaMonth = semiannualExtra > 0 && (simMonthInYear === 6 || simMonthInYear === 12);

    // Apply minimum payments
    let freed = extraMonthly + (isPrimaMonth ? semiannualExtra : 0);
    for (const d of sim) {
      if (d.balance <= 0) continue;
      const payment = Math.min(d.minPayment, d.balance);
      d.balance -= payment;
      if (d.balance <= 0.01) {
        d.balance = 0;
        d.monthsToPayoff = month;
        freed += d.minPayment - payment;
      }
    }

    // Cascade freed money to the highest-priority remaining debt
    for (const d of sim) {
      if (d.balance <= 0 || freed <= 0) continue;
      const extra = Math.min(freed, d.balance);
      d.balance -= extra;
      freed -= extra;
      if (d.balance <= 0.01) {
        d.balance = 0;
        d.monthsToPayoff = month;
        freed += d.minPayment;
      }
    }
  }

  // Any debts still remaining at MAX_MONTHS
  for (const d of sim) {
    if (d.monthsToPayoff === 0 && d.balance > 0) {
      d.monthsToPayoff = MAX_MONTHS;
    }
  }

  const totalMonths = Math.max(...sim.map(d => d.monthsToPayoff));
  const totalInterestPaid = sim.reduce((acc, d) => acc + d.interestPaid, 0);

  const orderedDebts: PayoffDebtDetail[] = sim.map(d => ({
    id: d.id,
    name: d.name,
    monthsToPayoff: d.monthsToPayoff,
    totalInterestPaid: d.interestPaid,
    priorityReason:
      method === 'avalanche'
        ? `Mayor tasa: ${d.annualRate.toFixed(1)}% E.A.`
        : `Menor saldo: ${formatCurrency(d.origBalance, 'COP')}`,
  }));

  return { method, orderedDebts, totalMonths, totalInterestPaid };
}

// ── DIAN Tax Calculations (Colombia) ─────────────────────────────────────────

export const UVT_2026 = 49799; // Valor UVT 2026 (actualizar según resolución DIAN)

export interface TaxBracket {
  fromUVT: number;
  toUVT: number;
  marginalRate: number;
  baseUVT: number;
}

export const TAX_BRACKETS_2026: TaxBracket[] = [
  { fromUVT: 0,    toUVT: 1090,  marginalRate: 0,    baseUVT: 0 },
  { fromUVT: 1090, toUVT: 1700,  marginalRate: 0.19, baseUVT: 0 },
  { fromUVT: 1700, toUVT: 4100,  marginalRate: 0.28, baseUVT: 116 },
  { fromUVT: 4100, toUVT: 8670,  marginalRate: 0.33, baseUVT: 788 },
  { fromUVT: 8670, toUVT: 18970, marginalRate: 0.35, baseUVT: 2296 },
  { fromUVT: 18970, toUVT: 31000, marginalRate: 0.37, baseUVT: 5901 },
  { fromUVT: 31000, toUVT: Infinity, marginalRate: 0.39, baseUVT: 10352 },
];

export interface TaxCalculationResult {
  ingresosBrutosUVT: number;
  rentaExentaTotal: number;
  rentaExentaUVT: number;
  rentaLiquidaGravable: number;
  rentaLiquidaGravableUVT: number;
  impuestoAnual: number;
  impuestoMensual: number;
  tarifaEfectiva: number;
  obligadoDeclarar: boolean;
  motivosDeclaracion: string[];
  optimizaciones: TaxOptimization[];
}

export interface TaxOptimization {
  id: string;
  title: string;
  description: string;
  potentialSavings: number;
  actionRequired: string;
}

export function calculateObligadoDeclarar(
  profile: TaxProfile,
  uvt: number = UVT_2026,
): { obligado: boolean; motivos: string[] } {
  const motivos: string[] = [];

  const umbralIngresos = 1400 * uvt;
  if (profile.ingresosBrutosAnuales >= umbralIngresos) {
    motivos.push(`Ingresos brutos >= ${formatCurrency(umbralIngresos, 'COP')} (1.400 UVT)`);
  }

  const umbralPatrimonio = 4500 * uvt;
  if (profile.ingresosBrutosAnuales >= umbralPatrimonio) {
    motivos.push(`Patrimonio bruto >= ${formatCurrency(umbralPatrimonio, 'COP')} (4.500 UVT)`);
  }

  const umbralTarjeta = 1400 * uvt;
  if (profile.ingresosBrutosAnuales >= umbralTarjeta) {
    motivos.push(`Consumos con tarjeta >= 1.400 UVT (aplica si corresponde)`);
  }

  return { obligado: motivos.length > 0, motivos };
}

export function calculateDeduccionesDIAN(profile: TaxProfile, uvt: number = UVT_2026): number {
  let total = 0;

  total += profile.aportesSaludAnual;
  total += profile.aportesPensionAnual;

  const maxIntereses = 100 * uvt;
  total += Math.min(profile.interesesVivienda, maxIntereses);

  const maxDependientes = 72 * uvt;
  const dependientesDeduccion = profile.dependientes * 12 * uvt;
  total += Math.min(dependientesDeduccion, maxDependientes);

  const maxPrepagada = 16 * uvt;
  total += Math.min(profile.medicinaPrepagada, maxPrepagada);

  return total;
}

export function calculateRentaExenta(profile: TaxProfile, uvt: number = UVT_2026): number {
  let total = 0;

  const maxVoluntarios = profile.ingresosBrutosAnuales * 0.30;
  const topeVoluntarios = 3800 * uvt;
  total += Math.min(profile.aportesVoluntariosPension, maxVoluntarios, topeVoluntarios);

  const maxAFC = profile.ingresosBrutosAnuales * 0.30;
  const topeAFC = 3800 * uvt;
  total += Math.min(profile.aportesAFC, maxAFC, topeAFC);

  if (profile.regime === 'asalariado') {
    const renta25 = profile.ingresosBrutosAnuales * 0.25;
    const topeRenta25 = 790 * uvt;
    total += Math.min(renta25, topeRenta25);
  }

  return total;
}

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

export function calculateImpuestoRenta(
  profile: TaxProfile | undefined | null,
  uvt: number = UVT_2026,
): TaxCalculationResult {
  const safeProfile = profile ?? defaultTaxProfile;
  const ingresosBrutosUVT = safeProfile.ingresosBrutosAnuales / uvt;

  const deducciones = calculateDeduccionesDIAN(safeProfile, uvt);
  const rentaExentaTotal = calculateRentaExenta(safeProfile, uvt);
  const rentaExentaUVT = rentaExentaTotal / uvt;

  const tope40 = safeProfile.ingresosBrutosAnuales * 0.40;
  const topeUVT1340 = 1340 * uvt;
  const beneficiosAplicados = Math.min(deducciones + rentaExentaTotal, tope40, topeUVT1340);

  const rentaLiquidaGravable = Math.max(0, safeProfile.ingresosBrutosAnuales - beneficiosAplicados);
  const rentaLiquidaGravableUVT = rentaLiquidaGravable / uvt;

  let impuestoAnual = 0;
  for (const bracket of TAX_BRACKETS_2026) {
    if (rentaLiquidaGravableUVT >= bracket.fromUVT) {
      if (rentaLiquidaGravableUVT <= bracket.toUVT) {
        const exceso = rentaLiquidaGravableUVT - bracket.fromUVT;
        impuestoAnual = (bracket.baseUVT + exceso * bracket.marginalRate) * uvt;
        break;
      }
    }
  }

  impuestoAnual = Math.max(0, impuestoAnual - safeProfile.retencionesPagadas);
  const impuestoMensual = impuestoAnual / 12;

  const tarifaEfectiva = safeProfile.ingresosBrutosAnuales > 0
    ? ((impuestoAnual + safeProfile.retencionesPagadas) / safeProfile.ingresosBrutosAnuales) * 100
    : 0;

  const { obligado, motivos } = calculateObligadoDeclarar(safeProfile, uvt);

  const optimizaciones = generateTaxOptimizations(safeProfile, uvt);

  return {
    ingresosBrutosUVT,
    rentaExentaTotal,
    rentaExentaUVT,
    rentaLiquidaGravable,
    rentaLiquidaGravableUVT,
    impuestoAnual,
    impuestoMensual,
    tarifaEfectiva,
    obligadoDeclarar: obligado,
    motivosDeclaracion: motivos,
    optimizaciones,
  };
}

export function generateTaxOptimizations(
  profile: TaxProfile,
  uvt: number = UVT_2026,
): TaxOptimization[] {
  const opts: TaxOptimization[] = [];

  const maxVoluntarios = profile.ingresosBrutosAnuales * 0.30;
  const topeVoluntarios = 3800 * uvt;
  const limiteVoluntarios = Math.min(maxVoluntarios, topeVoluntarios);
  const espacioVoluntarios = limiteVoluntarios - profile.aportesVoluntariosPension;
  if (espacioVoluntarios > 100000 && profile.ingresosBrutosAnuales > 0) {
    const ahorroPotencial = espacioVoluntarios * 0.30;
    opts.push({
      id: 'aporte-voluntario',
      title: 'Aportes voluntarios a pensión',
      description: `Puedes aportar hasta ${formatCurrency(espacioVoluntarios, 'COP')} adicionales a fondos voluntarios de pensión para reducir tu renta gravable.`,
      potentialSavings: ahorroPotencial,
      actionRequired: 'Contacta a tu fondo de pensiones o crea un fondo voluntario',
    });
  }

  const maxAFC = profile.ingresosBrutosAnuales * 0.30;
  const topeAFC = 3800 * uvt;
  const limiteAFC = Math.min(maxAFC, topeAFC);
  const espacioAFC = limiteAFC - profile.aportesAFC;
  if (espacioAFC > 100000 && profile.ingresosBrutosAnuales > 0) {
    const ahorroPotencial = espacioAFC * 0.28;
    opts.push({
      id: 'aporte-afc',
      title: 'Aportes AFC (Ahorro Fomento Construcción)',
      description: `Puedes aportar hasta ${formatCurrency(espacioAFC, 'COP')} a cuentas AFC para adquisición de vivienda con beneficio tributario.`,
      potentialSavings: ahorroPotencial,
      actionRequired: 'Abre una cuenta AFC en tu banco',
    });
  }

  const maxIntereses = 100 * uvt;
  if (profile.interesesVivienda === 0) {
    opts.push({
      id: 'intereses-vivienda',
      title: 'Intereses de crédito hipotecario',
      description: `Los intereses de crédito de vivienda son deducibles hasta ${formatCurrency(maxIntereses, 'COP')} (100 UVT).`,
      potentialSavings: maxIntereses * 0.25,
      actionRequired: 'Solicita el certificado de intereses a tu banco',
    });
  }

  if (profile.medicinaPrepagada === 0) {
    const maxPrepagada = 16 * uvt;
    opts.push({
      id: 'medicina-prepagada',
      title: 'Medicina prepagada',
      description: `Puedes deducir hasta ${formatCurrency(maxPrepagada, 'COP')} (16 UVT) en planes de medicina prepagada.`,
      potentialSavings: maxPrepagada * 0.20,
      actionRequired: 'Solicita certificado a tu entidad de medicina prepagada',
    });
  }

  return opts;
}
