import { currentMonth, formatMoney, formatMonth, monthName, shiftMonth } from '../format'
import { useDashboard } from '../hooks/useDashboard'
import type { Dashboard as DashboardData } from '../types'
import { Balances, CardTable, InstallmentsCard } from './dashboard/CardSection'
import { CategoryBars, CategoryTable } from './dashboard/CategoryBars'
import { ChartCard } from './dashboard/ChartCard'
import { MonthlyChart, MonthlyTable } from './dashboard/MonthlyChart'

interface Props {
  month: string
  onMonthChange: (month: string) => void
  refreshKey: number
}

function MonthPicker({ month, first, onChange }: { month: string; first: string | null; onChange: (m: string) => void }) {
  const now = currentMonth()
  return (
    <div className="month-picker">
      <button type="button" className="btn btn-icon" aria-label="Mês anterior" disabled={first !== null && month <= first} onClick={() => onChange(shiftMonth(month, -1))}>
        ‹
      </button>
      <strong aria-live="polite">{formatMonth(month)}</strong>
      <button type="button" className="btn btn-icon" aria-label="Próximo mês" disabled={month >= now} onClick={() => onChange(shiftMonth(month, 1))}>
        ›
      </button>
    </div>
  )
}

function Hero({ data }: { data: DashboardData }) {
  const { summary, month } = data
  const change = summary.expenseChangePct
  const prev = monthName(shiftMonth(month, -1))
  return (
    <section className="card hero" aria-label="Resumo do mês">
      <p className="muted small">Gastos em {monthName(month)}</p>
      <p className="hero-figure">{formatMoney(summary.expense)}</p>
      <p className="muted small">
        {change === null
          ? `Sem gastos em ${prev} para comparar`
          : change === 0
            ? `Igual a ${prev}`
            : `${change > 0 ? '▲' : '▼'} ${Math.abs(change).toLocaleString('pt-BR')}% ${change > 0 ? 'a mais' : 'a menos'} que ${prev} (${formatMoney(summary.previousExpense)})`}
      </p>
      <dl className="stats">
        <div>
          <dt className="muted small">Entradas</dt>
          <dd className="amount">{formatMoney(summary.income)}</dd>
        </div>
        <div>
          <dt className="muted small">Saldo</dt>
          <dd className="amount">{formatMoney(summary.balance)}</dd>
        </div>
        <div>
          <dt className="muted small">Gastos fixos</dt>
          <dd className="amount">{formatMoney(summary.fixedExpense)}</dd>
        </div>
      </dl>
    </section>
  )
}

export function Dashboard({ month, onMonthChange, refreshKey }: Props) {
  const { data, loading, error } = useDashboard(month, refreshKey)

  return (
    <div className="dashboard">
      <MonthPicker month={month} first={data?.range.first ?? null} onChange={onMonthChange} />

      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}

      {!data && !error && <p className="muted center">Carregando…</p>}

      {data && (
        // enquanto o mês novo carrega, o anterior fica esmaecido em vez de sumir
        <div className={loading ? 'dash-body is-stale' : 'dash-body'} aria-busy={loading}>
          <Hero data={data} />
          <ChartCard
            title="Entradas e saídas"
            subtitle="Últimos 12 meses. Toque em um mês para abrir."
            chart={<MonthlyChart months={data.months} selected={data.month} onSelect={onMonthChange} />}
            table={<MonthlyTable months={data.months} />}
          />
          <ChartCard
            title="Gastos por categoria"
            subtitle={`Seus gastos em ${monthName(data.month)}.`}
            chart={<CategoryBars categories={data.categories} />}
            table={<CategoryTable categories={data.categories} />}
          />
          <CardTable rows={data.card} month={data.month} />
          <Balances rows={data.balances} />
          <InstallmentsCard items={data.installments} />
        </div>
      )}
    </div>
  )
}
