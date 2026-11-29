import { Router } from 'express';
import { MaintenanceStatus, RentStatus, UnitStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/portfolio', requireAuth, async (req, res, next) => {
  try {
    const isOwner = req.user!.role === UserRole.OWNER;
    const ownerFilter = isOwner ? { ownerId: req.user!.userId } : {};

    const [properties, units, leases, schedules, maintenance] = await Promise.all([
      prisma.property.findMany({ where: ownerFilter }),
      prisma.unit.findMany({ where: { property: ownerFilter } }),
      prisma.lease.findMany({ where: isOwner ? { ownerId: req.user!.userId } : {} }),
      prisma.rentSchedule.findMany({ where: isOwner ? { lease: { ownerId: req.user!.userId } } : {} }),
      prisma.maintenanceRequest.findMany({ where: isOwner ? { property: ownerFilter } : {} }),
    ]);

    const totalUnits = units.length;
    const occupiedUnits = units.filter((u) => u.status === UnitStatus.OCCUPIED).length;
    const totalValuation = properties.reduce((acc, p) => acc + Number(p.valuationInr), 0);
    const annualRentRoll = leases
      .filter((l) => l.status === 'ACTIVE')
      .reduce((acc, l) => acc + Number(l.monthlyRentInr) * 12, 0);
    const arrearsInr = schedules
      .filter((s) => s.status === RentStatus.OVERDUE)
      .reduce((acc, s) => acc + Number(s.amountInr) + Number(s.lateFeeInr) - Number(s.paidAmountInr), 0);
    const collectedInr = schedules.reduce((acc, s) => acc + Number(s.paidAmountInr), 0);
    const maintenanceCostInr = maintenance.reduce(
      (acc, m) => acc + Number(m.actualCostInr ?? m.estimatedCostInr ?? 0),
      0
    );
    const openMaintenance = maintenance.filter(
      (m) => m.status !== MaintenanceStatus.RESOLVED && m.status !== MaintenanceStatus.CLOSED
    ).length;

    // Call Python FastAPI analytics service with 4s timeout
    let pythonAnalytics: unknown = null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const pyRes = await fetch(`${env.ANALYTICS_SERVICE_URL}/api/v1/analytics/portfolio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          total_units: totalUnits,
          occupied_units: occupiedUnits,
          annual_gross_rent_inr: annualRentRoll,
          property_valuation_inr: totalValuation || 1,
          arrears_inr: arrearsInr,
          maintenance_cost_inr: maintenanceCostInr,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (pyRes.ok) {
        pythonAnalytics = await pyRes.json();
      }
    } catch {
      // Fallback calculation if Python service is temporarily unreachable
      const occupancyPct = totalUnits > 0 ? Number(((occupiedUnits / totalUnits) * 100).toFixed(2)) : 0;
      const grossYieldPct = totalValuation > 0 ? Number(((annualRentRoll / totalValuation) * 100).toFixed(2)) : 0;
      pythonAnalytics = {
        source: 'api-fallback',
        occupancy_rate_pct: occupancyPct,
        gross_rental_yield_pct: grossYieldPct,
        net_rental_yield_pct: totalValuation > 0 ? Number((((annualRentRoll - maintenanceCostInr) / totalValuation) * 100).toFixed(2)) : 0,
      };
    }

    res.json({
      success: true,
      data: {
        summary: {
          totalProperties: properties.length,
          totalUnits,
          occupiedUnits,
          availableUnits: units.filter((u) => u.status === UnitStatus.AVAILABLE).length,
          totalValuationInr: totalValuation,
          annualRentRollInr: annualRentRoll,
          collectedInr,
          arrearsInr,
          maintenanceCostInr,
          openMaintenance,
        },
        analytics: pythonAnalytics,
      },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
