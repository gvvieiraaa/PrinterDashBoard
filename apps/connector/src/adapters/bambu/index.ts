import { BambuDispatchAdapterPlaceholder } from './bambu-dispatch-adapter';
import { BambuLanAdapter } from './bambu-lan-adapter';
import { MockBambuAdapter } from './mock-bambu-adapter';
import type { BambuAdapterFactoryArgs, ConnectorBambuAdapter } from './types';
import type { JobDownloader } from '../../jobs/job-downloader';

export function createBambuAdapter(
  args: BambuAdapterFactoryArgs,
  downloader?: JobDownloader,
): ConnectorBambuAdapter {
  if (args.env.BAMBU_ADAPTER === 'lan') {
    if (!downloader) throw new Error('JobDownloader is required for BAMBU_ADAPTER=lan');
    return new BambuLanAdapter(downloader, args.logger);
  }

  if (args.env.BAMBU_ADAPTER === 'dispatch') {
    return new BambuDispatchAdapterPlaceholder(args.logger);
  }

  return new MockBambuAdapter(args.logger);
}

export type { ConnectorBambuAdapter } from './types';
