import { ChangeEvent } from '../models/ChangeEvent.js';
import { Dependency } from '../models/Dependency.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { logActivity } from '../utils/activityLogger.js';
import { AppError } from '../utils/errors.js';

export async function listServices(req, res, next) {
  try {
    const { q, environment, criticality, status, ownerId, runbookStatus } = req.query;
    const filter = {};

    if (environment) filter.environment = environment;
    if (criticality) filter.criticality = criticality;
    if (status) filter.status = status;
    if (ownerId) filter.ownerId = ownerId;
    if (q) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { tags: regex }];
    }

    if (runbookStatus) {
      const matchingRunbooks = await Runbook.find({ status: runbookStatus }, 'serviceIds').lean();
      const linkedServiceIds = matchingRunbooks.flatMap((rb) => rb.serviceIds);
      filter._id = { $in: linkedServiceIds };
    }

    const services = await Service.find(filter)
      .populate('ownerId', 'name email role')
      .sort({ updatedAt: -1 })
      .lean();

    res.json({
      success: true,
      services: services.map((s) => ({
        ...s,
        id: s._id.toString()
      }))
    });
  } catch (err) {
    next(err);
  }
}

export async function createService(req, res, next) {
  try {
    const ownerId = req.body.ownerId || req.user._id;
    const ownerExists = await User.exists({ _id: ownerId });
    if (!ownerExists) {
      throw new AppError('Specified owner user does not exist.', 400);
    }

    const service = await Service.create({
      ...req.body,
      ownerId
    });

    await logActivity({
      actorId: req.user._id,
      action: 'service.created',
      entityType: 'service',
      entityId: service._id,
      metadata: { name: service.name, environment: service.environment }
    });

    const populated = await Service.findById(service._id).populate('ownerId', 'name email role').lean();
    res.status(201).json({
      success: true,
      service: { ...populated, id: populated._id.toString() }
    });
  } catch (err) {
    next(err);
  }
}

export async function getServiceById(req, res, next) {
  try {
    const { id } = req.params;
    const service = await Service.findById(id).populate('ownerId', 'name email role').lean();
    if (!service) {
      throw new AppError('Service not found.', 404);
    }

    const [upstreamDeps, downstreamDeps, runbooks, changes] = await Promise.all([
      Dependency.find({ sourceServiceId: id })
        .populate('targetServiceId', 'name environment criticality status')
        .lean(),
      Dependency.find({ targetServiceId: id })
        .populate('sourceServiceId', 'name environment criticality status')
        .lean(),
      Runbook.find({ serviceIds: id, status: { $ne: 'archived' } })
        .populate('createdBy', 'name email')
        .sort({ updatedAt: -1 })
        .lean(),
      ChangeEvent.find({ serviceId: id })
        .populate('createdBy', 'name email')
        .sort({ occurredAt: -1 })
        .limit(20)
        .lean()
    ]);

    res.json({
      success: true,
      service: { ...service, id: service._id.toString() },
      dependencies: {
        // Services this service depends on
        upstream: upstreamDeps.map((d) => ({ ...d, id: d._id.toString() })),
        // Services that depend on this service
        downstream: downstreamDeps.map((d) => ({ ...d, id: d._id.toString() }))
      },
      runbooks: runbooks.map((r) => ({ ...r, id: r._id.toString() })),
      changes: changes.map((c) => ({ ...c, id: c._id.toString() }))
    });
  } catch (err) {
    next(err);
  }
}

export async function updateService(req, res, next) {
  try {
    const { id } = req.params;
    if (req.body.ownerId) {
      const ownerExists = await User.exists({ _id: req.body.ownerId });
      if (!ownerExists) {
        throw new AppError('Specified owner user does not exist.', 400);
      }
    }

    const service = await Service.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true
    }).populate('ownerId', 'name email role');

    if (!service) {
      throw new AppError('Service not found.', 404);
    }

    await logActivity({
      actorId: req.user._id,
      action: 'service.updated',
      entityType: 'service',
      entityId: service._id,
      metadata: { name: service.name, status: service.status }
    });

    res.json({
      success: true,
      service: { ...service.toObject(), id: service._id.toString() }
    });
  } catch (err) {
    next(err);
  }
}

export async function archiveService(req, res, next) {
  try {
    const { id } = req.params;
    const service = await Service.findById(id);
    if (!service) {
      throw new AppError('Service not found.', 404);
    }

    // Archive rather than hard delete to preserve dependency/change audit integrity
    service.status = 'archived';
    await service.save();

    await logActivity({
      actorId: req.user._id,
      action: 'service.archived',
      entityType: 'service',
      entityId: service._id,
      metadata: { name: service.name }
    });

    res.json({
      success: true,
      message: `Service "${service.name}" archived.`,
      service: { ...service.toObject(), id: service._id.toString() }
    });
  } catch (err) {
    next(err);
  }
}
