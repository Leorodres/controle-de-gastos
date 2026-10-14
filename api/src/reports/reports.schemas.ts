import { z } from 'zod';
import { isValidMonth } from '../lib/dates.js';

export const dashboardQuerySchema = z.object({
  month: z.string().refine(isValidMonth, 'use o formato AAAA-MM').optional(),
});
export type DashboardQuery = z.output<typeof dashboardQuerySchema>;
