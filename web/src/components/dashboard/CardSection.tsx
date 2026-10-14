import { formatMoney, formatMonthShort, formatPlain } from '../../format'
import type { BalanceRow, CardRow, OpenInstallment } from '../../types'

/** Cartão de crédito do mês por pessoa (aba "Dash Mês" da planilha). */
export function CardTable({ rows, month }: { rows: CardRow[]; month: string }) {
  return (
    <section className="card" aria-label="Cartão de crédito no mês">
      <div>
        <h2>Cartão de crédito</h2>
        <p className="muted small">Gasto x pago em {formatMonthShort(month)}, por pessoa, em reais.</p>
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
                  <td className="num">
                    {Number(r.shortfall) > 0 ? formatPlain(r.shortfall) : <span className="muted">✓ Em dia</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/** Quanto cada pessoa ainda deve no acumulado, só de quem não é o dono. */
export function Balances({ rows }: { rows: BalanceRow[] }) {
  return (
    <section className="card" aria-label="Saldo acumulado">
      <div>
        <h2>A receber (acumulado)</h2>
        <p className="muted small">Gastos no seu cartão menos o que já foi repassado, desde o início.</p>
      </div>
      {rows.length === 0 ? (
        <p className="muted center">Nada a receber.</p>
      ) : (
        <ul className="list">
          {rows.map((r) => (
            <li key={r.personId ?? 'sem-pessoa'} className="line">
              <span>
                {r.name}
                <span className="muted small"> · gastou {formatMoney(r.spent)}, repassou {formatMoney(r.paid)}</span>
              </span>
              <span className="amount">{Number(r.balance) > 0 ? formatMoney(r.balance) : <span className="muted">✓ Em dia</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function InstallmentsCard({ items }: { items: OpenInstallment[] }) {
  const total = items.reduce((a, i) => a + Math.round(Number(i.remainingAmount) * 100), 0) / 100
  return (
    <section className="card" aria-label="Parcelas em aberto">
      <div>
        <h2>Parcelas em aberto</h2>
        <p className="muted small">
          {items.length > 0
            ? `Ainda falta cerca de ${formatMoney(total)} em compras parceladas (estimativa: parcelas restantes x valor da última).`
            : 'Compras parceladas que ainda não terminaram.'}
        </p>
      </div>
      {items.length === 0 ? (
        <p className="muted center">Nenhuma parcela em aberto.</p>
      ) : (
        <ul className="list">
          {items.map((i) => (
            <li key={`${i.person}|${i.name}|${i.total}`} className="line">
              <span>
                {i.name}
                <span className="muted small">
                  {' '}· {i.person ?? 'Assinaturas'} · {i.lastPaid}/{i.total} · termina em {formatMonthShort(i.endsOn)}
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
