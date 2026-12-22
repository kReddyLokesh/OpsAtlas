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
 * Populates OpsAtlas with clearly labelled sample engineering data for local demo/testing.
 * Note: All records are sample data; no live cloud-provider integrations are implied.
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
  const [alice, bob] = await User.create([
    { name: 'Alice Chen (Sample)', email: 'alice@opsatlas.local', passwordHash, role: 'admin' },
    { name: 'Bob Rivera (Sample)', email: 'bob@opsatlas.local', passwordHash, role: 'engineer' }
  ]);

  const [authSvc, userDb, billingSvc, apiGateway, checkoutWeb, notifWorker] = await Service.create([
    {
      name: 'auth-service',
      description: 'Issues and verifies JWT access tokens and session claims.',
      ownerId: alice._id,
      environment: 'production',
      criticality: 'critical',
      status: 'active',
      tags: ['sample', 'security', 'core']
    },
    {
      name: 'user-postgres',
      description: 'Primary relational store for user profiles and credentials.',
      ownerId: alice._id,
      environment: 'production',
      criticality: 'critical',
      status: 'active',
      tags: ['sample', 'database']
    },
    {
      name: 'billing-api',
      description: 'Handles invoices, subscriptions, and payment webhooks.',
      ownerId: bob._id,
      environment: 'production',
      criticality: 'high',
      status: 'active',
      tags: ['sample', 'payments']
    },
    {
      name: 'api-gateway',
      description: 'Edge reverse proxy routing external traffic to internal microservices.',
      ownerId: alice._id,
      environment: 'production',
      criticality: 'critical',
      status: 'active',
      tags: ['sample', 'edge']
    },
    {
      name: 'checkout-frontend',
      description: 'Customer-facing React checkout experience.',
      ownerId: bob._id,
      environment: 'production',
      criticality: 'high',
      status: 'active',
      tags: ['sample', 'web']
    },
    {
      name: 'notification-worker',
      description: 'Async email and webhook dispatcher for billing receipts.',
      ownerId: bob._id,
      environment: 'staging',
      criticality: 'medium',
      status: 'active',
      tags: ['sample', 'worker']
    }
  ]);

  // Directed edges: sourceServiceId depends on targetServiceId
  await Dependency.create([
    {
      sourceServiceId: authSvc._id,
      targetServiceId: userDb._id,
      relationshipType: 'data',
      description: 'Reads user credentials and roles'
    },
    {
      sourceServiceId: apiGateway._id,
      targetServiceId: authSvc._id,
      relationshipType: 'auth',
      description: 'Validates bearer tokens on inbound requests'
    },
    {
      sourceServiceId: billingSvc._id,
      targetServiceId: authSvc._id,
      relationshipType: 'auth',
      description: 'Verifies service-to-service JWT claims'
    },
    {
      sourceServiceId: checkoutWeb._id,
      targetServiceId: apiGateway._id,
      relationshipType: 'runtime',
      description: 'Calls /api/checkout and /api/billing via gateway'
    },
    {
      sourceServiceId: notifWorker._id,
      targetServiceId: billingSvc._id,
      relationshipType: 'async',
      description: 'Consumes invoice.paid events'
    }
  ]);

  await Runbook.create([
    {
      title: 'Auth Service Token Signing Key Rotation',
      summary: 'Zero-downtime JWKS rotation procedure and rollback steps.',
      content:
        '1. Publish secondary public key.\n2. Roll auth-service pods.\n3. Verify api-gateway and billing-api accept new kid.\n4. Retire old key after TTL.',
      serviceIds: [authSvc._id, apiGateway._id],
      status: 'verified',
      lastReviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5),
      createdBy: alice._id
    },
    {
      title: 'User Postgres Failover & Read-Replica Promotion',
      summary: 'Steps to promote standby replica if primary DB becomes unreachable.',
      content:
        '1. Confirm primary health check failure.\n2. Promote standby.\n3. Update connection pooler DNS.\n4. Verify auth-service login latency.',
      serviceIds: [userDb._id, authSvc._id],
      status: 'needs-review',
      reviewReason: 'Impacted by schema change "Add MFA recovery_codes column" on user-postgres',
      lastReviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20),
      createdBy: alice._id
    },
    {
      title: 'Billing Webhook Dead-Letter Replay',
      summary: 'How to inspect and replay failed payment webhook events.',
      content:
        '1. Inspect DLQ depth.\n2. Validate billing-api idempotency keys.\n3. Replay batch and confirm notification-worker receipts.',
      serviceIds: [billingSvc._id, notifWorker._id],
      status: 'verified',
      lastReviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2),
      createdBy: bob._id
    }
  ]);

  const sampleChange = await ChangeEvent.create({
    serviceId: userDb._id,
    title: 'Add MFA recovery_codes column',
    description: 'Backward-compatible migration adding nullable recovery_codes JSONB column.',
    changeType: 'schema',
    createdBy: alice._id,
    occurredAt: new Date(Date.now() - 1000 * 60 * 90)
  });

  await ActivityLog.create([
    {
      actorId: alice._id,
      action: 'change.recorded',
      entityType: 'change',
      entityId: sampleChange._id,
      metadata: { serviceName: 'user-postgres', title: sampleChange.title }
    }
  ]);

  console.log('Sample data seeded successfully.');
  console.log('Demo login: alice@opsatlas.local / DemoPass123!');
  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
