import { z } from 'zod';

const objectIdString = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid ObjectId');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(['admin', 'engineer']).optional().default('engineer')
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required')
});

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Service name must be at least 2 characters').max(100),
  description: z.string().trim().max(1000).optional().default(''),
  ownerId: objectIdString.optional(),
  environment: z.enum(['production', 'staging', 'development']).default('production'),
  criticality: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
  status: z.enum(['active', 'deprecated', 'archived']).optional().default('active'),
  tags: z.array(z.string().trim().min(1).max(40)).optional().default([])
});

export const updateServiceSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(1000).optional(),
  ownerId: objectIdString.optional(),
  environment: z.enum(['production', 'staging', 'development']).optional(),
  criticality: z.enum(['critical', 'high', 'medium', 'low']).optional(),
  status: z.enum(['active', 'deprecated', 'archived']).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).optional()
});

export const createDependencySchema = z.object({
  targetServiceId: objectIdString,
  relationshipType: z.enum(['runtime', 'data', 'auth', 'async', 'infrastructure']).default('runtime'),
  description: z.string().trim().max(300).optional().default('')
});

export const createRunbookSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
  summary: z.string().trim().min(3, 'Summary is required').max(500),
  content: z.string().trim().min(5, 'Runbook content is required'),
  serviceIds: z.array(objectIdString).optional().default([]),
  status: z.enum(['draft', 'verified', 'needs-review', 'archived']).optional().default('draft')
});

export const updateRunbookSchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),
  summary: z.string().trim().min(3).max(500).optional(),
  content: z.string().trim().min(5).optional(),
  serviceIds: z.array(objectIdString).optional(),
  status: z.enum(['draft', 'verified', 'needs-review', 'archived']).optional(),
  reviewReason: z.string().trim().max(300).optional()
});

export const createChangeSchema = z.object({
  serviceId: objectIdString,
  title: z.string().trim().min(3, 'Change title must be at least 3 characters').max(150),
  description: z.string().trim().max(1500).optional().default(''),
  changeType: z
    .enum(['deployment', 'config', 'schema', 'infrastructure', 'rollback', 'other'])
    .default('deployment'),
  occurredAt: z.string().datetime().optional()
});
