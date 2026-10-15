import { formatDate, formatMoney, formatMonth, PAYMENT_LABEL } from '../../format'
import { useCategoryTransactions } from '../../hooks/useCategoryTransactions'
import type { CategoryTotal, DashboardScope } from '../../types'
import { Modal } from '../Modal'

interface Props {
  category: CategoryTotal
  month: string
  from: string
  to: string
  scope: DashboardScope
  onClose: () => void
}

/** Lançamentos de uma categoria no mês, do maior para o menor. */
export function CategoryModal({ category, month, from, to, scope, onClose }: Props) {
  const state = useCategoryTransactions({ from, to, categoryId: category.id, personId: scope.personId })
  const items = state ? [...state.items].sort((a, b) => Number(b.amount) - Number(a.amount) || b.occurredOn.localeCompare(a.occurredOn)) : []
  const total = items.reduce((a, t) => a + Math.round(Number(t.amount) * 100), 0) / 100
  const who = scope.kind === 'all' ? 'todos' : scope.name

  return (
    <Modal title={`${category.name} · ${formatMonth(month)}`} onClose={onClose}>
      {state === null && <p className="muted center">Carregando…</p>}
      {state?.error && <p className="error-box" role="alert">{state.error}</p>}
      {state && !state.error && (
        <>
          <p className="muted small">
            {items.length} {items.length === 1 ? 'lançamento' : 'lançamentos'} de {who} · total <strong className="amount">{formatMoney(total)}</strong>
          </p>
          {state.total > items.length && <p className="muted small">Mostrando {items.length} de {state.total}.</p>}
          <ul className="list modal-list">
            {items.map((t) => (
              <li key={t.id} className="line">
                <span className="line-main">
                  <span className="item-name">
                    {t.name}
                    {t.installment && <span className="badge">{t.installment.no}/{t.installment.total}</span>}
                  </span>
                  {t.description && <span className="muted small item-desc" title={t.description}>{t.description}</span>}
                  <span className="muted small">
                    {formatDate(t.occurredOn)}
                    {t.paymentMethod && ` · ${PAYMENT_LABEL[t.paymentMethod]}`}
                    {scope.kind === 'all' && ` · ${t.person?.name ?? 'Assinaturas'}`}
                  </span>
                </span>
                <span className="amount">{formatMoney(t.amount)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  )
}
