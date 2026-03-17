export type Currency = 'COP' | 'USD';

export interface Expense {
  id: string;
  description: string;
  amount: number;
  currency: Currency;
  date: string;
  category: string;
  isObligation: boolean;
  paymentPeriod?: '15' | '30';
}

export interface Debt {
  id: string;
  name: string;
  type?: 'traditional' | 'single_payment' | 'credit_card';
  totalAmount: number;
  paidAmount: number;
  monthlyPayment: number;
  currency: Currency;
  interestRate: number; // annual
  paymentPeriod: '15' | '30';
  isDefaulted?: boolean;
  defaultInterestRate?: number; // monthly
  defaultDate?: string; // YYYY-MM-DD
  defaultPaymentDate?: string; // YYYY-MM-DD
  negotiationDetails?: string;
  creditLimit?: number;
  cutoffDay?: number;
  paymentDueDay?: number;
}

export interface Income {
  firstHalfCOP: number;
  secondHalfCOP: number;
  firstHalfUSD: number;
  secondHalfUSD: number;
  // Gross input (optional)
  grossFirstHalfCOP?: number;
  grossSecondHalfCOP?: number;
  // Deduction rates (%)
  saludPct?: number;      // default 4
  pensionPct?: number;    // default 4
  retencionPct?: number;  // default 0
  useGross?: boolean;     // when true, net = gross × (1 - deducciones)
}

export interface ExtraIncome {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  type: 'prestacional' | 'no_prestacional';
  recurrence: 'once' | 'monthly' | 'semiannual' | 'annual';
  months?: number[];       // [5, 11] = June & Dec
  paymentPeriod?: '15' | '30';
  date?: string;           // YYYY-MM-DD (for 'once')
  description?: string;
}

export interface Settings {
  trm: number;
  projectionMonths: number;
  hideDashboardDetails?: boolean;
  gmfEnabled?: boolean;
  gmfExemptAmount?: number;
}

export interface Savings {
  actualCOP: number;
  actualUSD: number;
  marginPercentage: number;
}

export interface Scenario {
  id: string;
  name: string;
  disabledExpenseIds: string[];
  disabledDebtIds: string[];
  extraIncomeCOP: number;
  extraIncomeUSD: number;
}

export interface CustomCategory {
  id: string;
  name: string;
  iconName: string;
  color: string;
}

export interface PaymentRecord {
  id: string;
  relatedId: string;
  type: 'expense' | 'debt';
  period: string; // e.g. '2026-03-15'
  amount: number;
  status: 'paid' | 'unpaid';
  notes?: string;
}

export interface FinancialGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  priority: 'urgente' | 'importante' | 'deseable';
  category: 'emergencia' | 'vivienda' | 'vehiculo' | 'viaje' | 'educacion' | 'inversion' | 'otro';
  monthlyContribution: number;
  notes?: string;
}

export interface Asset {
  id: string;
  name: string;
  type: 'inmueble' | 'vehiculo' | 'inversion' | 'cesantias_afp' | 'fondo_pension' | 'efectivo' | 'otro';
  value: number;
  currency: Currency;
  acquisitionDate?: string;
  notes?: string;
}

export interface TaxProfile {
  regime: 'asalariado' | 'independiente' | 'pensionado';
  year: number;
  ingresosBrutosAnuales: number;
  retencionesPagadas: number;
  // Deducciones permitidas DIAN
  aportesSaludAnual: number;
  aportesPensionAnual: number;
  interesesVivienda: number;
  dependientes: number;
  medicinaPrepagada: number;
  // Beneficios tributarios
  aportesVoluntariosPension: number;
  aportesAFC: number;
  // Cesantías
  cesantiasRecibidas: number;
  // Datos calculados (opcionales, para persistir cache)
  uvtValue?: number;
}

export interface AppState {
  expenses: Expense[];
  debts: Debt[];
  income: Income;
  settings: Settings;
  savings: Savings;
  scenarios: Scenario[];
  customCategories: CustomCategory[];
  paymentRecords: PaymentRecord[];
  extraIncomes: ExtraIncome[];
  goals: FinancialGoal[];
  assets: Asset[];
  taxProfile: TaxProfile;
}
