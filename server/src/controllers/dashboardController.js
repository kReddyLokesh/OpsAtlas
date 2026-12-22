import { ActivityLog } from '../models/ActivityLog.js';
import { ChangeEvent } from '../models/ChangeEvent.js';
import { Dependency } from '../models/Dependency.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { computeOperationalReadiness } from '../services/readinessService.js';

export async function getDashboardSummary(_req, res, next) {
  try {
    const [
      totalServices,
      activeServices,
      criticalServices,
      totalDependencies,
      totalRunbooks,
      needsReviewRunbooks,
      recentChanges,
      recentActivity,
      readiness
    ] = await Promise.all([
      Service.countDocuments({}),
      Service.countDocuments({ status: 'active' }),
      Service.countDocuments({ status: 'active', criticality: 'critical' }),
      Dependency.countDocuments({}),
      Runbook.countDocuments({ status: { $ne: 'archived' } }),
      Runbook.find({ status: 'needs-review' })
        .populate('serviceIds', 'name environment')
        .sort({ updatedAt: -1 })
        .limit(10)
        .lean(),
      ChangeEvent.find({})
        .populate('serviceId', 'name environment criticality')
        .populate('createdBy', 'name email')
        .sort({ occurredAt: -1 })
        .limit(6)
        .lean(),
      ActivityLog.find({})
        .populate('actorId', 'name email')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      computeOperationalReadiness()
    ]);

    res.json({
      success: true,
      counts: {
        totalServices,
        activeServices,
        criticalServices,
        totalDependencies,
        totalRunbooks,
        needsReviewCount: needsReviewRunbooks.length
      },
      needsReviewRunbooks: needsReviewRunbooks.map((r) => ({ ...r, id: r._id.toString() })),
      recentChanges: recentChanges.map((c) => ({ ...c, id: c._id.toString() })),
      recentActivity: recentActivity.map((a) => ({ ...a, id: a._id.toString() })),
      readiness
    });
  } catch (err) {
    next(err);
  }
}
