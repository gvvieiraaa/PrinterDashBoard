import type { PricingBreakdownDto, OrgPricingConfigDto } from './api/types';

export function calculatePricingClient(
  costs: { weightGrams: number; estimatedPrintHours: number; estimatedLaborHours: number; suppliesCost: number; packagingCost: number },
  rates: OrgPricingConfigDto,
): PricingBreakdownDto {
  const r = (v: number) => Math.round(v * 100) / 100;
  const filamentCost = r(costs.weightGrams * rates.filamentRatePerGram);
  const electricityCost = r(costs.estimatedPrintHours * rates.electricityRatePerHour);
  const printerCost = r(costs.estimatedPrintHours * rates.printerDepreciationPerHour);
  const laborCost = r(costs.estimatedLaborHours * rates.laborRatePerHour);
  const subtotal = r(filamentCost + electricityCost + printerCost + laborCost + costs.suppliesCost + costs.packagingCost);
  const final = r(subtotal * rates.finalMultiplier);
  const suggested = r(final * rates.suggestedMultiplier);
  const marketplace = r(suggested * rates.marketplaceMultiplier);
  return { filamentCost, electricityCost, printerCost, laborCost, suppliesCost: costs.suppliesCost, packagingCost: costs.packagingCost, subtotal, final, suggested, marketplace };
}
