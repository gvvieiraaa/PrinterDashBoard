import { DEFAULT_RATES } from '@/server/lib/pricing';
import type { PricingRates } from '@/server/lib/pricing';
import { pricingConfigRepository } from '@/server/repositories/pricing-config-repository';

export const pricingConfigService = {
  async getRates(organizationId: string): Promise<PricingRates> {
    const config = await pricingConfigRepository.findByOrg(organizationId);
    return config ?? { ...DEFAULT_RATES };
  },

  async getConfig(organizationId: string) {
    const config = await pricingConfigRepository.findByOrg(organizationId);
    return config ?? { organizationId, ...DEFAULT_RATES };
  },

  async upsert(organizationId: string, input: PricingRates) {
    return pricingConfigRepository.upsert(organizationId, input);
  },
};
