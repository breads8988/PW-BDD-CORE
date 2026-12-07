import { test, expect } from '@playwright/test';
import { authFileFor, defineProject, need, resolveRole, urlPath, withCleanup } from '@breads8988/pw-core';
import project from '../../project.config';

// Unit tests of the core helpers that decide things without a browser.

test.describe('resolveRole', () => {
  test('a role tag picks that role', () => {
    expect(resolveRole(project, ['@smoke', '@staff'])).toBe('staff');
  });

  test('no role tag and no defaultRole: logged out', () => {
    expect(resolveRole(project, ['@smoke'])).toBeUndefined();
  });

  test('no role tag with a defaultRole: the default role', () => {
    const projectWithDefaultRole = defineProject({
      name: 'Demo with default role',
      envs: { local: project.baseURL },
      roles: ['admin', 'staff'],
      defaultRole: 'staff',
      login: project.login,
    });

    expect(resolveRole(projectWithDefaultRole, [])).toBe('staff');
    expect(resolveRole(projectWithDefaultRole, ['@admin'])).toBe('admin');
  });

  test('two role tags are an error', () => {
    expect(() => resolveRole(project, ['@admin', '@staff'])).toThrow(
      'A test can have only one role tag, found: @admin, @staff',
    );
  });
});

test.describe('authFileFor', () => {
  test('a role without credentials explains why its session is missing', () => {
    expect(project.hasCredentials('viewer')).toBe(false);
    expect(() => authFileFor(project, 'viewer')).toThrow(/VIEWER_USERNAME \/ VIEWER_PASSWORD/);
  });
});

test.describe('need', () => {
  test('returns the value when it is set', () => {
    expect(need('CL-001', 'claimId')).toBe('CL-001');
  });

  test('throws a clear error when it is not set', () => {
    expect(() => { need(undefined, 'claimId'); }).toThrow('ctx.claimId is not set');
  });
});

test.describe('urlPath', () => {
  test('encodes special characters', () => {
    expect(urlPath('/files/:name', { name: 'a/b c?' })).toBe('/files/a%2Fb%20c%3F');
  });

  test('a missing param throws', () => {
    expect(() => urlPath('/orders/:id', {})).toThrow('missing param "id"');
  });

  test('an unused param throws', () => {
    expect(() => urlPath('/orders/:id', { id: 'CL-001', status: 'open' })).toThrow('unused param(s): status');
  });

  test('a port in an absolute URL is left intact', () => {
    expect(urlPath('http://localhost:8080/orders/:id', { id: 'CL-001' })).toBe(
      'http://localhost:8080/orders/CL-001',
    );
  });

  test('":toString" with {} throws instead of returning the inherited method', () => {
    expect(() => urlPath('/users/:toString', {})).toThrow('missing param "toString"');
  });
});

test.describe('withCleanup', () => {
  test('removes created items newest first, and a failed removal does not fail the test', async () => {
    const removedItems: string[] = [];

    await withCleanup(
      async (createItem) => {
        await createItem('first');
        await createItem('second');
        await createItem('third');
      },
      (name: string) => Promise.resolve(name),
      (name) => {
        if (name === 'second') {
          return Promise.reject(new Error('server refused'));
        }
        removedItems.push(name);
        return Promise.resolve();
      },
    );

    expect(removedItems).toEqual(['third', 'first']);
  });
});
