import { ChangeEvent } from '../models/ChangeEvent.js';
import { Dependency } from '../models/Dependency.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/errors.js';

/**
 * Pure BFS reverse-traversal over directed dependency edges.
 * Edge semantics: sourceServiceId depends on targetServiceId ("source depends on target").
 * When rootServiceId changes, any service that depends on it (directly or transitively) is affected.
 */
export function findDownstreamAffectedServices(rootServiceId, dependencies) {
  const rootId = rootServiceId.toString();
  // Map targetServiceId -> array of { sourceId, relationshipType, description }
  const reverseAdj = new Map();

  for (const dep of dependencies) {
    const sourceId = (dep.sourceServiceId?._id || dep.sourceServiceId).toString();
    const targetId = (dep.targetServiceId?._id || dep.targetServiceId).toString();
    if (!reverseAdj.has(targetId)) {
      reverseAdj.set(targetId, []);
    }
    reverseAdj.get(targetId).push({
      sourceId,
      relationshipType: dep.relationshipType,
      description: dep.description || ''
    });
  }

  const visited = new Set([rootId]);
  const queue = [{ serviceId: rootId, depth: 0 }];
  const affected = [];
  let cycleDetected = false;

  while (queue.length > 0) {
    const current = queue.shift();
    const dependents = reverseAdj.get(current.serviceId) || [];

    for (const edge of dependents) {
      if (visited.has(edge.sourceId)) {
        cycleDetected = true;
        continue;
      }
      visited.add(edge.sourceId);
      const nextDepth = current.depth + 1;
      affected.push({
        serviceId: edge.sourceId,
        depth: nextDepth,
        viaServiceId: current.serviceId,
        relationshipType: edge.relationshipType
      });
      queue.push({ serviceId: edge.sourceId, depth: nextDepth });
    }
  }

  return { affected, cycleDetected };
}

/**
 * Compute repeatable impact report for a ChangeEvent.
 * Optionally flags linked runbooks as 'needs-review' when flagRunbooks=true (e.g. on change creation).
 */
export async function analyzeChangeImpact(changeId, { flagRunbooks = false } = {}) {
  const change = await ChangeEvent.findById(changeId)
    .populate('serviceId', 'name environment criticality status ownerId')
    .populate('createdBy', 'name email role');

  if (!change) {
    throw new AppError('Change event not found.', 404);
  }

  const changedService = change.serviceId;
  if (!changedService) {
    throw new AppError('Referenced service for this change event no longer exists.', 404);
  }

  const allDependencies = await Dependency.find({}).lean();
  const { affected, cycleDetected } = findDownstreamAffectedServices(
    changedService._id,
    allDependencies
  );

  const affectedIds = affected.map((item) => item.serviceId);
  const affectedServicesDocs = affectedIds.length
    ? await Service.find({ _id: { $in: affectedIds }, status: { $ne: 'archived' } })
        .populate('ownerId', 'name email')
        .lean()
    : [];

  const serviceById = new Map(affectedServicesDocs.map((s) => [s._id.toString(), s]));
  const affectedServices = affected
    .filter((item) => serviceById.has(item.serviceId))
    .map((item) => ({
      ...serviceById.get(item.serviceId),
      id: item.serviceId,
      depth: item.depth,
      viaServiceId: item.viaServiceId,
      relationshipType: item.relationshipType
    }));

  const allRelevantServiceIds = [changedService._id.toString(), ...affectedServices.map((s) => s.id)];

  const relatedRunbooks = await Runbook.find({
    serviceIds: { $in: allRelevantServiceIds },
    status: { $ne: 'archived' }
  }).populate('createdBy', 'name email');

  const reviewReason = `Impacted by ${change.changeType} change "${change.title}" on ${changedService.name}`;

  if (flagRunbooks && relatedRunbooks.length > 0) {
    await Runbook.updateMany(
      { _id: { $in: relatedRunbooks.map((r) => r._id) } },
      {
        $set: {
          status: 'needs-review',
          reviewReason
        }
      }
    );
    for (const rb of relatedRunbooks) {
      rb.status = 'needs-review';
      rb.reviewReason = reviewReason;
    }
  }

  const impactedRunbooks = relatedRunbooks.map((rb) => {
    const linkedIds = rb.serviceIds.map((id) => id.toString());
    const directMatch = linkedIds.includes(changedService._id.toString());
    const reason =
      rb.reviewReason ||
      (directMatch
        ? `Directly linked to changed service ${changedService.name}`
        : `Linked to downstream service(s) affected by ${changedService.name}`);

    return {
      id: rb._id.toString(),
      title: rb.title,
      summary: rb.summary,
      status: rb.status,
      lastReviewedAt: rb.lastReviewedAt,
      reviewReason: reason,
      serviceIds: linkedIds
    };
  });

  const explanation =
    affectedServices.length === 0
      ? `Change "${change.title}" on ${changedService.name} has no downstream dependent services. ${impactedRunbooks.length} linked runbook(s) should be checked.`
      : `Change "${change.title}" on ${changedService.name} affects ${affectedServices.length} downstream service(s) across ${Math.max(...affectedServices.map((s) => s.depth))} hop(s) and impacts ${impactedRunbooks.length} runbook(s).`;

  return {
    change: {
      id: change._id.toString(),
      title: change.title,
      description: change.description,
      changeType: change.changeType,
      occurredAt: change.occurredAt,
      createdBy: change.createdBy
    },
    changedService: {
      id: changedService._id.toString(),
      name: changedService.name,
      environment: changedService.environment,
      criticality: changedService.criticality,
      status: changedService.status
    },
    affectedServices,
    impactedRunbooks,
    cycleDetected,
    explanation
  };
}
