import { z } from 'zod';

import { PERMISSIONS } from './permissions';

/** Validation du contexte renvoyé par `get_my_context()` : l'app ne fait pas confiance aveuglément aux données. */
export const displaySummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string().nullable(),
  status: z.enum(['in_stock', 'assigned', 'active', 'retired']),
});

export const membershipSchema = z.object({
  shop_id: z.string().uuid(),
  shop_name: z.string(),
  shop_status: z.enum(['provisioned', 'active', 'suspended']),
  role: z.enum(['admin', 'manager', 'employee']),
  is_owner: z.boolean(),
  permissions: z.array(z.enum(PERMISSIONS)),
  displays: z.array(displaySummarySchema),
});

export const myContextSchema = z.object({
  user_id: z.string().uuid(),
  profile: z
    .object({
      email: z.string().nullable(),
      full_name: z.string().nullable(),
      phone: z.string().nullable(),
    })
    .nullable(),
  /** Compte à identifiant (null pour les comptes à adresse e-mail, ex. équipe SNOWOLF). */
  account: z
    .object({
      login_id: z.string(),
      must_change_password: z.boolean(),
      code_expired: z.boolean().nullable(),
    })
    .nullable()
    .optional(),
  platform_role: z.enum(['admin', 'support']).nullable(),
  memberships: z.array(membershipSchema),
});

export type DisplaySummary = z.infer<typeof displaySummarySchema>;
export type Membership = z.infer<typeof membershipSchema>;
export type MyContext = z.infer<typeof myContextSchema>;
