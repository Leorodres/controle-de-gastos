import type { PaymentMethod, TxKind } from './types'

export const KIND_LABEL: Record<TxKind, string> = {
  expense: 'Gasto',
  income: 'Entrada',
  reimbursement: 'Repasse recebido',
  card_payment: 'Pagamento de fatura',
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  credit: 'Crédito',
  debit: 'Débito',
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** "13.07" ou 13.07 -> "R$ 13,07" */
export function formatMoney(amount: string | number): string {
  return brl.format(Number(amount))
}

/** "2026-10-08" -> "08/10/2026" (sem usar Date, para não sofrer com fuso horário) */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** Data de hoje no fuso do aparelho, no formato AAAA-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** "13.07" -> "13,07": como o valor aparece nos campos de texto. */
export const toInputAmount = (amount: string): string => amount.replace('.', ',')

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "2026-09" -> "setembro de 2026" */
export function formatMonth(month: string): string {
  const [y, m] = month.split('-')
  return `${MONTHS[Number(m) - 1]} de ${y}`
}

/** "2026-09" -> "set" */
export const monthAbbr = (month: string): string => MONTHS[Number(month.split('-')[1]) - 1]!.slice(0, 3)

/** "2026-09" -> "set/2026" */
export const formatMonthShort = (month: string): string => `${monthAbbr(month)}/${month.split('-')[0]}`

/** "2026-09" -> "setembro" (só o nome, para frases como "vs agosto") */
export const monthName = (month: string): string => MONTHS[Number(month.split('-')[1]) - 1]!

/** Soma (ou subtrai) meses a um AAAA-MM. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const index = y * 12 + (m - 1) + delta
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

/** Mês de hoje (AAAA-MM) no fuso do aparelho. */
export const currentMonth = (now: Date = new Date()): string => todayIso(now).slice(0, 7)

/** 1234.5 -> "R$ 1,2 mil"; usado nos eixos dos gráficos, onde o valor exato não importa. */
export function formatMoneyCompact(value: number): string {
  if (value === 0) return 'R$ 0'
  if (Math.abs(value) >= 1000) return `R$ ${(value / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
  return `R$ ${value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}

const plain = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** "1334.03" -> "1.334,03" (sem o R$, para tabelas estreitas em que a coluna já diz que é dinheiro) */
export const formatPlain = (amount: string | number): string => plain.format(Number(amount))

/** Primeiro e último dia do mês ("2026-09" -> 2026-09-01 e 2026-09-30). */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const last = new Date(y, m, 0).getDate() // dia 0 do mês seguinte = último dia deste
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }
}
