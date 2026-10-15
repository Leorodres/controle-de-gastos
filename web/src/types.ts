// Tipos que espelham as respostas da API (api/src/transactions etc.).
// Em TypeScript, `interface` descreve o formato de um objeto: só existe na hora de compilar.

export type TxKind = 'income' | 'expense' | 'reimbursement' | 'card_payment'
export type PaymentMethod = 'credit' | 'debit'

export interface Person {
  id: number
  name: string
  isOwner: boolean
}

export interface Category {
  id: number
  name: string
  uses: number
}

export interface Transaction {
  id: number
  occurredOn: string // AAAA-MM-DD
  name: string
  description: string | null
  amount: string // "13.07" (texto, para não perder centavos)
  kind: TxKind
  paymentMethod: PaymentMethod | null
  isFixed: boolean
  category: { id: number; name: string } | null
  person: { id: number; name: string } | null
  installment: { no: number; total: number; groupId: string | null } | null
  source: string
  sourceRef: string | null
}

export interface TransactionPage {
  items: Transaction[]
  total: number
  limit: number
  offset: number
}

/** Um nome já usado, com o que a API sugere para preencher o formulário. */
export interface Suggestion {
  match: 'exact' | 'prefix' | 'contains' | 'similar'
  nameNormalized: string
  name: string
  uses: number
  lastUsedOn: string
  lastAmount: string
  fill: {
    kind: TxKind
    paymentMethod: PaymentMethod | null
    isFixed: boolean
    categoryId: number | null
    personId: number | null
  }
  categories: { id: number; name: string; uses: number }[]
  /** 0 a 1: fatia da categoria mais usada; null se esse nome nunca teve categoria */
  confidence: number | null
}

/** Corpo do POST/PATCH /transactions (campos que o formulário edita). */
export interface TransactionInput {
  occurredOn: string
  name: string
  amount: string
  kind: TxKind
  paymentMethod: PaymentMethod | null
  isFixed: boolean
  categoryId: number | null
  personId: number | null
  description: string | null
}

export interface Installments {
  total: number
  current: number
}

// ---- painel (GET /reports/dashboard) ----
// Valores em dinheiro chegam como texto ("1334.03"), como no resto da API.

export interface MonthTotals {
  month: string // AAAA-MM
  income: string
  expense: string
}

export interface CategoryTotal {
  id: number | null // null = "Sem categoria"
  name: string
  total: string
  count: number
}

export interface CardRow {
  personId: number | null
  name: string // "Assinaturas" = gastos sem pessoa
  isOwner: boolean
  spent: string
  paid: string
  shortfall: string // quanto ainda falta pagar (nunca negativo)
}

export interface CardTotals {
  spent: string
  paid: string
  shortfall: string // gasto total menos pago total (nunca negativo)
}

export interface TopExpense {
  id: number
  name: string
  occurredOn: string
  amount: string
  category: string | null
  person: string | null
  installment: { no: number; total: number | null } | null
}

export interface DashboardScope {
  kind: 'person' | 'all'
  personId: number | null
  name: string
  isOwner: boolean
}

export interface OpenInstallment {
  name: string
  person: string | null
  installmentAmount: string
  lastPaid: number
  total: number
  remaining: number
  remainingAmount: string // estimativa: parcelas que faltam x valor da última
  endsOn: string // AAAA-MM
}

export interface Dashboard {
  month: string
  scope: DashboardScope
  range: { first: string | null; last: string | null }
  summary: {
    income: string
    expense: string
    balance: string
    fixedExpense: string
    expenseCount: number
    previousExpense: string
    expenseChangePct: number | null // null = sem mês anterior para comparar
  }
  months: MonthTotals[]
  categories: CategoryTotal[]
  topExpenses: TopExpense[]
  card: { rows: CardRow[]; totals: CardTotals }
  installments: OpenInstallment[]
}
