const STEPS = [1, 2, 2.5, 5, 10]

/**
 * Escolhe um teto "redondo" para o eixo e divide em 3 a 5 partes iguais, de modo que as linhas de grade
 * caiam em números fáceis de ler (1, 2, 2,5 ou 5 x potência de 10). Entre as opções, fica com a de menor teto,
 * para o maior valor não parecer pequeno num eixo esticado demais.
 */
export function niceScale(max: number): { top: number; ticks: number[] } {
  if (!(max > 0)) return { top: 4, ticks: [0, 1, 2, 3, 4] }
  let best: { top: number; step: number; n: number } | null = null
  for (const n of [3, 4, 5]) {
    const rough = max / n
    const pow = 10 ** Math.floor(Math.log10(rough))
    const step = STEPS.map((m) => m * pow).find((s) => s >= rough * (1 - 1e-9))!
    const top = step * n
    if (!best || top < best.top - 1e-9) best = { top, step, n }
  }
  return { top: best!.top, ticks: Array.from({ length: best!.n + 1 }, (_, i) => i * best!.step) }
}
