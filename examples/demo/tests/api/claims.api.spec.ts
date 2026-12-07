import { z } from 'zod';
import { ApiClient, ApiError, loginWithApi } from '@breads8988/pw-core';
import { test, expect } from '../../src/fixtures';
import { ClaimsApi } from '../../src/api/claims.api';
import project from '../../project.config';

class ThrowawayApi extends ApiClient {
  conflictingBody() {
    return this.post('/api/contact', { name: 'x' }, z.unknown(), { form: { name: 'x' } });
  }
}

// API tests use the same fixtures and the same role tags as the BDD scenarios.

test.describe('session by role tag', () => {
  test('a test tagged @admin calls the API as admin', { tag: '@admin' }, async ({ claimsApi }) => {
    const sessionUser = await claimsApi.me();
    expect(sessionUser.role).toBe('admin');
  });

  test('a test tagged @staff calls the API as staff', { tag: '@staff' }, async ({ claimsApi }) => {
    const sessionUser = await claimsApi.me();
    expect(sessionUser.role).toBe('staff');
  });

  test('a test without a role tag is logged out', async ({ claimsApi }) => {
    await expect(claimsApi.me()).rejects.toMatchObject({ name: 'ApiError', status: 401 });
  });
});

test.describe('ApiClient', () => {
  test('create, read and delete a claim (204 parsed as undefined)', { tag: '@admin' }, async ({ claimsApi }) => {
    const createdClaim = await claimsApi.createClaim({ requester: 'Jane Smith' });
    expect(createdClaim.status).toBe('open');

    const readClaim = await claimsApi.getClaim(createdClaim.id);
    expect(readClaim).toEqual(createdClaim);

    await expect(claimsApi.deleteClaim(createdClaim.id)).resolves.toBeUndefined();
  });

  test('a non-2xx response throws ApiError with status and body', { tag: '@admin' }, async ({ claimsApi }) => {
    const error: unknown = await claimsApi.getClaim('does-not-exist').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ method: 'GET', status: 404 });
    expect(String(error)).toContain('Claim not found');
  });

  test('a GET that gets 5xx is retried', async ({ claimsApi }, testInfo) => {
    const flakyResult = await claimsApi.flaky(`retry-${testInfo.testId}`);
    expect(flakyResult.attempts).toBe(3);
  });

  test('a GET that keeps failing gives up after the retries', async ({ request }, testInfo) => {
    const claimsApiWithOneRetry = new ClaimsApi(request, { getRetries: 1, retryDelayMs: 10 });

    await expect(claimsApiWithOneRetry.flaky(`give-up-${testInfo.testId}`)).rejects.toMatchObject({ status: 503 });
  });
});

test.describe('RequestOptions', () => {
  test('params: listClaims filters by status (query string)', { tag: '@admin' }, async ({ claimsApi, createClaim }) => {
    await createClaim({ requester: 'Filter Test' });

    const openClaims = await claimsApi.listClaims('open');
    expect(openClaims.length).toBeGreaterThan(0);

    const closedClaims = await claimsApi.listClaims('closed');
    expect(closedClaims).toEqual([]);
  });

  test('params: no status returns every claim (undefined is left out, not sent as "status=undefined")', {
    tag: '@admin',
  }, async ({ claimsApi, createClaim }) => {
    await createClaim({ requester: 'No Filter Test' });

    const allClaims = await claimsApi.listClaims();
    expect(allClaims.length).toBeGreaterThan(0);
  });

  test('send(): a body together with form or multipart throws', { tag: '@admin' }, async ({ request }) => {
    const api = new ThrowawayApi(request);
    await expect(api.conflictingBody()).rejects.toThrow('pass a JSON body or { form } / { multipart }, not both');
  });

  test('form: submitContact sends application/x-www-form-urlencoded', async ({ claimsApi }) => {
    const result = await claimsApi.submitContact({ name: 'Jane', email: 'jane@example.com' });
    expect(result.received).toEqual({ name: 'Jane', email: 'jane@example.com' });
  });

  test('multipart: uploadFile sends a file', async ({ claimsApi }) => {
    const result = await claimsApi.uploadFile('notes.txt', 'hello world');
    expect(result).toEqual({ filename: 'notes.txt', size: 11 });
  });
});

test.describe('loginWithApi', () => {
  test('logs in through the API and keeps the session cookie', async ({ playwright }) => {
    const requestContext = await playwright.request.newContext({ baseURL: project.baseURL });

    await loginWithApi(requestContext, { type: 'api', endpoint: '/api/login' }, project.credentials('staff'));
    const sessionUser = await new ClaimsApi(requestContext).me();
    expect(sessionUser.role).toBe('staff');

    await requestContext.dispose();
  });
});

test.describe('withCleanup through a fixture', () => {
  test.describe.configure({ mode: 'serial' });

  let createdClaimId: string | undefined;

  test('the createClaim fixture creates a claim', { tag: '@admin' }, async ({ createClaim }) => {
    const claim = await createClaim({ requester: 'Temporary' });
    createdClaimId = claim.id;
  });

  test('the claim is gone after that test ended', { tag: '@admin' }, async ({ claimsApi }) => {
    expect(createdClaimId).toBeDefined();
    await expect(claimsApi.getClaim(createdClaimId ?? '')).rejects.toMatchObject({ status: 404 });
  });
});
