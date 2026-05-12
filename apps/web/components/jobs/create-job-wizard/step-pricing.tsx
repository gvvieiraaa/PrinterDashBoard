'use client';

import { useState } from 'react';
import { PricingBreakdown } from '@/components/catalog/pricing-breakdown';
import { calculatePricingClient } from '@/lib/pricing-client';
import { usePricingConfig } from '@/hooks/use-pricing-config';

interface Costs {
  weightGrams: number;
  estimatedPrintHours: number;
  estimatedLaborHours: number;
  suppliesCost: number;
  packagingCost: number;
}

export function StepPricing({ initialCosts }: { initialCosts?: Partial<Costs> }): React.JSX.Element {
  const pricingConfig = usePricingConfig();
  const [costs, setCosts] = useState<Costs>({
    weightGrams: initialCosts?.weightGrams ?? 0,
    estimatedPrintHours: initialCosts?.estimatedPrintHours ?? 0,
    estimatedLaborHours: initialCosts?.estimatedLaborHours ?? 0,
    suppliesCost: initialCosts?.suppliesCost ?? 0,
    packagingCost: initialCosts?.packagingCost ?? 0,
  });

  const rates = pricingConfig.data ?? {
    filamentRatePerGram: 0.11, electricityRatePerHour: 0.113,
    printerDepreciationPerHour: 0.58, laborRatePerHour: 5.0,
    finalMultiplier: 1.10, suggestedMultiplier: 2.30, marketplaceMultiplier: 1.36,
  };

  const pricing = calculatePricingClient(costs, rates);

  function set(key: keyof Costs, value: string) {
    setCosts((prev) => ({ ...prev, [key]: parseFloat(value) || 0 }));
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {([['weightGrams', 'Weight (g)'], ['estimatedPrintHours', 'Print (h)'], ['estimatedLaborHours', 'Labor (h)']] as const).map(([key, label]) => (
            <div key={key}>
              <label className="label-dark">{label}</label>
              <input type="number" min={0} step={0.1} value={costs[key] || ''} onChange={(e) => set(key, e.target.value)} className="input-dark mt-1.5" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {([['suppliesCost', 'Supplies (R$)'], ['packagingCost', 'Packaging (R$)']] as const).map(([key, label]) => (
            <div key={key}>
              <label className="label-dark">{label}</label>
              <input type="number" min={0} step={0.01} value={costs[key] || ''} onChange={(e) => set(key, e.target.value)} className="input-dark mt-1.5" />
            </div>
          ))}
        </div>
      </div>
      <PricingBreakdown pricing={pricing} />
    </div>
  );
}
