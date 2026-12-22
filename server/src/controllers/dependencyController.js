import { Dependency } from '../models/Dependency.js';
import { Service } from '../models/Service.js';
import { findDownstreamAffectedServices } from '../services/impactService.js';
import { logActivity } from '../utils/activityLogger.js';
import { AppError } from '../utils/errors.js';

export async function listAllDependencies(_req, res, next) {
  try {
    const dependencies = await Dependency.find({})
      .populate('sourceServiceId', 'name environment criticality status')
      .populate('targetServiceId', 'name environment criticality status')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      dependencies: dependencies.map((d) => ({ ...d, id: d._id.toString() }))
    });
  } catch (err) {
    next(err);
  }
}

export async function listServiceDependencies(req, res, next) {
  try {
    const { id } = req.params;
    const service = await Service.findById(id).lean();
    if (!service) {
      throw new AppError('Service not found.', 404);
    }

    const [upstream, downstream] = await Promise.all([
      Dependency.find({ sourceServiceId: id })
        .populate('targetServiceId', 'name environment criticality status')
        .lean(),
      Dependency.find({ targetServiceId: id })
        .populate('sourceServiceId', 'name environment criticality status')
        .lean()
    ]);

    res.json({
      success: true,
      upstream: upstream.map((d) => ({ ...d, id: d._id.toString() })),
      downstream: downstream.map((d) => ({ ...d, id: d._id.toString() }))
    });
  } catch (err) {
    next(err);
  }
}

export async function addDependency(req, res, next) {
  try {
    const sourceServiceId = req.params.id;
    const { targetServiceId, relationshipType, description } = req.body;

    if (sourceServiceId === targetServiceId) {
      throw new AppError('A service cannot depend on itself.', 400);
    }

    const [source, target] = await Promise.all([
      Service.findById(sourceServiceId).lean(),
      Service.findById(targetServiceId).lean()
    ]);

    if (!source || !target) {
      throw new AppError('Both source and target services must exist.', 404);
    }

    if (source.status === 'archived' || target.status === 'archived') {
      throw new AppError('Cannot link archived services in a dependency.', 400);
    }

    const existing = await Dependency.findOne({ sourceServiceId, targetServiceId }).lean();
    if (existing) {
      throw new AppError('This dependency relationship already exists.', 409);
    }

    // Check if adding source -> target creates a cycle (i.e. target already transitively depends on source)
    const allDeps = await Dependency.find({}).lean();
    const { affected } = findDownstreamAffectedServices(sourceServiceId, allDeps);
    const createsCycle = affected.some((item) => item.serviceId === targetServiceId);

    const dependency = await Dependency.create({
      sourceServiceId,
      targetServiceId,
      relationshipType,
      description
    });

    await logActivity({
      actorId: req.user._id,
      action: 'dependency.created',
      entityType: 'dependency',
      entityId: dependency._id,
      metadata: {
        source: source.name,
        target: target.name,
        relationshipType,
        createsCycle
      }
    });

    const populated = await Dependency.findById(dependency._id)
      .populate('sourceServiceId', 'name environment criticality status')
      .populate('targetServiceId', 'name environment criticality status')
      .lean();

    res.status(201).json({
      success: true,
      dependency: { ...populated, id: populated._id.toString() },
      warning: createsCycle
        ? `Cycle detected: ${target.name} already depends on ${source.name} (directly or transitively).`
        : null
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteDependency(req, res, next) {
  try {
    const { id } = req.params;
    const dependency = await Dependency.findByIdAndDelete(id);
    if (!dependency) {
      throw new AppError('Dependency not found.', 404);
    }

    await logActivity({
      actorId: req.user._id,
      action: 'dependency.deleted',
      entityType: 'dependency',
      entityId: dependency._id,
      metadata: {
        sourceServiceId: dependency.sourceServiceId,
        targetServiceId: dependency.targetServiceId
      }
    });

    res.json({
      success: true,
      message: 'Dependency removed.'
    });
  } catch (err) {
    next(err);
  }
}
