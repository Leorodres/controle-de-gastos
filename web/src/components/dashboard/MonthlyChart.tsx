import { useState } from 'react'
import { niceScale } from '../../chartScale'
import { formatMoney, formatMoneyCompact, formatMonthShort, monthAbbr } from '../../format'
import { useElementWidth } from '../../hooks/useElementWidth'
import type { MonthTotals } from '../../types'

const M = { top: 10, right: 6, bottom: 24, left: 56 }
const GAP = 2 // vão entre as duas barras do mesmo mês
const R = 4 // canto arredondado só na ponta dos dados
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Barra que sai da linha de base e tem os dois cantos de cima arredondados. */
function barPath(x: number, base: number, h: number, w: number): string {
  if (h <= 0) return ''
  const r = Math.min(R, h, w / 2)
  return `M${x},${base} V${base - h + r} a${r},${r} 0 0 1 ${r},${-r} h${w - 2 * r} a${r},${r} 0 0 1 ${r},${r} V${base} Z`
}

interface Props {
  months: MonthTotals[]
  selected: string
  onSelect: (month: string) => void
  /** Só o dono tem entradas; para os outros o gráfico mostra apenas as saídas. */
  showIncome: boolean
}

export function MonthlyChart({ months, selected, onSelect, showIncome }: Props) {
  const [active, setActive] = useState<string | null>(null)
  const [wrapRef, measured] = useElementWidth<HTMLDivElement>()
  // O desenho usa a largura real do espaço disponível (1 unidade = 1 px), então texto e barras
  // mantêm o tamanho no computador e no celular; só o espaço entre as colunas muda.
  const W = clamp(measured || 340, 280, 1100)
  const H = Math.round(clamp(W * 0.38, 200, 300))
  const plotW = W - M.left - M.right
  const plotH = H - M.top - M.bottom
  const slot = plotW / months.length
  const barW = showIncome ? clamp(Math.floor((slot * 0.7 - GAP) / 2), 9, 24) : clamp(Math.floor(slot * 0.5), 9, 24)

  const max = Math.max(0, ...months.flatMap((m) => [showIncome ? Number(m.income) : 0, Number(m.expense)]))
  const { top, ticks } = niceScale(max)
  const y = (v: number) => M.top + plotH - (v / top) * plotH
  const base = M.top + plotH
  const tip = months.find((m) => m.month === active)
  const tipLeft = tip ? M.left + slot * (months.indexOf(tip) + 0.5) : 0

  return (
    <div className="chart">
      <ul className="legend" aria-label="Legenda">
        {showIncome && <li><span className="swatch swatch-in" aria-hidden="true" /> Entradas</li>}
        <li><span className="swatch swatch-out" aria-hidden="true" /> Saídas</li>
      </ul>

      <div className="chart-wrap" ref={wrapRef}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="group" aria-label={showIncome ? 'Entradas e saídas por mês' : 'Saídas por mês'} className="chart-svg">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'grid'} />
              <text x={M.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
                {formatMoneyCompact(t)}
              </text>
            </g>
          ))}

          {months.map((m, i) => {
            const groupW = showIncome ? 2 * barW + GAP : barW
            const x0 = M.left + slot * i + (slot - groupW) / 2
            const isSel = m.month === selected
            const label = showIncome
              ? `${formatMonthShort(m.month)}: entradas ${formatMoney(m.income)}, saídas ${formatMoney(m.expense)}. Abrir este mês`
              : `${formatMonthShort(m.month)}: saídas ${formatMoney(m.expense)}. Abrir este mês`
            return (
              <g
                key={m.month}
                role="button"
                tabIndex={0}
                aria-label={label}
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
                <rect x={M.left + slot * i} y={M.top} width={slot} height={plotH + M.bottom} className={isSel ? 'sel-bg sel-on' : 'sel-bg'} />
                {showIncome && <path d={barPath(x0, base, base - y(Number(m.income)), barW)} className="bar-in" />}
                <path d={barPath(showIncome ? x0 + barW + GAP : x0, base, base - y(Number(m.expense)), barW)} className="bar-out" />
                <text x={M.left + slot * (i + 0.5)} y={H - 8} textAnchor="middle" className={isSel ? 'xlabel xlabel-on' : 'xlabel'}>
                  {monthAbbr(m.month)}
                </text>
              </g>
            )
          })}
        </svg>

        {tip && (
          <div className="tooltip" role="status" style={{ left: `${clamp((tipLeft / W) * 100, 15, 85)}%` }}>
            <strong>{formatMonthShort(tip.month)}</strong>
            {showIncome && <span><span className="swatch swatch-in" aria-hidden="true" /> Entradas {formatMoney(tip.income)}</span>}
            <span><span className="swatch swatch-out" aria-hidden="true" /> Saídas {formatMoney(tip.expense)}</span>
          </div>
        )}
      </div>
    </div>
  )
}

export function MonthlyTable({ months, showIncome }: { months: MonthTotals[]; showIncome: boolean }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Mês</th>
            {showIncome && <th scope="col" className="num">Entradas</th>}
            <th scope="col" className="num">Saídas</th>
            {showIncome && <th scope="col" className="num">Saldo</th>}
          </tr>
        </thead>
        <tbody>
          {[...months].reverse().map((m) => (
            <tr key={m.month}>
              <th scope="row">{formatMonthShort(m.month)}</th>
              {showIncome && <td className="num">{formatMoney(m.income)}</td>}
              <td className="num">{formatMoney(m.expense)}</td>
              {showIncome && <td className="num">{formatMoney(Number(m.income) - Number(m.expense))}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
