import { BambuDispatchAdapterPlaceholder } from './bambu-dispatch-adapter';
import { MockBambuAdapter } from './mock-bambu-adapter';
import type { BambuAdapterFactoryArgs, ConnectorBambuAdapter } from './types';

export function createBambuAdapter(args: BambuAdapterFactoryArgs): ConnectorBambuAdapter {
  if (args.env.BAMBU_ADAPTER === 'dispatch') {
    return new BambuDispatchAdapterPlaceholder(args.logger);
  }

  return new MockBambuAdapter(args.logger);
}

export type { ConnectorBambuAdapter } from './types';
