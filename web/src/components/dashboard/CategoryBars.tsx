import { formatMoney } from '../../format'
import { foldCategories } from './foldCategories'
import type { CategoryTotal } from '../../types'


const share = (value: string, sum: number) => (sum > 0 ? Math.round((Number(value) / sum) * 100) : 0)

export function CategoryBars({ categories }: { categories: CategoryTotal[] }) {
  if (categories.length === 0) return <p className="muted center">Nenhum gasto neste mês.</p>
  const rows = foldCategories(categories)
  const sum = categories.reduce((a, c) => a + Number(c.total), 0)
  const max = Math.max(...rows.map((r) => Number(r.total)))
  return (
    <ul className="bars" aria-label="Gastos por categoria">
      {rows.map((c) => (
        <li key={c.name}>
          <div className="bar-label">
            <span>{c.name}</span>
            <span className="amount">
              {formatMoney(c.total)} <span className="muted small">· {share(c.total, sum)}%</span>
            </span>
          </div>
          <div className="bar-track" aria-hidden="true">
            <div className="bar-fill" style={{ width: `${(Number(c.total) / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function CategoryTable({ categories }: { categories: CategoryTotal[] }) {
  const sum = categories.reduce((a, c) => a + Number(c.total), 0)
  if (categories.length === 0) return <p className="muted center">Nenhum gasto neste mês.</p>
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Categoria</th>
            <th scope="col" className="num">Total</th>
            <th scope="col" className="num">%</th>
            <th scope="col" className="num">Lançamentos</th>
          </tr>
        </thead>
        <tbody>
          {categories.map((c) => (
            <tr key={c.name}>
              <th scope="row">{c.name}</th>
              <td className="num">{formatMoney(c.total)}</td>
              <td className="num">{share(c.total, sum)}%</td>
              <td className="num">{c.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
