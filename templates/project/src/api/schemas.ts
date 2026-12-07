import { z } from 'zod';

// Request and response schemas live together: one source of truth for the payload shape,
// used by both the API client (src/api/*.api.ts) and the data factories (src/data/*.factory.ts).
// The fields below are EXAMPLES: replace them with the app's real API.
export const NewOrderSchema = z.object({
  productId: z.number(),
  quantity: z.number(),
});
export type NewOrder = z.infer<typeof NewOrderSchema>;

export const OrderSchema = z.object({
  id: z.string(),
  productId: z.number(),
  quantity: z.number(),
  status: z.enum(['pending', 'cancelled', 'shipped']),
});
export type Order = z.infer<typeof OrderSchema>;
