import { z } from 'zod';
import { ApiClient, path } from '@breads8988/pw-core';
import {
  ClaimSchema,
  ContactResponseSchema,
  FlakyResultSchema,
  SessionUserSchema,
  UploadResultSchema,
  type ContactRequest,
  type NewClaim,
} from './schemas';

/** One method per endpoint of the demo server. */
export class ClaimsApi extends ApiClient {
  me() {
    return this.get('/api/me', SessionUserSchema);
  }

  createClaim(newClaim: NewClaim) {
    return this.post('/api/claims', newClaim, ClaimSchema);
  }

  /** Filters by status when given. Exercises `params` (query string). */
  listClaims(status?: string): Promise<z.infer<typeof ClaimSchema>[]> {
    return this.get('/api/claims', z.array(ClaimSchema), status === undefined ? undefined : { params: { status } });
  }

  getClaim(claimId: string) {
    return this.get(path('/api/claims/:id', { id: claimId }), ClaimSchema);
  }

  deleteClaim(claimId: string) {
    return this.delete(path('/api/claims/:id', { id: claimId }), z.undefined());
  }

  /** Fails with 503 twice per key, then succeeds: exercises the GET retry */
  flaky(key: string) {
    return this.get(`/api/flaky/${key}`, FlakyResultSchema);
  }

  /** Exercises `form` (application/x-www-form-urlencoded). */
  submitContact(contact: ContactRequest) {
    return this.post('/api/contact', undefined, ContactResponseSchema, { form: contact });
  }

  /** Exercises `multipart` (file upload). */
  uploadFile(filename: string, content: string) {
    return this.post('/api/upload', undefined, UploadResultSchema, {
      multipart: { file: { name: filename, mimeType: 'text/plain', buffer: Buffer.from(content) } },
    });
  }
}
