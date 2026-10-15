import { formatDate, formatMoney, formatMonthShort, formatPlain } from '../../format'
import type { CardRow, CardTotals, OpenInstallment, TopExpense } from '../../types'

/** Cartão de crédito do mês por pessoa (aba "Dash Mês" da planilha), com o total de todo mundo. */
export function CardTable({ rows, totals, month, className = '' }: { rows: CardRow[]; totals: CardTotals; month: string; className?: string }) {
  return (
    <section className={`card ${className}`} aria-label="Cartão de crédito no mês">
      <div>
        <h2>Cartão de crédito</h2>
        <p className="muted small">Gasto x pago em {formatMonthShort(month)}, de todo mundo, em reais. Use o total para conferir com a fatura.</p>
      </div>
      {rows.length === 0 ? (
        <p className="muted center">Nenhum gasto no crédito neste mês.</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table compact">
            <thead>
              <tr>
                <th scope="col">Pessoa</th>
                <th scope="col" className="num">Gastou</th>
                <th scope="col" className="num">Pagou</th>
                <th scope="col" className="num">Falta</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.personId ?? 'sem-pessoa'}>
                  <th scope="row">{r.isOwner ? `${r.name} (você)` : r.name}</th>
                  <td className="num">{formatPlain(r.spent)}</td>
                  <td className="num">{formatPlain(r.paid)}</td>
                  <td className="num">{Number(r.shortfall) > 0 ? formatPlain(r.shortfall) : <span className="muted">✓ Em dia</span>}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td className="num">{formatPlain(totals.spent)}</td>
                <td className="num">{formatPlain(totals.paid)}</td>
                <td className="num">{Number(totals.shortfall) > 0 ? formatPlain(totals.shortfall) : <span className="muted">✓ Em dia</span>}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  )
}

/** Os maiores gastos individuais do mês. */
export function TopExpenses({ items, showPerson, className = '' }: { items: TopExpense[]; showPerson: boolean; className?: string }) {
  return (
    <section className={`card ${className}`} aria-label="Maiores gastos">
      <div>
        <h2>Maiores gastos</h2>
        <p className="muted small">Os lançamentos mais caros do mês (cada parcela conta como um).</p>
      </div>
      {items.length === 0 ? (
        <p className="muted center">Nenhum gasto neste mês.</p>
      ) : (
        <ol className="list">
          {items.map((t) => (
            <li key={t.id} className="line">
              <span className="line-main">
                <span className="item-name">
                  {t.name}
                  {t.installment && <span className="badge">{t.installment.no}/{t.installment.total}</span>}
                </span>
                <span className="muted small">
                  {formatDate(t.occurredOn)} · {t.category ?? 'Sem categoria'}
                  {showPerson && ` · ${t.person ?? 'Assinaturas'}`}
                </span>
              </span>
              <span className="amount">{formatMoney(t.amount)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function InstallmentsCard({ items, className = '' }: { items: OpenInstallment[]; className?: string }) {
  const total = items.reduce((a, i) => a + Math.round(Number(i.remainingAmount) * 100), 0) / 100
  return (
    <section className={`card ${className}`} aria-label="Parcelas em aberto">
      <div>
        <h2>Parcelas em aberto</h2>
        <p className="muted small">
          {items.length > 0
            ? `De todo mundo. Ainda falta cerca de ${formatMoney(total)} em compras parceladas (estimativa: parcelas restantes x valor da última).`
            : 'Compras parceladas que ainda não terminaram.'}
        </p>
      </div>
      {items.length === 0 ? (
        <p className="muted center">Nenhuma parcela em aberto.</p>
      ) : (
        <ul className="list">
          {items.map((i) => (
            <li key={`${i.person}|${i.name}|${i.total}`} className="line">
              <span className="line-main">
                <span className="item-name">{i.name}</span>
                <span className="muted small">
                  {i.person ?? 'Assinaturas'} · {i.lastPaid}/{i.total} · termina em {formatMonthShort(i.endsOn)}
                </span>
              </span>
              <span className="amount">
                {formatMoney(i.remainingAmount)}
                <span className="muted small"> · faltam {i.remaining}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
