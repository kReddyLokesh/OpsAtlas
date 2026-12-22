import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { ChangeEvent } from '../src/models/ChangeEvent.js';
import { Dependency } from '../src/models/Dependency.js';
import { Runbook } from '../src/models/Runbook.js';
import { Service } from '../src/models/Service.js';
import { User } from '../src/models/User.js';

const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/opsatlas_test';

describe('OpsAtlas API Integration Tests', () => {
  let token;
  let userId;

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Service.deleteMany({}),
      Dependency.deleteMany({}),
      Runbook.deleteMany({}),
      ChangeEvent.deleteMany({}),
      ActivityLog.deleteMany({})
    ]);

    const res = await request(app).post('/api/auth/register').send({
      name: 'Test Engineer',
      email: 'test@opsatlas.local',
      password: 'Password123!',
      role: 'engineer'
    });
    token = res.body.token;
    userId = res.body.user.id;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('rejects duplicate email registration and invalid login password', async () => {
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: 'test@opsatlas.local',
      password: 'Password123!'
    });
    expect(dupRes.status).toBe(409);

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'test@opsatlas.local',
      password: 'WrongPassword'
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'test@opsatlas.local',
      password: 'Password123!'
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.token).toBeTruthy();
  });

  it('rejects missing, invalid, and expired JWT tokens on protected endpoints', async () => {
    const noToken = await request(app).get('/api/services');
    expect(noToken.status).toBe(401);

    const badToken = await request(app)
      .get('/api/services')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(badToken.status).toBe(401);

    const expiredToken = jwt.sign({ sub: userId }, env.jwtSecret, { expiresIn: '-1s' });
    const expRes = await request(app)
      .get('/api/services')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expRes.status).toBe(401);
  });

  it('creates, searches, filters, updates, and archives services with validation', async () => {
    const invalid = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'x' });
    expect(invalid.status).toBe(400);

    const created = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'billing-api',
        description: 'Handles invoices and payments',
        environment: 'production',
        criticality: 'critical',
        tags: ['payments']
      });
    expect(created.status).toBe(201);
    const serviceId = created.body.service.id;

    const searchRes = await request(app)
      .get('/api/services?q=billing&environment=production&criticality=critical')
      .set('Authorization', `Bearer ${token}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.services).toHaveLength(1);

    const patchRes = await request(app)
      .patch(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Updated billing description' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.service.description).toBe('Updated billing description');

    const archiveRes = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.service.status).toBe('archived');
  });

  it('enforces dependency integrity (no self-links, no duplicates, safe cycle handling)', async () => {
    const s1 = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'user-db', environment: 'production', criticality: 'critical' });
    const s2 = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'auth-api', environment: 'production', criticality: 'critical' });

    const id1 = s1.body.service.id;
    const id2 = s2.body.service.id;

    // Self-dependency rejected
    const selfDep = await request(app)
      .post(`/api/services/${id1}/dependencies`)
      .set('Authorization', `Bearer ${token}`)
      .send({ targetServiceId: id1, relationshipType: 'runtime' });
    expect(selfDep.status).toBe(400);

    // Valid dependency: auth-api depends on user-db
    const depRes = await request(app)
      .post(`/api/services/${id2}/dependencies`)
      .set('Authorization', `Bearer ${token}`)
      .send({ targetServiceId: id1, relationshipType: 'data' });
    expect(depRes.status).toBe(201);

    // Duplicate dependency rejected
    const dupDep = await request(app)
      .post(`/api/services/${id2}/dependencies`)
      .set('Authorization', `Bearer ${token}`)
      .send({ targetServiceId: id1, relationshipType: 'data' });
    expect(dupDep.status).toBe(409);

    // Cycle warning when adding reverse edge user-db -> auth-api
    const cycleDep = await request(app)
      .post(`/api/services/${id1}/dependencies`)
      .set('Authorization', `Bearer ${token}`)
      .send({ targetServiceId: id2, relationshipType: 'auth' });
    expect(cycleDep.status).toBe(201);
    expect(cycleDep.body.warning).toContain('Cycle detected');
  });

  it('executes full change-impact workflow: flags linked runbooks and updates dashboard counts', async () => {
    const dbRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'user-db', description: 'Primary DB', environment: 'production', criticality: 'critical' });
    const authRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'auth-svc', description: 'Auth service', environment: 'production', criticality: 'critical' });
    const gwRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'api-gateway', description: 'Edge gateway', environment: 'production', criticality: 'high' });

    const dbId = dbRes.body.service.id;
    const authId = authRes.body.service.id;
    const gwId = gwRes.body.service.id;

    // api-gateway -> auth-svc -> user-db
    await request(app)
      .post(`/api/services/${authId}/dependencies`)
      .set('Authorization', `Bearer ${token}`)
      .send({ targetServiceId: dbId, relationshipType: 'data' });
    await request(app)
      .post(`/api/services/${gwId}/dependencies`)
      .set('Authorization', `Bearer ${token}`)
      .send({ targetServiceId: authId, relationshipType: 'auth' });

    // Create a verified runbook linked to api-gateway
    const rbRes = await request(app)
      .post('/api/runbooks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Gateway Auth Failover',
        summary: 'Steps when auth-svc is degraded',
        content: '1. Check auth-svc health\n2. Enable fallback cache',
        serviceIds: [gwId],
        status: 'verified'
      });
    expect(rbRes.status).toBe(201);
    const rbId = rbRes.body.runbook.id;

    // Record change on user-db
    const chRes = await request(app)
      .post('/api/changes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId: dbId,
        title: 'Alter users index',
        changeType: 'schema'
      });
    expect(chRes.status).toBe(201);
    expect(chRes.body.impact.affectedServices.map((s) => s.name)).toEqual(['auth-svc', 'api-gateway']);
    expect(chRes.body.impact.impactedRunbooks).toHaveLength(1);
    expect(chRes.body.impact.impactedRunbooks[0].status).toBe('needs-review');

    // Repeatable GET /api/changes/:id/impact
    const repeatRes = await request(app)
      .get(`/api/changes/${chRes.body.change.id}/impact`)
      .set('Authorization', `Bearer ${token}`);
    expect(repeatRes.status).toBe(200);
    expect(repeatRes.body.impact.affectedServices).toHaveLength(2);

    // Dashboard summary reflects counts
    const dashRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.counts.activeServices).toBe(3);
    expect(dashRes.body.counts.totalDependencies).toBe(2);
    expect(dashRes.body.counts.needsReviewCount).toBe(1);
    expect(dashRes.body.readiness.overallScore).toBeGreaterThan(0);

    // Mark runbook reviewed again -> verified
    const verifyRes = await request(app)
      .patch(`/api/runbooks/${rbId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'verified' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.runbook.status).toBe('verified');
    expect(verifyRes.body.runbook.lastReviewedAt).toBeTruthy();
  });
});
