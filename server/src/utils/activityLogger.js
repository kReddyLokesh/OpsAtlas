import { ActivityLog } from '../models/ActivityLog.js';

export async function logActivity({ actorId, action, entityType, entityId, metadata = {} }) {
  try {
    await ActivityLog.create({
      actorId,
      action,
      entityType,
      entityId,
      metadata
    });
  } catch (err) {
    // Non-blocking audit log failure should not crash primary operation
    console.error('ActivityLog write failed:', err.message);
  }
}
