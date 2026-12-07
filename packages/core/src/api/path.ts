/**
 * Builds a URL path from a `:param` template, encoding each value and failing fast on a missing one.
 *
 * ```ts
 * path('/orders/:id', { id: 'CL-001' }) // -> '/orders/CL-001'
 * ```
 */
export function path(template: string, params: Record<string, string | number>): string {
  return template.replace(/:([a-zA-Z0-9_]+)/g, (placeholder, name: string) => {
    if (!(name in params)) {
      throw new Error(`path(${JSON.stringify(template)}): missing param "${name}"`);
    }
    return encodeURIComponent(String(params[name]));
  });
}
