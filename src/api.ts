const BASE = import.meta.env.VITE_API_URL || '/api';

function getToken(): string | null {
  return localStorage.getItem('auth_token');
}

function authHeaders(): HeadersInit {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: authHeaders(),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

export interface CategorySuggestion {
  category: string;
  score: number;
  all?: { category: string; score: number }[];
  error?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CategoryInsight {
  category: string;
  currentMonth: number;
  previousMonth: number;
  average3Months: number;
  trend: 'up' | 'down' | 'stable';
  changePercent: number;
}

export interface ExpenseInsights {
  insights: CategoryInsight[];
  topInsight: string;
  totalCurrentMonth: number;
  totalPreviousMonth: number;
  predictedNextMonth: number;
}

export interface AntExpenseResult {
  isAntExpense: boolean;
  message: string;
  accumulatedTotal: number;
  frequency: number;
  categoryTotal: number;
}

export const aiApi = {
  suggestCategory: (description: string, categories: string[]) =>
    request<CategorySuggestion>('POST', '/ai/suggest-category', { description, categories }),

  chat: (message: string, history: ChatMessage[]) =>
    request<{ reply: string }>('POST', '/ai/chat', { message, history }),

  getInsights: () =>
    request<ExpenseInsights>('GET', '/ai/expense-insights'),

  detectAntExpense: (expenseId: string) =>
    request<AntExpenseResult>('POST', '/ai/detect-ant-expense', { expenseId }),
};

export interface FinancialTip {
  id: string;
  category: string;
  title: string;
  content: string;
  level: string;
}

export interface TipOfDay {
  tip: FinancialTip;
  contextual_tips: FinancialTip[];
}

export interface PrimaAllocation {
  debt_pct: number;
  savings_pct: number;
  goals_pct: number;
  free_pct: number;
  strategy: 'auto' | 'manual';
  preferred_debt_id?: string | null;
}

export interface PrimaStatus {
  prima_amount: number;
  next_payment_date: string;
  days_until_payment: number;
  semester: string;
  allocation: PrimaAllocation;
}

export interface PrimaRecommendation {
  debt_pct: number;
  savings_pct: number;
  goals_pct: number;
  free_pct: number;
  reason: string;
  details: string[];
}

export const primaApi = {
  getStatus: () =>
    request<PrimaStatus>('GET', '/prima/status'),

  updateAllocation: (alloc: PrimaAllocation) =>
    request<PrimaAllocation>('PUT', '/prima/allocation', alloc),

  getRecommendation: () =>
    request<PrimaRecommendation>('GET', '/prima/recommendation'),
};

export const tipsApi = {
  getTipOfDay: () =>
    request<TipOfDay>('GET', '/tips/tip-of-day'),

  getAll: (category?: string, level?: string) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (level) params.set('level', level);
    const qs = params.toString();
    return request<FinancialTip[]>('GET', `/tips/${qs ? '?' + qs : ''}`);
  },
};
