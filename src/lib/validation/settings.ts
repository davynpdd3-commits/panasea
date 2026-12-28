import { z } from 'zod';

// Empty strings clear saved values. Omitted fields leave existing values untouched.
// Accept the normalized values again when the API validates the JSON payload.
const optionalContact = (format: z.ZodString) =>
  z.string().trim().nullish()
    .transform(value => value === '' ? null : value)
    .pipe(format.nullish());

export const settingsSchema = z.object({
  name: z.string().trim().optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: optionalContact(z.string().email('Format email tidak valid')),
  logoUrl: optionalContact(z.string().url('Format URL logo tidak valid')),
  currency: z.string().trim().optional(),
  // coerce handles Prisma Decimal objects and numeric strings from form input
  taxRate: z.coerce
    .number()
    .min(0, { message: 'Tarif pajak tidak boleh negatif' })
    .max(100, 'Persentase maksimum 100%')
    .optional(),
  serviceCharge: z.coerce
    .number()
    .min(0, { message: 'Service charge tidak boleh negatif' })
    .max(100, 'Persentase maksimum 100%')
    .optional(),
  receiptHeader: z.string().trim().optional(),
  receiptFooter: z.string().trim().optional(),
  printerName: z.string().trim().optional(),
  timezone: z.string().trim().optional(),
});

export type SettingsInput = z.infer<typeof settingsSchema>;
