import { useState } from 'react'
import { niceScale } from '../../chartScale'
import { formatMoney, formatMoneyCompact, formatMonthShort, monthAbbr } from '../../format'
import type { MonthTotals } from '../../types'

// Geometria do SVG (unidades do viewBox; o desenho escala com a largura da tela).
const W = 340
const H = 200
const M = { top: 10, right: 6, bottom: 24, left: 52 }
const PLOT_W = W - M.left - M.right
const PLOT_H = H - M.top - M.bottom
const BAR_W = 9 // barras finas (≤ 24)
const GAP = 2 // vão entre as duas barras do mesmo mês
const R = 4 // canto arredondado só na ponta dos dados

/** Barra que sai da linha de base e tem os dois cantos de cima arredondados. */
function barPath(x: number, base: number, h: number): string {
  if (h <= 0) return ''
  const r = Math.min(R, h, BAR_W / 2)
  return `M${x},${base} V${base - h + r} a${r},${r} 0 0 1 ${r},${-r} h${BAR_W - 2 * r} a${r},${r} 0 0 1 ${r},${r} V${base} Z`
}

interface Props {
  months: MonthTotals[]
  selected: string
  onSelect: (month: string) => void
}

export function MonthlyChart({ months, selected, onSelect }: Props) {
  const [active, setActive] = useState<string | null>(null)
  const max = Math.max(0, ...months.flatMap((m) => [Number(m.income), Number(m.expense)]))
  const { top, ticks } = niceScale(max)
  const y = (v: number) => M.top + PLOT_H - (v / top) * PLOT_H
  const base = M.top + PLOT_H
  const slot = PLOT_W / months.length
  const tip = months.find((m) => m.month === active)
  const tipLeft = tip ? M.left + slot * (months.indexOf(tip) + 0.5) : 0

  return (
    <div className="chart">
      <ul className="legend" aria-label="Legenda">
        <li><span className="swatch swatch-in" aria-hidden="true" /> Entradas</li>
        <li><span className="swatch swatch-out" aria-hidden="true" /> Saídas</li>
      </ul>

      <div className="chart-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Entradas e saídas por mês" className="chart-svg">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'grid'} />
              <text x={M.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
                {formatMoneyCompact(t)}
              </text>
            </g>
          ))}

          {months.map((m, i) => {
            const x0 = M.left + slot * i + (slot - (2 * BAR_W + GAP)) / 2
            const isSel = m.month === selected
            return (
              <g
                key={m.month}
                role="button"
                tabIndex={0}
                aria-label={`${formatMonthShort(m.month)}: entradas ${formatMoney(m.income)}, saídas ${formatMoney(m.expense)}. Abrir este mês`}
                aria-current={isSel ? 'true' : undefined}
                className="month-hit"
                onClick={() => {
                  setActive(m.month)
                  onSelect(m.month)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(m.month)
                  }
                }}
                onMouseEnter={() => setActive(m.month)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(m.month)}
                onBlur={() => setActive(null)}
              >
                {/* área de toque maior que a barra */}
                <rect x={M.left + slot * i} y={M.top} width={slot} height={PLOT_H + M.bottom} className={isSel ? 'sel-bg sel-on' : 'sel-bg'} />
                <path d={barPath(x0, base, base - y(Number(m.income)))} className="bar-in" />
                <path d={barPath(x0 + BAR_W + GAP, base, base - y(Number(m.expense)))} className="bar-out" />
                <text x={M.left + slot * (i + 0.5)} y={H - 8} textAnchor="middle" className={isSel ? 'xlabel xlabel-on' : 'xlabel'}>
                  {monthAbbr(m.month)}
                </text>
              </g>
            )
          })}
        </svg>

        {tip && (
          <div
            className="tooltip"
            role="status"
            style={{ left: `${Math.min(80, Math.max(20, (tipLeft / W) * 100))}%` }}
          >
            <strong>{formatMonthShort(tip.month)}</strong>
            <span><span className="swatch swatch-in" aria-hidden="true" /> Entradas {formatMoney(tip.income)}</span>
            <span><span className="swatch swatch-out" aria-hidden="true" /> Saídas {formatMoney(tip.expense)}</span>
          </div>
        )}
      </div>
    </div>
  )
}

export function MonthlyTable({ months }: { months: MonthTotals[] }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Mês</th>
            <th scope="col" className="num">Entradas</th>
            <th scope="col" className="num">Saídas</th>
            <th scope="col" className="num">Saldo</th>
          </tr>
        </thead>
        <tbody>
          {[...months].reverse().map((m) => (
            <tr key={m.month}>
              <th scope="row">{formatMonthShort(m.month)}</th>
              <td className="num">{formatMoney(m.income)}</td>
              <td className="num">{formatMoney(m.expense)}</td>
              <td className="num">{formatMoney(Number(m.income) - Number(m.expense))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
