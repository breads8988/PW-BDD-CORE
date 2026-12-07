// Test data factories: a valid object by default, override only what the test is about.
// The payload type comes from the schema (src/api/schemas.ts), never a hand-written interface.
import type { NewOrder } from '../api/schemas';

export function buildOrder(overrides: Partial<NewOrder> = {}): NewOrder {
  return { productId: 1, quantity: 1, ...overrides };
}
