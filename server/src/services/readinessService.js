import { Dependency } from '../models/Dependency.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';

/**
 * Explainable rule-based Operational Readiness Score:
 * - 30% Ownership completeness (active services with owner + description)
 * - 30% Runbook verification (active services with >= 1 verified runbook)
 * - 20% Dependency documentation (active services with >= 1 dependency edge or tagged 'standalone')
 * - 20% Change & review hygiene (active runbooks not in 'needs-review' status)
 */
export async function computeOperationalReadiness() {
  const [activeServices, dependencies, activeRunbooks] = await Promise.all([
    Service.find({ status: 'active' }).lean(),
    Dependency.find({}).lean(),
    Runbook.find({ status: { $ne: 'archived' } }).lean()
  ]);

  const totalServices = activeServices.length;
  const missingItems = [];

  if (totalServices === 0) {
    return {
      overallScore: 0,
      grade: 'At Risk',
      components: [
        { key: 'ownership', label: 'Ownership Completeness', weight: 30, score: 0, maxScore: 30, detail: 'No active services registered yet' },
        { key: 'runbooks', label: 'Runbook Verification', weight: 30, score: 0, maxScore: 30, detail: 'No active services registered yet' },
        { key: 'dependencies', label: 'Dependency Documentation', weight: 20, score: 0, maxScore: 20, detail: 'No active services registered yet' },
        { key: 'hygiene', label: 'Review Hygiene', weight: 20, score: 0, maxScore: 20, detail: 'No runbooks created yet' }
      ],
      missingItems: [{ type: 'service', message: 'Register at least one active service to compute readiness.' }]
    };
  }

  // 1. Ownership Completeness (30%)
  let ownedCount = 0;
  for (const svc of activeServices) {
    const hasOwner = Boolean(svc.ownerId);
    const hasDescription = Boolean(svc.description && svc.description.trim().length > 0);
    if (hasOwner && hasDescription) {
      ownedCount++;
    } else {
      missingItems.push({
        type: 'service',
        entityId: svc._id.toString(),
        entityName: svc.name,
        message: `${svc.name} is missing ${!hasOwner ? 'an owner' : 'a service description'}.`
      });
    }
  }
  const ownershipScore = Math.round((ownedCount / totalServices) * 30);

  // 2. Runbook Verification (30%)
  const verifiedServiceIds = new Set();
  for (const rb of activeRunbooks) {
    if (rb.status === 'verified') {
      for (const sid of rb.serviceIds || []) {
        verifiedServiceIds.add(sid.toString());
      }
    }
  }
  let verifiedSvcCount = 0;
  for (const svc of activeServices) {
    if (verifiedServiceIds.has(svc._id.toString())) {
      verifiedSvcCount++;
    } else {
      missingItems.push({
        type: 'runbook',
        entityId: svc._id.toString(),
        entityName: svc.name,
        message: `${svc.name} has no verified runbook.`
      });
    }
  }
  const runbookScore = Math.round((verifiedSvcCount / totalServices) * 30);

  // 3. Dependency Documentation (20%)
  const servicesWithDeps = new Set();
  for (const dep of dependencies) {
    servicesWithDeps.add(dep.sourceServiceId.toString());
    servicesWithDeps.add(dep.targetServiceId.toString());
  }
  let documentedDepCount = 0;
  for (const svc of activeServices) {
    const isStandalone = (svc.tags || []).some((t) => t.toLowerCase() === 'standalone');
    if (servicesWithDeps.has(svc._id.toString()) || isStandalone) {
      documentedDepCount++;
    } else {
      missingItems.push({
        type: 'dependency',
        entityId: svc._id.toString(),
        entityName: svc.name,
        message: `${svc.name} has no documented dependencies (add links or tag 'standalone').`
      });
    }
  }
  const dependencyScore = Math.round((documentedDepCount / totalServices) * 20);

  // 4. Review Hygiene (20%)
  let hygieneScore = 0;
  if (activeRunbooks.length > 0) {
    const needsReviewRunbooks = activeRunbooks.filter((rb) => rb.status === 'needs-review');
    for (const rb of needsReviewRunbooks) {
      missingItems.push({
        type: 'review',
        entityId: rb._id.toString(),
        entityName: rb.title,
        message: `Runbook "${rb.title}" is flagged as needs-review.`
      });
    }
    const cleanCount = activeRunbooks.length - needsReviewRunbooks.length;
    hygieneScore = Math.round((cleanCount / activeRunbooks.length) * 20);
  }

  const overallScore = ownershipScore + runbookScore + dependencyScore + hygieneScore;
  const grade = overallScore >= 80 ? 'Healthy' : overallScore >= 50 ? 'Needs Attention' : 'At Risk';

  return {
    overallScore,
    grade,
    components: [
      {
        key: 'ownership',
        label: 'Ownership Completeness',
        weight: 30,
        score: ownershipScore,
        maxScore: 30,
        detail: `${ownedCount}/${totalServices} active services have owner & description`
      },
      {
        key: 'runbooks',
        label: 'Runbook Verification',
        weight: 30,
        score: runbookScore,
        maxScore: 30,
        detail: `${verifiedSvcCount}/${totalServices} active services have a verified runbook`
      },
      {
        key: 'dependencies',
        label: 'Dependency Documentation',
        weight: 20,
        score: dependencyScore,
        maxScore: 20,
        detail: `${documentedDepCount}/${totalServices} active services have documented topology`
      },
      {
        key: 'hygiene',
        label: 'Review Hygiene',
        weight: 20,
        score: hygieneScore,
        maxScore: 20,
        detail: activeRunbooks.length
          ? `${activeRunbooks.filter((r) => r.status !== 'needs-review').length}/${activeRunbooks.length} runbooks clear of review flags`
          : 'No runbooks created yet'
      }
    ],
    missingItems: missingItems.slice(0, 10)
  };
}
