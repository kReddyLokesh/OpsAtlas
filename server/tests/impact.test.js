import { describe, expect, it } from 'vitest';
import { findDownstreamAffectedServices } from '../src/services/impactService.js';

describe('findDownstreamAffectedServices (BFS reverse traversal)', () => {
  it('traverses a linear dependency chain and computes hop depths', () => {
    // C depends on B, B depends on A => change on A affects B (depth 1) and C (depth 2)
    const deps = [
      { sourceServiceId: 'B', targetServiceId: 'A', relationshipType: 'runtime' },
      { sourceServiceId: 'C', targetServiceId: 'B', relationshipType: 'data' }
    ];

    const { affected, cycleDetected } = findDownstreamAffectedServices('A', deps);
    expect(cycleDetected).toBe(false);
    expect(affected).toEqual([
      { serviceId: 'B', depth: 1, viaServiceId: 'A', relationshipType: 'runtime' },
      { serviceId: 'C', depth: 2, viaServiceId: 'B', relationshipType: 'data' }
    ]);
  });

  it('handles branching diamond graphs without duplicate affected services', () => {
    // B -> A, C -> A, D -> B, D -> C
    const deps = [
      { sourceServiceId: 'B', targetServiceId: 'A', relationshipType: 'auth' },
      { sourceServiceId: 'C', targetServiceId: 'A', relationshipType: 'runtime' },
      { sourceServiceId: 'D', targetServiceId: 'B', relationshipType: 'runtime' },
      { sourceServiceId: 'D', targetServiceId: 'C', relationshipType: 'runtime' }
    ];

    const { affected, cycleDetected } = findDownstreamAffectedServices('A', deps);
    const ids = affected.map((s) => s.serviceId);
    expect(ids).toEqual(['B', 'C', 'D']);
    expect(new Set(ids).size).toBe(3);
    expect(cycleDetected).toBe(true); // D is reached a second time via C and skipped by visited set
  });

  it('terminates safely on cyclic dependencies', () => {
    // B -> A, C -> B, A -> C
    const deps = [
      { sourceServiceId: 'B', targetServiceId: 'A', relationshipType: 'runtime' },
      { sourceServiceId: 'C', targetServiceId: 'B', relationshipType: 'runtime' },
      { sourceServiceId: 'A', targetServiceId: 'C', relationshipType: 'runtime' }
    ];

    const { affected, cycleDetected } = findDownstreamAffectedServices('A', deps);
    expect(cycleDetected).toBe(true);
    expect(affected.map((s) => s.serviceId)).toEqual(['B', 'C']);
  });

  it('returns empty list for a disconnected or leaf provider service', () => {
    const deps = [
      { sourceServiceId: 'A', targetServiceId: 'X', relationshipType: 'runtime' }
    ];

    const { affected, cycleDetected } = findDownstreamAffectedServices('A', deps);
    expect(cycleDetected).toBe(false);
    expect(affected).toEqual([]);
  });
});
