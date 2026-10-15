import { useState } from 'react'
import { formatMoney } from '../../format'
import type { CategoryTotal } from '../../types'
import { foldCategories } from './foldCategories'

const share = (value: string, sum: number) => (sum > 0 ? Math.round((Number(value) / sum) * 100) : 0)

interface Props {
  categories: CategoryTotal[]
  /** Chamado ao tocar numa categoria (para abrir os lançamentos). */
  onSelect: (category: CategoryTotal) => void
}

export function CategoryBars({ categories, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false)
  if (categories.length === 0) return <p className="muted center">Nenhum gasto neste mês.</p>
  const rows = expanded ? categories : foldCategories(categories)
  const sum = categories.reduce((a, c) => a + Number(c.total), 0)
  const max = Math.max(...rows.map((r) => Number(r.total)))
  const folded = !expanded && rows.length < categories.length
  return (
    <div>
      <ul className="bars" aria-label="Gastos por categoria">
        {rows.map((c) => {
          const isOther = folded && c.id === null && c.name === 'Outras'
          const body = (
            <>
              <span className="bar-label">
                <span>{c.name}</span>
                <span className="amount">
                  {formatMoney(c.total)} <span className="muted small">· {share(c.total, sum)}%</span>
                </span>
              </span>
              <span className="bar-track" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${(Number(c.total) / max) * 100}%` }} />
              </span>
            </>
          )
          return (
            <li key={c.name}>
              {isOther ? (
                // "Outras" junta várias categorias: em vez de abrir uma lista só, expande todas
                <button type="button" className="bar-row" onClick={() => setExpanded(true)} aria-label={`${c.name}: mostrar todas as categorias`}>
                  {body}
                </button>
              ) : (
                <button type="button" className="bar-row" onClick={() => onSelect(c)} aria-label={`${c.name}, ${formatMoney(c.total)}. Ver lançamentos`}>
                  {body}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {expanded && categories.length > 7 && (
        <button type="button" className="link-btn" onClick={() => setExpanded(false)}>
          Mostrar menos
        </button>
      )}
    </div>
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
