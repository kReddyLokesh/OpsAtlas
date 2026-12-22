import { describe, expect, it } from 'vitest';
import { extractErrorMessage } from '../src/services/api.js';

describe('extractErrorMessage', () => {
  it('formats validation details when present', () => {
    const err = {
      response: {
        data: {
          message: 'Validation failed',
          details: [{ field: 'name', message: 'Required' }]
        }
      }
    };
    expect(extractErrorMessage(err)).toBe('Validation failed: name Required');
  });

  it('falls back to error message when response data is absent', () => {
    expect(extractErrorMessage(new Error('Network Error'))).toBe('Network Error');
  });
});
