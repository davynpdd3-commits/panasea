import { z } from 'zod';

// Helper: treat empty/whitespace-only string as undefined, then validate format
const optionalEmail = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .pipe(z.string().email({ message: 'Format email tidak valid' }).optional());

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .pipe(z.string().url({ message: 'Format URL tidak valid' }).optional());

export const settingsSchema = z.object({
  name: z.string().trim().optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: optionalEmail,
  logoUrl: optionalUrl,
  currency: z.string().trim().default('IDR'),
  // coerce handles Prisma Decimal objects and numeric strings from form input
  taxRate: z.coerce
    .number()
    .min(0, { message: 'Tarif pajak tidak boleh negatif' })
    .optional()
    .default(0),
  serviceCharge: z.coerce
    .number()
    .min(0, { message: 'Service charge tidak boleh negatif' })
    .optional()
    .default(0),
  receiptHeader: z.string().trim().optional(),
  receiptFooter: z.string().trim().optional(),
  printerName: z.string().trim().optional(),
  timezone: z.string().trim().optional(),
});

export type SettingsInput = z.infer<typeof settingsSchema>;
