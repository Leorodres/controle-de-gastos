import { useEffect, useState } from 'react'
import { listTransactions } from '../api'
import { describeError } from '../errors'
import type { Transaction } from '../types'

interface Params {
  from: string
  to: string
  categoryId: number | null // null = "Sem categoria"
  personId: number | null // null = todos
}

/** Gastos de uma categoria num período (até 500, o máximo da API). Usado no modal do painel. */
export function useCategoryTransactions({ from, to, categoryId, personId }: Params) {
  const [state, setState] = useState<{ items: Transaction[]; total: number; error: string | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    listTransactions({
      from,
      to,
      kind: 'expense',
      limit: 500,
      offset: 0,
      ...(categoryId === null ? { uncategorized: true } : { categoryId }),
      ...(personId !== null ? { personId } : {}),
    })
      .then((page) => !cancelled && setState({ items: page.items, total: page.total, error: null }))
      .catch((err) => !cancelled && setState({ items: [], total: 0, error: describeError(err)[0] ?? 'Erro' }))
    return () => {
      cancelled = true
    }
  }, [from, to, categoryId, personId])

  return state // null = carregando
}
