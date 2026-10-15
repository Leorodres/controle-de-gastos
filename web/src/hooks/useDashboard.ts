import { useEffect, useState } from 'react'
import { getDashboard } from '../api'
import { describeError } from '../errors'
import type { Dashboard } from '../types'

interface Result {
  key: string // qual pedido (mês + pessoa + refreshKey) gerou este resultado
  data: Dashboard | null
  error: string | null
}

/**
 * Carrega o painel de um mês. Ao trocar de mês ou recarregar, `data` continua sendo o painel anterior
 * (a tela o deixa esmaecido) até a resposta nova chegar, em vez de piscar uma tela vazia.
 */
export function useDashboard(month: string, person: string, refreshKey: number) {
  const key = `${month}|${person}|${refreshKey}`
  const [result, setResult] = useState<Result | null>(null)
  const [lastData, setLastData] = useState<Dashboard | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    getDashboard(month, person, controller.signal)
      .then((data) => {
        setResult({ key, data, error: null })
        setLastData(data)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setResult({ key, data: null, error: describeError(err)[0] ?? 'Erro' })
      })
    return () => controller.abort()
  }, [month, person, key])

  const current = result?.key === key
  return {
    data: lastData,
    loading: !current,
    error: current ? result.error : null,
  }
}
