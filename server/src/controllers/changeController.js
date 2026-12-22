import { ChangeEvent } from '../models/ChangeEvent.js';
import { Service } from '../models/Service.js';
import { analyzeChangeImpact } from '../services/impactService.js';
import { logActivity } from '../utils/activityLogger.js';
import { AppError } from '../utils/errors.js';

export async function listChanges(req, res, next) {
  try {
    const { serviceId } = req.query;
    const filter = serviceId ? { serviceId } : {};

    const changes = await ChangeEvent.find(filter)
      .populate('serviceId', 'name environment criticality status')
      .populate('createdBy', 'name email')
      .sort({ occurredAt: -1 })
      .limit(50)
      .lean();

    res.json({
      success: true,
      changes: changes.map((c) => ({ ...c, id: c._id.toString() }))
    });
  } catch (err) {
    next(err);
  }
}

export async function createChange(req, res, next) {
  try {
    const { serviceId, title, description, changeType, occurredAt } = req.body;
    const service = await Service.findById(serviceId).lean();
    if (!service) {
      throw new AppError('Referenced service does not exist.', 404);
    }

    const change = await ChangeEvent.create({
      serviceId,
      title,
      description,
      changeType,
      occurredAt: occurredAt ? new Date(occurredAt) : new Date(),
      createdBy: req.user._id
    });

    const impact = await analyzeChangeImpact(change._id, { flagRunbooks: true });

    await logActivity({
      actorId: req.user._id,
      action: 'change.recorded',
      entityType: 'change',
      entityId: change._id,
      metadata: {
        serviceName: service.name,
        title: change.title,
        affectedCount: impact.affectedServices.length,
        flaggedRunbooks: impact.impactedRunbooks.length
      }
    });

    res.status(201).json({
      success: true,
      change: impact.change,
      impact
    });
  } catch (err) {
    next(err);
  }
}

export async function getChangeImpact(req, res, next) {
  try {
    const impact = await analyzeChangeImpact(req.params.id, { flagRunbooks: false });
    res.json({
      success: true,
      impact
    });
  } catch (err) {
    next(err);
  }
}
