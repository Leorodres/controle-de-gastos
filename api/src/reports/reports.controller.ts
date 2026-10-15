import { Controller, Get, Query } from '@nestjs/common';
import { ReportsService } from './reports.service.js';
import { dashboardQuerySchema, type DashboardQuery } from './reports.schemas.js';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  dashboard(@Query({ schema: dashboardQuerySchema }) query: DashboardQuery) {
    return this.reports.dashboard(query.month, query.personId);
  }
}
