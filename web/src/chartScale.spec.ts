import { niceScale } from './chartScale'

describe('niceScale', () => {
  it('arredonda o teto para um número redondo e divide em partes iguais', () => {
    expect(niceScale(5000)).toEqual({ top: 5000, ticks: [0, 1000, 2000, 3000, 4000, 5000] })
    expect(niceScale(1953.12)).toEqual({ top: 2000, ticks: [0, 500, 1000, 1500, 2000] })
    expect(niceScale(73)).toEqual({ top: 75, ticks: [0, 25, 50, 75] })
  })

  it('o teto nunca fica abaixo do maior valor', () => {
    for (const max of [0.5, 1, 99, 100, 101, 1234.56, 5001, 99999]) expect(niceScale(max).top).toBeGreaterThanOrEqual(max)
  })

  it('sem dados devolve uma escala válida', () => {
    expect(niceScale(0).ticks).toEqual([0, 1, 2, 3, 4])
  })
})
