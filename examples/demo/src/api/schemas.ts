import { z } from 'zod';

export const SessionUserSchema = z.object({
  username: z.string(),
  role: z.enum(['admin', 'staff']),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

export const ClaimSchema = z.object({
  id: z.string(),
  requester: z.string(),
  status: z.literal('open'),
  createdBy: z.string(),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const NewClaimSchema = z.object({ requester: z.string() });
export type NewClaim = z.infer<typeof NewClaimSchema>;

export const FlakyResultSchema = z.object({ attempts: z.number() });

export const ContactRequestSchema = z.object({ name: z.string(), email: z.string() });
export type ContactRequest = z.infer<typeof ContactRequestSchema>;
export const ContactResponseSchema = z.object({ received: ContactRequestSchema });

export const UploadResultSchema = z.object({ filename: z.string(), size: z.number() });
