export function toFilamentDto(filament: {
  id: string;
  name: string;
  brand: string;
  material: string;
  colorHex: string;
  spoolWeightGrams: number;
  remainingWeightGrams: number;
  pricePerGram: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: filament.id,
    name: filament.name,
    brand: filament.brand,
    material: filament.material,
    colorHex: filament.colorHex,
    spoolWeightGrams: filament.spoolWeightGrams,
    remainingWeightGrams: filament.remainingWeightGrams,
    pricePerGram: filament.pricePerGram,
    createdAt: filament.createdAt.toISOString(),
    updatedAt: filament.updatedAt.toISOString(),
  };
}
