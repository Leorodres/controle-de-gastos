import { useState, type ReactNode } from 'react'

interface Props {
  className?: string
  title: string
  subtitle?: string
  chart: ReactNode
  table: ReactNode // o mesmo dado em tabela: para leitor de tela, cópia e para quem prefere números
}

/** Cartão de gráfico: título, alternância gráfico/tabela e o conteúdo. */
export function ChartCard({ className = '', title, subtitle, chart, table }: Props) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className={`card chart-card ${className}`} aria-label={title}>
      <div className="chart-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="muted small">{subtitle}</p>}
        </div>
        <button type="button" className="btn btn-small" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
          {asTable ? 'Ver gráfico' : 'Ver tabela'}
        </button>
      </div>
      {asTable ? table : chart}
    </section>
  )
}
