/**
 * API Client Integration Tests
 * Phase 6 - Step 6.3: API Client Implementation
 *
 * These tests verify that the API client is properly structured and can be imported.
 * They do NOT make real HTTP requests to the backend.
 */

import { describe, it, expect } from '@jest/globals';

describe('API Client Module Structure', () => {
  it('should export all API functions', async () => {
    const api = await import('../index');
    
    expect(typeof api.getHealth).toBe('function');
    expect(typeof api.getCategories).toBe('function');
    expect(typeof api.predictImage).toBe('function');
    expect(typeof api.predictBatch).toBe('function');
  });

  it('should export apiClient instance', async () => {
    const { apiClient } = await import('../client');
    
    expect(apiClient).toBeDefined();
    expect(apiClient.defaults.baseURL).toBeDefined();
    expect(apiClient.defaults.timeout).toBeDefined();
  });

  it('should export ApiError class', async () => {
    const { ApiError } = await import('../../utils/apiError');
    
    expect(ApiError).toBeDefined();
    expect(typeof ApiError).toBe('function');
  });
});

describe('API Types', () => {
  it('should export all type definitions', async () => {
    const types = await import('../../types/api');
    
    // This test verifies that the types module loads without errors
    expect(types).toBeDefined();
  });
});
