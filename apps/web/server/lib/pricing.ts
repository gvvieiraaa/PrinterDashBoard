// apps/web/server/lib/pricing.ts

export interface PricingRates {
  filamentRatePerGram: number;
  electricityRatePerHour: number;
  printerDepreciationPerHour: number;
  laborRatePerHour: number;
  finalMultiplier: number;
  suggestedMultiplier: number;
  marketplaceMultiplier: number;
}

export interface ProductCosts {
  weightGrams: number;
  estimatedPrintHours: number;
  estimatedLaborHours: number;
  suppliesCost: number;
  packagingCost: number;
}

export interface PricingBreakdown {
  filamentCost: number;
  electricityCost: number;
  printerCost: number;
  laborCost: number;
  suppliesCost: number;
  packagingCost: number;
  subtotal: number;
  final: number;
  suggested: number;
  marketplace: number;
}

export const DEFAULT_RATES: PricingRates = {
  filamentRatePerGram: 0.11,
  electricityRatePerHour: 0.113,
  printerDepreciationPerHour: 0.58,
  laborRatePerHour: 5.0,
  finalMultiplier: 1.10,
  suggestedMultiplier: 2.30,
  marketplaceMultiplier: 1.36,
};

export function calculatePricing(
  costs: ProductCosts,
  rates: PricingRates,
): PricingBreakdown {
  const filamentCost = round(costs.weightGrams * rates.filamentRatePerGram);
  const electricityCost = round(costs.estimatedPrintHours * rates.electricityRatePerHour);
  const printerCost = round(costs.estimatedPrintHours * rates.printerDepreciationPerHour);
  const laborCost = round(costs.estimatedLaborHours * rates.laborRatePerHour);
  const subtotal = round(filamentCost + electricityCost + printerCost + laborCost + costs.suppliesCost + costs.packagingCost);
  const final = round(subtotal * rates.finalMultiplier);
  const suggested = round(final * rates.suggestedMultiplier);
  const marketplace = round(suggested * rates.marketplaceMultiplier);

  return {
    filamentCost,
    electricityCost,
    printerCost,
    laborCost,
    suppliesCost: costs.suppliesCost,
    packagingCost: costs.packagingCost,
    subtotal,
    final,
    suggested,
    marketplace,
  };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
