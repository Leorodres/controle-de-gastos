import type { Category, Dashboard, Person, Suggestion, Transaction } from '../types'

export const people: Person[] = [
  { id: 1, name: 'Leonardo', isOwner: true },
  { id: 2, name: 'Beatriz', isOwner: false },
]

export const categories: Category[] = [
  { id: 6, name: 'Uber', uses: 25 },
  { id: 1, name: 'Lanche', uses: 20 },
  { id: 2, name: 'Rolê', uses: 15 },
]

export function suggestion(over: Partial<Suggestion> = {}): Suggestion {
  return {
    match: 'exact',
    nameNormalized: 'uber',
    name: 'Uber',
    uses: 12,
    lastUsedOn: '2026-09-30',
    lastAmount: '21.50',
    fill: { kind: 'expense', paymentMethod: 'credit', isFixed: false, categoryId: 6, personId: 1 },
    categories: [{ id: 6, name: 'Uber', uses: 11 }, { id: 1, name: 'Lanche', uses: 1 }],
    confidence: 0.92,
    ...over,
  }
}

export function transaction(over: Partial<Transaction> = {}): Transaction {
  return {
    id: 10,
    occurredOn: '2026-10-08',
    name: 'Spotify',
    description: 'pagamento da Leh',
    amount: '21.90',
    kind: 'expense',
    paymentMethod: 'credit',
    isFixed: true,
    category: { id: 6, name: 'Assinatura' },
    person: { id: 1, name: 'Leonardo' },
    installment: null,
    source: 'manual',
    sourceRef: null,
    ...over,
  }
}

export function dashboard(over: Partial<Dashboard> = {}): Dashboard {
  return {
    month: '2026-09',
    scope: { kind: 'person', personId: 1, name: 'Leonardo', isOwner: true },
    range: { first: '2024-11', last: '2026-09' },
    summary: { income: '3000.00', expense: '1334.03', balance: '1665.97', fixedExpense: '24.00', expenseCount: 12, previousExpense: '1319.94', expenseChangePct: 1.1 },
    months: [
      { month: '2026-07', income: '5000.00', expense: '1113.39' },
      { month: '2026-08', income: '5000.00', expense: '1319.94' },
      { month: '2026-09', income: '3000.00', expense: '1334.03' },
    ],
    categories: [
      { id: 6, name: 'Uber', total: '597.47', count: 9 },
      { id: 2, name: 'Rolê', total: '256.74', count: 1 },
    ],
    card: {
      rows: [
        { personId: 3, name: 'Beatriz', isOwner: false, spent: '876.15', paid: '876.46', shortfall: '0.00' },
        { personId: 1, name: 'Leonardo', isOwner: true, spent: '1334.03', paid: '0.00', shortfall: '1334.03' },
      ],
      totals: { spent: '2210.18', paid: '876.46', shortfall: '1333.72' },
    },
    topExpenses: [
      { id: 1, name: 'Uber', occurredOn: '2026-09-02', amount: '100.10', category: 'Uber', person: 'Leonardo', installment: null },
      { id: 2, name: 'Colchao', occurredOn: '2026-09-15', amount: '100.00', category: null, person: 'Leonardo', installment: { no: 3, total: 4 } },
    ],
    installments: [
      { name: 'placa bea', person: 'Beatriz', installmentAmount: '198.07', lastPaid: 6, total: 10, remaining: 4, remainingAmount: '792.28', endsOn: '2027-01' },
    ],
    ...over,
  }
}
