import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { ChangeEvent } from '../models/ChangeEvent.js';
import { Dependency } from '../models/Dependency.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';

/**
 * Populates OpsAtlas with a realistic engineering-operations dataset for local demo/testing.
 */
async function seed() {
  await connectDB(env.mongoUri);
  console.log('Connected to MongoDB for seeding...');

  await Promise.all([
    User.deleteMany({}),
    Service.deleteMany({}),
    Dependency.deleteMany({}),
    Runbook.deleteMany({}),
    ChangeEvent.deleteMany({}),
    ActivityLog.deleteMany({})
  ]);

  const passwordHash = await bcrypt.hash('DemoPass123!', 10);
  const [alice, bob, priya, marcus] = await User.create([
    { name: 'Alice Chen', email: 'alice@opsatlas.local', passwordHash, role: 'admin' },
    { name: 'Bob Rivera', email: 'bob@opsatlas.local', passwordHash, role: 'engineer' },
    { name: 'Priya Nair', email: 'priya@opsatlas.local', passwordHash, role: 'engineer' },
    { name: 'Marcus Vance', email: 'marcus@opsatlas.local', passwordHash, role: 'engineer' }
  ]);

  const [
    apiGateway,
    authSvc,
    userDb,
    billingApi,
    ordersSvc,
    checkoutWeb,
    notifWorker,
    analyticsPipeline,
    legacyXmlAdapter
  ] = await Service.create([
    {
      name: 'api-gateway',
      description: 'Edge reverse proxy handling TLS termination, rate limiting, and JWT verification.',
      ownerId: alice._id,
      environment: 'production',
      criticality: 'critical',
      status: 'active',
      tags: ['edge', 'proxy', 'core']
    },
    {
      name: 'auth-service',
      description: 'Issues and verifies OAuth2/JWT access tokens and manages MFA sessions.',
      ownerId: alice._id,
      environment: 'production',
      criticality: 'critical',
      status: 'active',
      tags: ['security', 'identity', 'core']
    },
    {
      name: 'user-postgres',
      description: 'Primary PostgreSQL cluster storing user accounts, credentials, and RBAC roles.',
      ownerId: priya._id,
      environment: 'production',
      criticality: 'critical',
      status: 'active',
      tags: ['database', 'postgres']
    },
    {
      name: 'billing-api',
      description: 'Processes payment intents, invoices, refunds, and Stripe webhook events.',
      ownerId: bob._id,
      environment: 'production',
      criticality: 'high',
      status: 'active',
      tags: ['payments', 'billing']
    },
    {
      name: 'orders-service',
      description: 'Manages cart checkout state, inventory reservations, and order lifecycle.',
      ownerId: bob._id,
      environment: 'production',
      criticality: 'high',
      status: 'active',
      tags: ['commerce', 'orders']
    },
    {
      name: 'checkout-web',
      description: 'Customer-facing React checkout and subscription management portal.',
      ownerId: marcus._id,
      environment: 'production',
      criticality: 'high',
      status: 'active',
      tags: ['frontend', 'web']
    },
    {
      name: 'notification-worker',
      description: 'Async queue worker dispatching transactional emails, receipts, and SMS alerts.',
      ownerId: bob._id,
      environment: 'production',
      criticality: 'medium',
      status: 'active',
      tags: ['worker', 'messaging']
    },
    {
      name: 'analytics-pipeline',
      description: 'Nightly batch ETL job aggregating anonymized order and revenue metrics.',
      ownerId: priya._id,
      environment: 'staging',
      criticality: 'low',
      status: 'active',
      tags: ['data', 'etl']
    },
    {
      name: 'legacy-xml-adapter',
      description: 'Deprecated partner XML feed adapter scheduled for retirement.',
      ownerId: marcus._id,
      environment: 'development',
      criticality: 'low',
      status: 'deprecated',
      tags: ['legacy', 'standalone']
    }
  ]);

  // Directed edges: sourceServiceId depends on targetServiceId
  await Dependency.create([
    {
      sourceServiceId: authSvc._id,
      targetServiceId: userDb._id,
      relationshipType: 'data',
      description: 'Reads user credentials and RBAC claims'
    },
    {
      sourceServiceId: apiGateway._id,
      targetServiceId: authSvc._id,
      relationshipType: 'auth',
      description: 'Validates bearer JWTs on inbound requests'
    },
    {
      sourceServiceId: billingApi._id,
      targetServiceId: authSvc._id,
      relationshipType: 'auth',
      description: 'Verifies service-to-service JWT claims'
    },
    {
      sourceServiceId: ordersSvc._id,
      targetServiceId: authSvc._id,
      relationshipType: 'auth',
      description: 'Authorizes customer order mutations'
    },
    {
      sourceServiceId: ordersSvc._id,
      targetServiceId: billingApi._id,
      relationshipType: 'runtime',
      description: 'Creates payment intents during checkout'
    },
    {
      sourceServiceId: checkoutWeb._id,
      targetServiceId: apiGateway._id,
      relationshipType: 'runtime',
      description: 'Routes all storefront API traffic'
    },
    {
      sourceServiceId: checkoutWeb._id,
      targetServiceId: ordersSvc._id,
      relationshipType: 'runtime',
      description: 'Submits checkout carts and polls order status'
    },
    {
      sourceServiceId: notifWorker._id,
      targetServiceId: billingApi._id,
      relationshipType: 'async',
      description: 'Consumes invoice.paid webhook events'
    },
    {
      sourceServiceId: notifWorker._id,
      targetServiceId: ordersSvc._id,
      relationshipType: 'async',
      description: 'Consumes order.confirmed events'
    },
    {
      sourceServiceId: analyticsPipeline._id,
      targetServiceId: ordersSvc._id,
      relationshipType: 'data',
      description: 'Reads nightly order snapshots'
    }
  ]);

  await Runbook.create([
    {
      title: 'Auth Service JWKS Key Rotation',
      summary: 'Zero-downtime signing key rotation and token verification checklist.',
      content:
        '1. Publish secondary public key to JWKS endpoint.\n2. Roll auth-service pods.\n3. Verify api-gateway, billing-api, and orders-service accept new kid.\n4. Retire previous key after 24h TTL.',
      serviceIds: [authSvc._id, apiGateway._id],
      status: 'verified',
      lastReviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4),
      createdBy: alice._id
    },
    {
      title: 'User Postgres Primary Failover',
      summary: 'Steps to promote standby replica if primary database becomes unreachable.',
      content:
        '1. Confirm primary health check failure in monitoring.\n2. Promote standby replica.\n3. Update PgBouncer connection pooler DNS.\n4. Verify auth-service login latency.',
      serviceIds: [userDb._id, authSvc._id],
      status: 'needs-review',
      reviewReason: 'Impacted by schema change "Add MFA recovery_codes index" on user-postgres',
      lastReviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 18),
      createdBy: priya._id
    },
    {
      title: 'Billing Webhook Dead-Letter Replay',
      summary: 'Inspect and safely replay failed payment webhook events from DLQ.',
      content:
        '1. Inspect DLQ depth and error payloads.\n2. Confirm billing-api idempotency keys are intact.\n3. Replay batch and verify notification-worker receipt delivery.',
      serviceIds: [billingApi._id, notifWorker._id],
      status: 'verified',
      lastReviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2),
      createdBy: bob._id
    },
    {
      title: 'API Gateway Rate-Limit Incident Playbook',
      summary: 'Mitigate traffic spikes and adjust per-tenant burst thresholds.',
      content:
        '1. Check 429 rate-limit metrics per route.\n2. Identify offending IP or API client.\n3. Apply temporary edge WAF rule if abusive.\n4. Confirm checkout-web error rate returns below 0.5%.',
      serviceIds: [apiGateway._id, checkoutWeb._id],
      status: 'verified',
      lastReviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6),
      createdBy: alice._id
    },
    {
      title: 'Orders Service Inventory Lock Recovery',
      summary: 'Release stale inventory reservation locks after failed checkouts.',
      content:
        '1. Query reservations stuck in PENDING > 15m.\n2. Cross-check payment intent status in billing-api.\n3. Run release-stale-locks CLI with --dry-run first.',
      serviceIds: [ordersSvc._id, billingApi._id],
      status: 'needs-review',
      reviewReason: 'Impacted by deployment change "Enable optimistic locking on reservations" on orders-service',
      lastReviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14),
      createdBy: bob._id
    },
    {
      title: 'Analytics ETL Backfill Procedure',
      summary: 'Re-run daily order aggregation for a missed date range.',
      content:
        '1. Pause scheduled cron trigger.\n2. Run backfill job with --start-date and --end-date.\n3. Validate row counts against orders-service.',
      serviceIds: [analyticsPipeline._id],
      status: 'draft',
      createdBy: priya._id
    }
  ]);

  const [change1, change2, change3, change4] = await ChangeEvent.create([
    {
      serviceId: userDb._id,
      title: 'Add MFA recovery_codes index',
      description: 'Online concurrent index creation on user_mfa_tokens(user_id).',
      changeType: 'schema',
      createdBy: priya._id,
      occurredAt: new Date(Date.now() - 1000 * 60 * 45)
    },
    {
      serviceId: ordersSvc._id,
      title: 'Enable optimistic locking on reservations',
      description: 'Added version column check to prevent double-booking during peak flash sales.',
      changeType: 'deployment',
      createdBy: bob._id,
      occurredAt: new Date(Date.now() - 1000 * 60 * 60 * 5)
    },
    {
      serviceId: apiGateway._id,
      title: 'Increase /api/checkout timeout to 15s',
      description: 'Adjusted upstream proxy read timeout for multi-item cart settlements.',
      changeType: 'config',
      createdBy: alice._id,
      occurredAt: new Date(Date.now() - 1000 * 60 * 60 * 24)
    },
    {
      serviceId: billingApi._id,
      title: 'Upgrade Stripe SDK to v17.4',
      description: 'Minor SDK upgrade with updated webhook signature verification.',
      changeType: 'deployment',
      createdBy: bob._id,
      occurredAt: new Date(Date.now() - 1000 * 60 * 60 * 48)
    }
  ]);

  await ActivityLog.create([
    {
      actorId: priya._id,
      action: 'change.recorded',
      entityType: 'change',
      entityId: change1._id,
      metadata: { serviceName: 'user-postgres', title: change1.title }
    },
    {
      actorId: bob._id,
      action: 'change.recorded',
      entityType: 'change',
      entityId: change2._id,
      metadata: { serviceName: 'orders-service', title: change2.title }
    },
    {
      actorId: alice._id,
      action: 'runbook.updated',
      entityType: 'runbook',
      entityId: apiGateway._id,
      metadata: { title: 'API Gateway Rate-Limit Incident Playbook', status: 'verified' }
    },
    {
      actorId: alice._id,
      action: 'change.recorded',
      entityType: 'change',
      entityId: change3._id,
      metadata: { serviceName: 'api-gateway', title: change3.title }
    },
    {
      actorId: marcus._id,
      action: 'service.updated',
      entityType: 'service',
      entityId: legacyXmlAdapter._id,
      metadata: { name: 'legacy-xml-adapter', status: 'deprecated' }
    },
    {
      actorId: bob._id,
      action: 'change.recorded',
      entityType: 'change',
      entityId: change4._id,
      metadata: { serviceName: 'billing-api', title: change4.title }
    }
  ]);

  console.log('Seeded 4 users, 9 services, 10 dependencies, 6 runbooks, and 4 change events.');
  console.log('Demo login: alice@opsatlas.local / DemoPass123!');
  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
