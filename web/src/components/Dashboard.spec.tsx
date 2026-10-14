import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, vi } from 'vitest'
import { dashboard } from '../test/fixtures'
import { Dashboard } from './Dashboard'
import { foldCategories } from './dashboard/foldCategories'

function mockApi(data = dashboard()) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => data })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('Dashboard', () => {
  it('mostra o gasto do mês, a variação e as entradas/saldo', async () => {
    const fetchMock = mockApi()
    render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
    expect(await screen.findByText(/R\$\s1\.334,03/, { selector: '.hero-figure' })).toBeInTheDocument()
    expect(screen.getByText(/▲ 1,1% a mais que agosto/)).toBeInTheDocument()
    expect(screen.getByText('Saldo')).toBeInTheDocument()
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/reports/dashboard?month=2026-09')
  })

  it('variação negativa e sem base de comparação', async () => {
    mockApi(dashboard({ summary: { ...dashboard().summary, expenseChangePct: -13.3 } }))
    const { unmount } = render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
    expect(await screen.findByText(/▼ 13,3% a menos que agosto/)).toBeInTheDocument()
    unmount()
    mockApi(dashboard({ summary: { ...dashboard().summary, expenseChangePct: null } }))
    render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
    expect(await screen.findByText(/Sem gastos em agosto para comparar/)).toBeInTheDocument()
  })

  it('navega entre meses; "próximo" fica desligado no mês atual', async () => {
    mockApi()
    const onMonthChange = vi.fn()
    render(<Dashboard month="2026-09" onMonthChange={onMonthChange} refreshKey={0} />)
    await screen.findByText('Entradas e saídas')
    await userEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(onMonthChange).toHaveBeenCalledWith('2026-08')
  })

  it('próximo mês desligado quando o mês é o de hoje', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-15T12:00:00') })
    mockApi()
    render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
    await screen.findByText('Entradas e saídas')
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeDisabled()
    vi.useRealTimers()
  })

  it('tocar em um mês do gráfico abre aquele mês', async () => {
    mockApi()
    const onMonthChange = vi.fn()
    render(<Dashboard month="2026-09" onMonthChange={onMonthChange} refreshKey={0} />)
    await userEvent.click(await screen.findByRole('button', { name: /ago\/2026: entradas R\$\s5\.000,00, saídas R\$\s1\.319,94/ }))
    expect(onMonthChange).toHaveBeenCalledWith('2026-08')
  })

  it('o gráfico tem uma versão em tabela', async () => {
    mockApi()
    render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
    const card = (await screen.findByText('Entradas e saídas')).closest('section')!
    await userEvent.click(within(card).getByRole('button', { name: 'Ver tabela' }))
    const table = within(card).getByRole('table')
    expect(within(table).getByRole('rowheader', { name: 'set/2026' })).toBeInTheDocument()
    expect(within(table).getAllByRole('row')).toHaveLength(4) // cabeçalho + 3 meses
  })

  it('categorias com percentual; cartão com "Em dia" e "Falta"', async () => {
    mockApi()
    render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
    const cats = await screen.findByRole('list', { name: 'Gastos por categoria' })
    expect(within(cats).getByText('Uber')).toBeInTheDocument()
    expect(within(cats).getByText(/70%/)).toBeInTheDocument() // 597,47 de 854,21
    const card = screen.getByRole('region', { name: 'Cartão de crédito no mês' })
    expect(within(card).getByText('Leonardo (você)')).toBeInTheDocument()
    expect(within(card).getByText(/Em dia/)).toBeInTheDocument()
    expect(within(card).getByText('1.334,03', { selector: 'td:last-child' })).toBeInTheDocument()
  })

  it('saldo acumulado e parcelas em aberto', async () => {
    mockApi()
    render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
    const bal = await screen.findByRole('region', { name: 'Saldo acumulado' })
    expect(within(bal).getByText(/R\$\s60,00/)).toBeInTheDocument()
    const inst = screen.getByRole('region', { name: 'Parcelas em aberto' })
    expect(within(inst).getByText(/6\/10/)).toBeInTheDocument()
    expect(within(inst).getByText(/termina em jan\/2027/)).toBeInTheDocument()
    expect(within(inst).getByText(/faltam 4/)).toBeInTheDocument()
  })

  it('mês vazio: mensagens em vez de tabelas vazias', async () => {
    mockApi(dashboard({ categories: [], card: [], balances: [], installments: [] }))
    render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
    expect(await screen.findByText('Nenhum gasto neste mês.')).toBeInTheDocument()
    expect(screen.getByText('Nenhum gasto no crédito neste mês.')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma parcela em aberto.')).toBeInTheDocument()
  })

  it('erro da API aparece como alerta', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'internal', message: 'erro interno' }) }))
    render(<Dashboard month="2026-09" onMonthChange={() => {}} refreshKey={0} />)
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
