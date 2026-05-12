import { z } from 'zod';

export const filamentMaterialValues = [
  'PLA', 'PETG', 'ABS', 'TPU', 'ASA', 'PA', 'PC', 'Other',
] as const;

export const createFilamentSchema = z.object({
  brand: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  material: z.enum(filamentMaterialValues),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Must be a 6-digit hex color like #ff0000'),
  spoolWeightGrams: z.number().int().positive(),
  remainingWeightGrams: z.number().int().nonnegative(),
  pricePerGram: z.number().min(0),
});

export const updateFilamentSchema = createFilamentSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be updated');

export type FilamentMaterial = (typeof filamentMaterialValues)[number];
export type CreateFilamentInput = z.infer<typeof createFilamentSchema>;
export type UpdateFilamentInput = z.infer<typeof updateFilamentSchema>;
