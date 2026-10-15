import { z } from 'zod';
import { isValidMonth } from '../lib/dates.js';

export const dashboardQuerySchema = z.object({
  month: z.string().refine(isValidMonth, 'use o formato AAAA-MM').optional(),
  /** Sem `personId`: o dono. Um número: aquela pessoa. "all": todos juntos (inclusive gastos sem pessoa). */
  personId: z.union([z.literal('all'), z.coerce.number().int().positive()]).optional(),
});
export type DashboardQuery = z.output<typeof dashboardQuerySchema>;
