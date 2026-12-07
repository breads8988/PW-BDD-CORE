import type { APIRequestContext } from '@playwright/test';
import type { z } from 'zod';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type FetchOptions = NonNullable<Parameters<APIRequestContext['fetch']>[1]>;

/**
 * Extra request options. `headers`, `form` and `multipart` are passed straight through to
 * Playwright's own `request.fetch()`: no reinvented encoding, so behavior always matches what
 * Playwright actually sends.
 */
export interface RequestOptions extends Pick<FetchOptions, 'headers' | 'form' | 'multipart'> {
  /** Query string params. A key whose value is `undefined` is left out, so a filter stays optional. */
  params?: Record<string, string | number | boolean | undefined>;
}

function withoutUndefined(
  params: Record<string, string | number | boolean | undefined> | undefined,
): Record<string, string | number | boolean> | undefined {
  if (params === undefined) {
    return undefined;
  }
  const defined: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      defined[key] = value;
    }
  }
  return defined;
}

/** Merges headers case-insensitively: an override named differently in case still replaces the original. */
function mergeHeaders(base: Record<string, string>, overrides?: Record<string, string>): Record<string, string> {
  if (overrides === undefined) {
    return base;
  }
  let merged = { ...base };
  for (const [name, value] of Object.entries(overrides)) {
    merged = Object.fromEntries(Object.entries(merged).filter(([key]) => key.toLowerCase() !== name.toLowerCase()));
    merged[name] = value;
  }
  return merged;
}

/** A non-2xx response. The message includes the start of the body, to see why the server refused. */
export class ApiError extends Error {
  constructor(
    readonly method: HttpMethod,
    readonly url: string,
    readonly status: number,
    readonly responseBody: string,
  ) {
    super(`${method} ${url} -> ${String(status)}\n${responseBody.slice(0, 500)}`);
    this.name = 'ApiError';
  }
}

export interface ApiClientOptions {
  /** Sent as `Authorization: Bearer <token>` */
  token?: string;
  /** Retries of a GET that got a 5xx. Default: 2. Other methods never retry, to avoid duplicate data. */
  getRetries?: number;
  /** Delay before the first retry; doubles with each attempt. Default: 200 */
  retryDelayMs?: number;
}

/**
 * Base class for a project's API client: subclass it and add one method per endpoint.
 * Every response is parsed with a Zod schema, so a wrong shape fails the test.
 *
 * ```ts
 * class ClaimsApi extends ApiClient {
 *   getClaim(id: string) { return this.get(`/api/claims/${id}`, ClaimSchema); }
 *   listClaims(status?: string) { return this.get('/api/claims', ClaimListSchema, { params: { status } }); }
 * }
 * ```
 */
export class ApiClient {
  constructor(
    protected readonly request: APIRequestContext,
    private readonly options: ApiClientOptions = {},
  ) {}

  protected async send<Schema extends z.ZodType>(
    method: HttpMethod,
    url: string,
    schema: Schema,
    requestBody?: unknown,
    requestOptions: RequestOptions = {},
  ): Promise<z.infer<Schema>> {
    if (requestBody !== undefined && (requestOptions.form !== undefined || requestOptions.multipart !== undefined)) {
      throw new Error('send(): pass a JSON body or { form } / { multipart }, not both');
    }

    const maxRetries = method === 'GET' ? (this.options.getRetries ?? 2) : 0;
    const retryDelayMs = this.options.retryDelayMs ?? 200;
    const authHeaders: Record<string, string> =
      this.options.token === undefined ? {} : { Authorization: `Bearer ${this.options.token}` };
    const headers = mergeHeaders(authHeaders, requestOptions.headers);
    const params = withoutUndefined(requestOptions.params);

    // form / multipart and a JSON body are mutually exclusive in Playwright's own fetch().
    const body =
      requestOptions.multipart !== undefined
        ? { multipart: requestOptions.multipart }
        : requestOptions.form !== undefined
          ? { form: requestOptions.form }
          : { data: requestBody };

    for (let attempt = 0; ; attempt++) {
      const response = await this.request.fetch(url, { method, headers, params, ...body });

      const isServerError = response.status() >= 500;
      if (isServerError && attempt < maxRetries) {
        const delayMs = retryDelayMs * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      if (!response.ok()) {
        throw new ApiError(method, url, response.status(), await response.text());
      }

      // 204 No Content: an empty body is parsed as undefined, so the schema must be z.undefined()
      const responseText = await response.text();
      const responseJson: unknown = responseText === '' ? undefined : JSON.parse(responseText);
      return schema.parse(responseJson);
    }
  }

  protected get<Schema extends z.ZodType>(
    url: string,
    schema: Schema,
    requestOptions?: RequestOptions,
  ): Promise<z.infer<Schema>> {
    return this.send('GET', url, schema, undefined, requestOptions);
  }

  protected post<Schema extends z.ZodType>(
    url: string,
    requestBody: unknown,
    schema: Schema,
    requestOptions?: RequestOptions,
  ): Promise<z.infer<Schema>> {
    return this.send('POST', url, schema, requestBody, requestOptions);
  }

  protected put<Schema extends z.ZodType>(
    url: string,
    requestBody: unknown,
    schema: Schema,
    requestOptions?: RequestOptions,
  ): Promise<z.infer<Schema>> {
    return this.send('PUT', url, schema, requestBody, requestOptions);
  }

  protected patch<Schema extends z.ZodType>(
    url: string,
    requestBody: unknown,
    schema: Schema,
    requestOptions?: RequestOptions,
  ): Promise<z.infer<Schema>> {
    return this.send('PATCH', url, schema, requestBody, requestOptions);
  }

  protected delete<Schema extends z.ZodType>(
    url: string,
    schema: Schema,
    requestOptions?: RequestOptions,
  ): Promise<z.infer<Schema>> {
    return this.send('DELETE', url, schema, undefined, requestOptions);
  }
}
