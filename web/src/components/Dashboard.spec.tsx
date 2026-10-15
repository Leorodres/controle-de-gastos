import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, vi } from 'vitest'
import { dashboard, people, transaction } from '../test/fixtures'
import type { Dashboard as DashboardData } from '../types'
import { Dashboard } from './Dashboard'
import { foldCategories } from './dashboard/foldCategories'

/** Responde o painel e a lista de lançamentos (usada pela janela da categoria); guarda as chamadas. */
function mockApi(data: DashboardData = dashboard(), txItems = [transaction()]) {
  const fetchMock = vi.fn(async (url: string) => {
    const body = url.startsWith('/api/transactions') ? { items: txItems, total: txItems.length, limit: 500, offset: 0 } : data
    return { ok: true, status: 200, json: async () => body }
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function Harness({ month = '2026-09', onMonth }: { month?: string; onMonth?: (m: string) => void }) {
  const [person, setPerson] = useState('')
  return <Dashboard month={month} onMonthChange={onMonth ?? (() => {})} person={person} onPersonChange={setPerson} people={people} refreshKey={0} />
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Dashboard', () => {
  it('mostra o gasto do mês, a variação e as entradas/saldo do dono', async () => {
    const fetchMock = mockApi()
    render(<Harness />)
    expect(await screen.findByText(/R\$\s1\.334,03/, { selector: '.hero-figure' })).toBeInTheDocument()
    expect(screen.getByText('Seus gastos em setembro')).toBeInTheDocument()
    expect(screen.getByText(/▲ 1,1% a mais que agosto/)).toBeInTheDocument()
    expect(screen.getByText('Saldo')).toBeInTheDocument()
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/reports/dashboard?month=2026-09')
  })

  it('variação negativa e sem base de comparação', async () => {
    mockApi(dashboard({ summary: { ...dashboard().summary, expenseChangePct: -13.3 } }))
    const { unmount } = render(<Harness />)
    expect(await screen.findByText(/▼ 13,3% a menos que agosto/)).toBeInTheDocument()
    unmount()
    mockApi(dashboard({ summary: { ...dashboard().summary, expenseChangePct: null } }))
    render(<Harness />)
    expect(await screen.findByText(/Sem gastos em agosto para comparar/)).toBeInTheDocument()
  })

  it('escolher outra pessoa pede o painel dela; sem entradas/saldo e com contagem de lançamentos', async () => {
    const fetchMock = mockApi()
    render(<Harness />)
    await screen.findByText('Entradas e saídas')
    mockApi(dashboard({ scope: { kind: 'person', personId: 2, name: 'Beatriz', isOwner: false } }))
    await userEvent.selectOptions(screen.getByLabelText('Gastos de'), 'Beatriz')
    expect(await screen.findByText('Gastos de Beatriz em setembro')).toBeInTheDocument()
    expect(fetchMock.mock.calls.length).toBe(1)
    expect(screen.queryByText('Saldo')).not.toBeInTheDocument()
    expect(screen.getByText('Lançamentos')).toBeInTheDocument()
    expect(screen.getByText('Saídas por mês')).toBeInTheDocument() // só saídas: sem série de entradas
  })

  it('"Todos juntos" pede personId=all', async () => {
    mockApi()
    render(<Harness />)
    await screen.findByText('Entradas e saídas')
    const fetchMock = mockApi(dashboard({ scope: { kind: 'all', personId: null, name: 'Todos', isOwner: false } }))
    await userEvent.selectOptions(screen.getByLabelText('Gastos de'), 'Todos juntos')
    expect(await screen.findByText('Gastos de todos em setembro')).toBeInTheDocument()
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/reports/dashboard?month=2026-09&personId=all')
  })

  it('navega entre meses', async () => {
    mockApi()
    const onMonth = vi.fn()
    render(<Harness onMonth={onMonth} />)
    await screen.findByText('Entradas e saídas')
    await userEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(onMonth).toHaveBeenCalledWith('2026-08')
  })

  it('próximo mês desligado quando o mês é o de hoje', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-15T12:00:00') })
    mockApi()
    render(<Harness />)
    await screen.findByText('Entradas e saídas')
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeDisabled()
  })

  it('tocar em um mês do gráfico abre aquele mês', async () => {
    mockApi()
    const onMonth = vi.fn()
    render(<Harness onMonth={onMonth} />)
    await userEvent.click(await screen.findByRole('button', { name: /ago\/2026: entradas R\$\s5\.000,00, saídas R\$\s1\.319,94/ }))
    expect(onMonth).toHaveBeenCalledWith('2026-08')
  })

  it('o gráfico tem uma versão em tabela', async () => {
    mockApi()
    render(<Harness />)
    const card = (await screen.findByText('Entradas e saídas')).closest('section')!
    await userEvent.click(within(card).getByRole('button', { name: 'Ver tabela' }))
    const table = within(card).getByRole('table')
    expect(within(table).getByRole('rowheader', { name: 'set/2026' })).toBeInTheDocument()
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })

  it('categoria clicável abre a janela com os lançamentos, e Esc fecha', async () => {
    const fetchMock = mockApi(dashboard(), [
      transaction({ id: 1, name: 'Uber', amount: '10.00', description: null, installment: null }),
      transaction({ id: 2, name: 'Uber', amount: '90.10', description: 'aeroporto', installment: null }),
    ])
    render(<Harness />)
    await userEvent.click(await screen.findByRole('button', { name: /^Uber, R\$\s597,47/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Uber · setembro de 2026' })
    expect(await within(dialog).findByText('aeroporto')).toBeInTheDocument()
    expect(within(dialog).getByText(/2 lançamentos/)).toHaveTextContent('R$ 100,10')
    const txCall = fetchMock.mock.calls.map((c) => c[0]).find((u) => u.startsWith('/api/transactions'))!
    expect(txCall).toContain('from=2026-09-01')
    expect(txCall).toContain('to=2026-09-30')
    expect(txCall).toContain('categoryId=6')
    expect(txCall).toContain('personId=1')
    expect(txCall).toContain('kind=expense')
    // mais caro primeiro
    const names = within(dialog).getAllByRole('listitem').map((li) => li.textContent)
    expect(names[0]).toContain('90,10')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('"Sem categoria" busca só os gastos sem categoria; com "Todos" não filtra pessoa', async () => {
    const data = dashboard({
      scope: { kind: 'all', personId: null, name: 'Todos', isOwner: false },
      categories: [{ id: null, name: 'Sem categoria', total: '110.00', count: 2 }],
    })
    const fetchMock = mockApi(data)
    render(<Harness />)
    await userEvent.click(await screen.findByRole('button', { name: /^Sem categoria/ }))
    await screen.findByRole('dialog')
    await waitFor(() => expect(fetchMock.mock.calls.some((c) => c[0].startsWith('/api/transactions'))).toBe(true))
    const txCall = fetchMock.mock.calls.map((c) => c[0]).find((u) => u.startsWith('/api/transactions'))!
    expect(txCall).toContain('uncategorized=true')
    expect(txCall).not.toContain('categoryId')
    expect(txCall).not.toContain('personId')
  })

  it('muitas categorias: o resto fica em "Outras", que expande a lista inteira', async () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, name: `Cat${i + 1}`, total: `${100 - i}.00`, count: 1 }))
    mockApi(dashboard({ categories: many }))
    render(<Harness />)
    await screen.findByText('Gastos por categoria')
    expect(screen.queryByRole('button', { name: /^Cat8/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Outras: mostrar todas/ }))
    expect(screen.getByRole('button', { name: /^Cat9/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar menos' }))
    expect(screen.queryByRole('button', { name: /^Cat9/ })).not.toBeInTheDocument()
  })

  it('cartão mostra todo mundo, a linha de total e "Em dia" / "Falta"', async () => {
    mockApi()
    render(<Harness />)
    const card = await screen.findByRole('region', { name: 'Cartão de crédito no mês' })
    expect(within(card).getByText('Leonardo (você)')).toBeInTheDocument()
    expect(within(card).getAllByText(/Em dia/)).toHaveLength(1)
    const total = within(card).getByRole('row', { name: /Total/ })
    expect(total).toHaveTextContent('2.210,18')
    expect(total).toHaveTextContent('876,46')
    expect(total).toHaveTextContent('1.333,72')
  })

  it('maiores gastos e parcelas em aberto', async () => {
    mockApi()
    render(<Harness />)
    const top = await screen.findByRole('region', { name: 'Maiores gastos' })
    expect(within(top).getByText('3/4')).toBeInTheDocument()
    expect(within(top).getByText(/Sem categoria/)).toBeInTheDocument()
    expect(within(top).queryByText(/Leonardo/)).not.toBeInTheDocument() // pessoa só aparece em "Todos"
    const inst = screen.getByRole('region', { name: 'Parcelas em aberto' })
    expect(within(inst).getByText(/6\/10/)).toBeInTheDocument()
    expect(within(inst).getByText(/termina em jan\/2027/)).toBeInTheDocument()
    expect(within(inst).getByText(/faltam 4/)).toBeInTheDocument()
  })

  it('mês vazio: mensagens em vez de tabelas vazias', async () => {
    mockApi(dashboard({ categories: [], topExpenses: [], card: { rows: [], totals: { spent: '0.00', paid: '0.00', shortfall: '0.00' } }, installments: [] }))
    render(<Harness />)
    await screen.findByText('Nenhum gasto no crédito neste mês.')
    expect(screen.getAllByText('Nenhum gasto neste mês.')).toHaveLength(2) // categorias e maiores gastos
    expect(screen.getByText('Nenhum gasto no crédito neste mês.')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma parcela em aberto.')).toBeInTheDocument()
  })

  it('erro da API aparece como alerta', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'internal', message: 'erro interno' }) }))
    render(<Harness />)
    expect(await screen.findByRole('alert')).toHaveTextContent('erro interno')
  })
})

describe('foldCategories', () => {
  const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i, name: `c${i}`, total: '10.00', count: 1 }))
  it('mantém tudo até 7 categorias', () => expect(foldCategories(mk(7))).toHaveLength(7))
  it('agrupa o resto em "Outras" somando valores e lançamentos', () => {
    const out = foldCategories(mk(10))
    expect(out).toHaveLength(7)
    expect(out[6]).toEqual({ id: null, name: 'Outras', total: '40.00', count: 4 })
  })
})
