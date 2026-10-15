import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type pg from 'pg';
import { PG_POOL } from '../database/database.module.js';
import { currentMonthIn, monthRange, monthsEndingAt, shiftMonth } from '../lib/dates.js';
import { addMonths } from '../lib/installments.js';
import { fromCents, toCents } from '../lib/money.js';

const TIMEZONE = process.env.APP_TZ ?? 'America/Sao_Paulo';

/** De quem são os números: uma pessoa (padrão: o dono) ou todos juntos. */
interface Scope {
  kind: 'person' | 'all';
  /** null = sem filtro de pessoa */
  personId: number | null;
  name: string;
  isOwner: boolean;
}

/**
 * Painel de um mês. Reproduz as abas da planilha:
 *  - Dash: entradas e saídas do dono por mês (pela data do lançamento). Aqui dá para ver também de outra pessoa ou de todos.
 *  - Dash Mês: por pessoa, quanto foi gasto no crédito x quanto foi pago; "Assinaturas" = gastos sem pessoa.
 *    O cartão e as parcelas em aberto sempre mostram todo mundo, independente da pessoa escolhida.
 */
@Injectable()
export class ReportsService {
  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {}

  private async resolveScope(personId: number | 'all' | undefined): Promise<Scope> {
    if (personId === 'all') return { kind: 'all', personId: null, name: 'Todos', isOwner: false };
    const { rows } = await this.pool.query<{ id: number; name: string; is_owner: boolean }>(
      personId === undefined
        ? 'SELECT id, name, is_owner FROM people WHERE is_owner'
        : 'SELECT id, name, is_owner FROM people WHERE id = $1',
      personId === undefined ? [] : [personId],
    );
    const row = rows[0];
    if (row) return { kind: 'person', personId: row.id, name: row.name, isOwner: row.is_owner };
    if (personId !== undefined) throw new NotFoundException({ error: 'not_found', message: 'pessoa não encontrada' });
    // banco sem dono cadastrado: mostra tudo em vez de falhar
    return { kind: 'all', personId: null, name: 'Todos', isOwner: false };
  }

  async dashboard(requestedMonth?: string, personId?: number | 'all') {
    const month = requestedMonth ?? currentMonthIn(TIMEZONE);
    const { from, to } = monthRange(month);
    const months = monthsEndingAt(month, 12);
    const scope = await this.resolveScope(personId);
    const series = await this.monthlySeries(months, scope);
    const current = series[series.length - 1]!;
    const previous = series[series.length - 2]!;

    const [categories, topExpenses, card, installments, extras, hasData] = await Promise.all([
      this.categories(from, to, scope),
      this.topExpenses(from, to, scope),
      this.cardMonth(from, to),
      this.openInstallments(from, to),
      this.monthExtras(from, to, scope),
      this.pool.query<{ first: string | null; last: string | null }>(
        `SELECT min(occurred_on)::text AS first, max(occurred_on)::text AS last FROM transactions`,
      ),
    ]);

    const expenseCents = toCents(current.expense);
    const previousCents = toCents(previous.expense);
    return {
      month,
      scope,
      range: { first: hasData.rows[0]!.first?.slice(0, 7) ?? null, last: hasData.rows[0]!.last?.slice(0, 7) ?? null },
      summary: {
        income: current.income,
        expense: current.expense,
        balance: fromCents(toCents(current.income) - expenseCents),
        fixedExpense: extras.fixed,
        expenseCount: extras.count,
        previousExpense: previous.expense,
        // variação percentual do gasto sobre o mês anterior; null quando não há base de comparação
        expenseChangePct: previousCents === 0 ? null : Math.round(((expenseCents - previousCents) / previousCents) * 1000) / 10,
      },
      months: series,
      categories,
      topExpenses,
      card: { rows: card, totals: this.cardTotals(card) },
      installments,
    };
  }

  private async monthlySeries(months: string[], scope: Scope) {
    const { rows } = await this.pool.query<{ month: string; income: string; expense: string }>(
      `SELECT to_char(t.occurred_on, 'YYYY-MM') AS month,
              COALESCE(SUM(t.amount) FILTER (WHERE t.kind = 'income'), 0)::numeric(12,2)::text  AS income,
              COALESCE(SUM(t.amount) FILTER (WHERE t.kind = 'expense'), 0)::numeric(12,2)::text AS expense
         FROM transactions t
        WHERE ($3::bigint IS NULL OR t.person_id = $3) AND t.occurred_on BETWEEN $1 AND $2
        GROUP BY 1`,
      [monthRange(months[0]!).from, monthRange(months[months.length - 1]!).to, scope.personId],
    );
    const byMonth = new Map(rows.map((r) => [r.month, r]));
    return months.map((m) => ({ month: m, income: byMonth.get(m)?.income ?? '0.00', expense: byMonth.get(m)?.expense ?? '0.00' }));
  }

  private async categories(from: string, to: string, scope: Scope) {
    const { rows } = await this.pool.query<{ id: number | null; name: string | null; total: string; n: number }>(
      `SELECT c.id, c.name, SUM(t.amount)::text AS total, count(*)::int AS n
         FROM transactions t
         LEFT JOIN categories c ON c.id = t.category_id
        WHERE ($3::bigint IS NULL OR t.person_id = $3) AND t.kind = 'expense' AND t.occurred_on BETWEEN $1 AND $2
        GROUP BY c.id, c.name
        ORDER BY SUM(t.amount) DESC, c.name`,
      [from, to, scope.personId],
    );
    return rows.map((r) => ({ id: r.id, name: r.name ?? 'Sem categoria', total: r.total, count: r.n }));
  }

  private async monthExtras(from: string, to: string, scope: Scope): Promise<{ fixed: string; count: number }> {
    const { rows } = await this.pool.query<{ fixed: string; n: number }>(
      `SELECT COALESCE(SUM(t.amount) FILTER (WHERE t.is_fixed), 0)::numeric(12,2)::text AS fixed, count(*)::int AS n
         FROM transactions t
        WHERE ($3::bigint IS NULL OR t.person_id = $3) AND t.kind = 'expense' AND t.occurred_on BETWEEN $1 AND $2`,
      [from, to, scope.personId],
    );
    return { fixed: rows[0]!.fixed, count: rows[0]!.n };
  }

  /** Os maiores gastos individuais do mês (cada parcela conta como um gasto). */
  private async topExpenses(from: string, to: string, scope: Scope) {
    const { rows } = await this.pool.query<{
      id: number;
      name: string;
      occurred_on: string;
      amount: string;
      category: string | null;
      person: string | null;
      installment_no: number | null;
      installment_total: number | null;
    }>(
      `SELECT t.id, t.name, t.occurred_on::text AS occurred_on, t.amount::text AS amount, c.name AS category,
              p.name AS person, t.installment_no, t.installment_total
         FROM transactions t
         LEFT JOIN categories c ON c.id = t.category_id
         LEFT JOIN people p ON p.id = t.person_id
        WHERE ($3::bigint IS NULL OR t.person_id = $3) AND t.kind = 'expense' AND t.occurred_on BETWEEN $1 AND $2
        ORDER BY t.amount DESC, t.occurred_on DESC, t.id DESC
        LIMIT 8`,
      [from, to, scope.personId],
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      occurredOn: r.occurred_on,
      amount: r.amount,
      category: r.category,
      person: r.person,
      installment: r.installment_no === null ? null : { no: r.installment_no, total: r.installment_total },
    }));
  }

  /** Cartão de crédito no mês, por pessoa (Dash Mês). Quem não é o dono "paga" com repasses; o dono, com a fatura. */
  private async cardMonth(from: string, to: string) {
    const { rows } = await this.pool.query<{
      id: number | null;
      name: string | null;
      is_owner: boolean | null;
      spent: string;
      paid: string;
    }>(
      `SELECT p.id, p.name, p.is_owner,
              COALESCE(SUM(t.amount) FILTER (WHERE t.kind = 'expense'), 0)::numeric(12,2)::text AS spent,
              COALESCE(SUM(t.amount) FILTER (WHERE (COALESCE(p.is_owner, false) AND t.kind = 'card_payment') OR (NOT COALESCE(p.is_owner, false) AND t.kind = 'reimbursement')), 0)::numeric(12,2)::text AS paid
         FROM transactions t
         LEFT JOIN people p ON p.id = t.person_id
        WHERE t.payment_method = 'credit' AND t.occurred_on BETWEEN $1 AND $2
          AND (t.kind = 'expense'
               OR (t.kind = 'card_payment' AND p.is_owner)
               OR (t.kind = 'reimbursement'))
        GROUP BY p.id, p.name, p.is_owner`,
      [from, to],
    );
    return rows
      .map((r) => {
        const spent = toCents(r.spent);
        const paid = toCents(r.paid);
        return {
          personId: r.id,
          // sem pessoa = assinaturas pagas direto no cartão (linha "Assinaturas" da planilha)
          name: r.name ?? 'Assinaturas',
          isOwner: r.is_owner === true,
          spent: r.spent,
          paid: r.paid,
          shortfall: fromCents(Math.max(0, spent - paid)),
        };
      })
      .filter((r) => toCents(r.spent) > 0 || toCents(r.paid) > 0)
      .sort((a, b) => toCents(b.spent) - toCents(a.spent) || a.name.localeCompare(b.name));
  }

  /** Soma de todas as linhas do cartão: é o número para conferir com a fatura. "Falta" = gasto total menos pago total. */
  private cardTotals(rows: { spent: string; paid: string }[]) {
    const spent = rows.reduce((a, r) => a + toCents(r.spent), 0);
    const paid = rows.reduce((a, r) => a + toCents(r.paid), 0);
    return { spent: fromCents(spent), paid: fromCents(paid), shortfall: fromCents(Math.max(0, spent - paid)) };
  }

  /**
   * Compras parceladas ainda em andamento no fim do mês. Parte da última parcela conhecida até o fim do mês
   * (a planilha só tem as parcelas já lançadas) e estima o resto: mesma parcela, um mês de cada vez.
   * Ignora séries paradas há mais de 2 meses, que provavelmente foram canceladas ou lançadas incompletas.
   */
  private async openInstallments(from: string, to: string) {
    const { rows } = await this.pool.query<{
      name: string;
      person_name: string | null;
      amount: string;
      occurred_on: string;
      installment_no: number;
      installment_total: number;
    }>(
      `SELECT DISTINCT ON (t.person_id, t.name_normalized, t.installment_total)
              t.name, p.name AS person_name, t.amount::text AS amount, t.occurred_on::text AS occurred_on,
              t.installment_no, t.installment_total
         FROM transactions t LEFT JOIN people p ON p.id = t.person_id
        WHERE t.installment_no IS NOT NULL AND t.kind = 'expense' AND t.occurred_on <= $1
        ORDER BY t.person_id, t.name_normalized, t.installment_total, t.occurred_on DESC, t.installment_no DESC`,
      [to],
    );
    const staleBefore = shiftMonth(from.slice(0, 7), -2) + '-01';
    return rows
      .filter((r) => r.installment_no < r.installment_total && r.occurred_on >= staleBefore)
      .map((r) => {
        const remaining = r.installment_total - r.installment_no;
        return {
          name: r.name,
          person: r.person_name,
          installmentAmount: r.amount,
          lastPaid: r.installment_no,
          total: r.installment_total,
          remaining,
          remainingAmount: fromCents(toCents(r.amount) * remaining),
          endsOn: addMonths(r.occurred_on, remaining).slice(0, 7),
        };
      })
      .sort((a, b) => a.endsOn.localeCompare(b.endsOn) || a.name.localeCompare(b.name));
  }
}
