import { calculatePricing } from '@/server/lib/pricing';
import type { PricingRates } from '@/server/lib/pricing';
import type { ProductWithRelations } from '@/server/repositories/product-repository';

export function toProductDto(product: ProductWithRelations, rates: PricingRates) {
  const pricing = calculatePricing(
    {
      weightGrams: product.weightGrams,
      estimatedPrintHours: product.estimatedPrintHours,
      estimatedLaborHours: product.estimatedLaborHours,
      suppliesCost: product.suppliesCost,
      packagingCost: product.packagingCost,
    },
    { ...rates, filamentRatePerGram: product.filament.pricePerGram },
  );

  return {
    id: product.id,
    name: product.name,
    description: product.description ?? null,
    fileAssetId: product.fileAssetId,
    fileAsset: {
      id: product.fileAsset.id,
      name: product.fileAsset.name,
      mimeType: product.fileAsset.mimeType,
      sizeBytes: product.fileAsset.sizeBytes,
    },
    printProfileId: product.printProfileId,
    printProfile: product.printProfile
      ? {
          id: product.printProfile.id,
          name: product.printProfile.name,
          layerHeightMm: product.printProfile.layerHeightMm,
          requiredMaterial: product.printProfile.requiredMaterial ?? null,
        }
      : null,
    weightGrams: product.weightGrams,
    estimatedPrintHours: product.estimatedPrintHours,
    estimatedLaborHours: product.estimatedLaborHours,
    suppliesCost: product.suppliesCost,
    packagingCost: product.packagingCost,
    filamentId: product.filamentId,
    filament: {
      id: product.filament.id,
      name: product.filament.name,
      brand: product.filament.brand,
      material: product.filament.material,
      colorHex: product.filament.colorHex,
      pricePerGram: product.filament.pricePerGram,
    },
    active: product.active,
    pricing,
  };
}
