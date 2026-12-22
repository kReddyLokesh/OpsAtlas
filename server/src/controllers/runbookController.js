import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { logActivity } from '../utils/activityLogger.js';
import { AppError } from '../utils/errors.js';

async function validateServiceIds(serviceIds = []) {
  if (!serviceIds.length) return;
  const count = await Service.countDocuments({ _id: { $in: serviceIds } });
  if (count !== new Set(serviceIds).size) {
    throw new AppError('One or more linked serviceIds do not exist.', 400);
  }
}

export async function listRunbooks(req, res, next) {
  try {
    const { status, serviceId, q } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (serviceId) filter.serviceIds = serviceId;
    if (q) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { summary: regex }];
    }

    const runbooks = await Runbook.find(filter)
      .populate('serviceIds', 'name environment criticality status')
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 })
      .lean();

    res.json({
      success: true,
      runbooks: runbooks.map((r) => ({ ...r, id: r._id.toString() }))
    });
  } catch (err) {
    next(err);
  }
}

export async function createRunbook(req, res, next) {
  try {
    await validateServiceIds(req.body.serviceIds);

    const payload = {
      ...req.body,
      createdBy: req.user._id,
      lastReviewedAt: req.body.status === 'verified' ? new Date() : null
    };

    const runbook = await Runbook.create(payload);

    await logActivity({
      actorId: req.user._id,
      action: 'runbook.created',
      entityType: 'runbook',
      entityId: runbook._id,
      metadata: { title: runbook.title, status: runbook.status }
    });

    const populated = await Runbook.findById(runbook._id)
      .populate('serviceIds', 'name environment criticality status')
      .populate('createdBy', 'name email')
      .lean();

    res.status(201).json({
      success: true,
      runbook: { ...populated, id: populated._id.toString() }
    });
  } catch (err) {
    next(err);
  }
}

export async function getRunbookById(req, res, next) {
  try {
    const runbook = await Runbook.findById(req.params.id)
      .populate('serviceIds', 'name environment criticality status')
      .populate('createdBy', 'name email')
      .lean();

    if (!runbook) {
      throw new AppError('Runbook not found.', 404);
    }

    res.json({
      success: true,
      runbook: { ...runbook, id: runbook._id.toString() }
    });
  } catch (err) {
    next(err);
  }
}

export async function updateRunbook(req, res, next) {
  try {
    if (req.body.serviceIds) {
      await validateServiceIds(req.body.serviceIds);
    }

    const updates = { ...req.body };
    if (updates.status === 'verified') {
      updates.lastReviewedAt = new Date();
      updates.reviewReason = '';
    }

    const runbook = await Runbook.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    })
      .populate('serviceIds', 'name environment criticality status')
      .populate('createdBy', 'name email');

    if (!runbook) {
      throw new AppError('Runbook not found.', 404);
    }

    await logActivity({
      actorId: req.user._id,
      action: 'runbook.updated',
      entityType: 'runbook',
      entityId: runbook._id,
      metadata: { title: runbook.title, status: runbook.status }
    });

    res.json({
      success: true,
      runbook: { ...runbook.toObject(), id: runbook._id.toString() }
    });
  } catch (err) {
    next(err);
  }
}

export async function archiveRunbook(req, res, next) {
  try {
    const runbook = await Runbook.findByIdAndUpdate(
      req.params.id,
      { status: 'archived' },
      { new: true }
    );
    if (!runbook) {
      throw new AppError('Runbook not found.', 404);
    }

    await logActivity({
      actorId: req.user._id,
      action: 'runbook.archived',
      entityType: 'runbook',
      entityId: runbook._id,
      metadata: { title: runbook.title }
    });

    res.json({
      success: true,
      message: `Runbook "${runbook.title}" archived.`,
      runbook: { ...runbook.toObject(), id: runbook._id.toString() }
    });
  } catch (err) {
    next(err);
  }
}
