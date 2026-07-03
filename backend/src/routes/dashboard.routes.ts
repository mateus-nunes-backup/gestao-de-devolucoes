import { Router } from 'express';
import { requirePermission } from '../middleware/auth.js';
import { dashboardService } from '../services/dashboard.service.js';

export const dashboardRouter = Router();

dashboardRouter.get('/kpis', requirePermission('dashboard.view'), async (_req, res, next) => {
  try {
    res.json(await dashboardService.getKPIs());
  } catch (err) {
    next(err);
  }
});

async function getStatusBreakdown(req: any, res: any, next: any) {
  try {
    const limit = Number(req.query.limit) || 6;
    res.json(await dashboardService.getTopStatuses(limit));
  } catch (err) {
    next(err);
  }
}

dashboardRouter.get('/status-breakdown', requirePermission('dashboard.view'), getStatusBreakdown);
dashboardRouter.get('/reasons', requirePermission('dashboard.view'), getStatusBreakdown);

dashboardRouter.get('/stores', requirePermission('dashboard.view'), async (_req, res, next) => {
  try {
    res.json(await dashboardService.getStoreDistribution());
  } catch (err) {
    next(err);
  }
});

dashboardRouter.get('/recent', requirePermission('dashboard.view'), async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 5;
    res.json(await dashboardService.getRecent(limit));
  } catch (err) {
    next(err);
  }
});
