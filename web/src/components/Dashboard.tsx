import { useState } from 'react'
import { currentMonth, formatMoney, formatMonth, monthName, monthRange, shiftMonth } from '../format'
import { useDashboard } from '../hooks/useDashboard'
import type { CategoryTotal, Dashboard as DashboardData, Person } from '../types'
import { CardTable, InstallmentsCard, TopExpenses } from './dashboard/CardSection'
import { CategoryBars, CategoryTable } from './dashboard/CategoryBars'
import { CategoryModal } from './dashboard/CategoryModal'
import { ChartCard } from './dashboard/ChartCard'
import { MonthlyChart, MonthlyTable } from './dashboard/MonthlyChart'

interface Props {
  month: string
  onMonthChange: (month: string) => void
  /** "" = o dono (padrão), "all" = todos, ou o id da pessoa. */
  person: string
  onPersonChange: (person: string) => void
  people: Person[]
  refreshKey: number
}

function Toolbar({ month, first, onMonth, person, onPerson, people }: {
  month: string
  first: string | null
  onMonth: (m: string) => void
  person: string
  onPerson: (p: string) => void
  people: Person[]
}) {
  const now = currentMonth()
  const owner = people.find((p) => p.isOwner)
  return (
    <div className="dash-toolbar">
      <div className="month-picker">
        <button type="button" className="btn btn-icon" aria-label="Mês anterior" disabled={first !== null && month <= first} onClick={() => onMonth(shiftMonth(month, -1))}>
          ‹
        </button>
        <strong aria-live="polite">{formatMonth(month)}</strong>
        <button type="button" className="btn btn-icon" aria-label="Próximo mês" disabled={month >= now} onClick={() => onMonth(shiftMonth(month, 1))}>
          ›
        </button>
      </div>
      <label className="person-picker">
        <span className="muted small">Gastos de</span>
        <select value={person} onChange={(e) => onPerson(e.target.value)}>
          <option value="">{owner ? `${owner.name} (você)` : 'Você'}</option>
          {people.filter((p) => !p.isOwner).map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
          <option value="all">Todos juntos</option>
        </select>
      </label>
    </div>
  )
}

function Hero({ data, className }: { data: DashboardData; className: string }) {
  const { summary, month, scope } = data
  const change = summary.expenseChangePct
  const prev = monthName(shiftMonth(month, -1))
  const hasIncome = scope.isOwner // só o dono tem entradas; saldo para os outros não faria sentido
  const title = scope.kind === 'all' ? 'Gastos de todos' : scope.isOwner ? 'Seus gastos' : `Gastos de ${scope.name}`
  return (
    <section className={`card hero ${className}`} aria-label="Resumo do mês">
      <p className="muted small">{title} em {monthName(month)}</p>
      <p className="hero-figure">{formatMoney(summary.expense)}</p>
      <p className="muted small">
        {change === null
          ? `Sem gastos em ${prev} para comparar`
          : change === 0
            ? `Igual a ${prev}`
            : `${change > 0 ? '▲' : '▼'} ${Math.abs(change).toLocaleString('pt-BR')}% ${change > 0 ? 'a mais' : 'a menos'} que ${prev} (${formatMoney(summary.previousExpense)})`}
      </p>
      <dl className="stats">
        {hasIncome && (
          <>
            <div>
              <dt className="muted small">Entradas</dt>
              <dd className="amount">{formatMoney(summary.income)}</dd>
            </div>
            <div>
              <dt className="muted small">Saldo</dt>
              <dd className="amount">{formatMoney(summary.balance)}</dd>
            </div>
          </>
        )}
        <div>
          <dt className="muted small">Gastos fixos</dt>
          <dd className="amount">{formatMoney(summary.fixedExpense)}</dd>
        </div>
        {!hasIncome && (
          <div>
            <dt className="muted small">Lançamentos</dt>
            <dd className="amount">{summary.expenseCount}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}

export function Dashboard({ month, onMonthChange, person, onPersonChange, people, refreshKey }: Props) {
  const { data, loading, error } = useDashboard(month, person, refreshKey)
  const [openCategory, setOpenCategory] = useState<CategoryTotal | null>(null)

  return (
    <div className="dashboard">
      <Toolbar month={month} first={data?.range.first ?? null} onMonth={onMonthChange} person={person} onPerson={onPersonChange} people={people} />

      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}

      {!data && !error && <p className="muted center">Carregando…</p>}

      {data && (
        // enquanto o painel novo carrega, o anterior fica esmaecido em vez de sumir
        <div className={loading ? 'dash-body is-stale' : 'dash-body'} aria-busy={loading}>
          <Hero data={data} className="span-4" />
          <ChartCard
            className="span-8"
            title={data.scope.isOwner ? 'Entradas e saídas' : 'Saídas por mês'}
            subtitle="Últimos 12 meses. Clique em um mês para abrir."
            chart={<MonthlyChart months={data.months} selected={data.month} onSelect={onMonthChange} showIncome={data.scope.isOwner} />}
            table={<MonthlyTable months={data.months} showIncome={data.scope.isOwner} />}
          />
          <ChartCard
            className="span-6"
            title="Gastos por categoria"
            subtitle={`${data.scope.kind === 'all' ? 'Gastos de todos' : data.scope.isOwner ? 'Seus gastos' : `Gastos de ${data.scope.name}`} em ${monthName(data.month)}. Clique numa categoria para ver os lançamentos.`}
            chart={<CategoryBars categories={data.categories} onSelect={setOpenCategory} />}
            table={<CategoryTable categories={data.categories} />}
          />
          <CardTable className="span-6" rows={data.card.rows} totals={data.card.totals} month={data.month} />
          <TopExpenses className="span-6" items={data.topExpenses} showPerson={data.scope.kind === 'all'} />
          <InstallmentsCard className="span-6" items={data.installments} />
        </div>
      )}

      {data && openCategory && (
        <CategoryModal
          category={openCategory}
          month={data.month}
          {...monthRange(data.month)}
          scope={data.scope}
          onClose={() => setOpenCategory(null)}
        />
      )}
    </div>
  )
}
