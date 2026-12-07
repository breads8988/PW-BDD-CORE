/**
 * Builds a URL path from a `:param` template, encoding each value and failing fast on a mismatch:
 * a missing param, or a param that the template never uses (most often a typo in one or the other).
 *
 * Only a `:name` that starts a path segment (right after a `/`) is a placeholder, so a port in an
 * absolute URL (`http://localhost:8080/...`) is left alone.
 *
 * ```ts
 * urlPath('/orders/:id', { id: 'CL-001' }) // -> '/orders/CL-001'
 * ```
 */
export function urlPath(template: string, params: Record<string, string | number>): string {
  const usedNames = new Set<string>();

  const result = template.replace(/(?<=\/):([a-zA-Z0-9_]+)/g, (placeholder, name: string) => {
    if (!Object.hasOwn(params, name)) {
      throw new Error(`urlPath(${JSON.stringify(template)}): missing param "${name}"`);
    }
    usedNames.add(name);
    return encodeURIComponent(String(params[name]));
  });

  const unusedNames = Object.keys(params).filter((name) => !usedNames.has(name));
  if (unusedNames.length > 0) {
    throw new Error(`urlPath(${JSON.stringify(template)}): unused param(s): ${unusedNames.join(', ')}`);
  }

  return result;
}
