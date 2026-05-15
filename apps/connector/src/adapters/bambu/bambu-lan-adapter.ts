import { randomBytes } from 'node:crypto';
import path from 'node:path';
import type { Logger } from 'pino';
import { Client as FtpClient } from 'basic-ftp';
import * as mqtt from 'mqtt';

import type {
  BambuDispatchAdapter,
  BambuPrinterState,
  BambuAdapterPrinter,
  DispatchJobInput,
  DispatchJobResult,
  FetchPrinterStateInput,
  ImportPrintFileInput,
  ImportPrintFileResult,
  ValidatePrinterAvailabilityInput,
  ValidatePrinterAvailabilityResult,
} from '@print-farm/shared';

import type { JobDownloader } from '../../jobs/job-downloader';

function requireAccessCode(printer: BambuAdapterPrinter): string {
  if (!printer.accessCode) {
    throw new Error(`Printer "${printer.name}" is missing accessCode — required for Bambu LAN mode`);
  }
  return printer.accessCode;
}

async function mqttConnect(
  host: string,
  port: number,
  username: string,
  password: string,
): Promise<mqtt.MqttClient> {
  return mqtt.connectAsync(`mqtts://${host}:${port}`, {
    clientId: `print-farm-${randomBytes(4).toString('hex')}`,
    username,
    password,
    rejectUnauthorized: false,
    connectTimeout: 5000,
  });
}

async function fetchMqttReport(
  ipAddress: string,
  serialNumber: string,
  accessCode: string,
  timeoutMs = 8000,
): Promise<Record<string, unknown>> {
  const client = await mqttConnect(ipAddress, 8883, 'bblp', accessCode);
  const topic = `device/${serialNumber}/report`;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      void client.endAsync(true);
      reject(new Error(`MQTTS timeout after ${timeoutMs}ms waiting for printer report`));
    }, timeoutMs);

    client.subscribe(topic, (err) => {
      if (err) {
        clearTimeout(timer);
        void client.endAsync(true);
        reject(err);
      }
    });

    client.on('message', (_topic: string, payload: Buffer) => {
      clearTimeout(timer);
      void client.endAsync(true);
      try {
        resolve(JSON.parse(payload.toString()) as Record<string, unknown>);
      } catch (e) {
        reject(e);
      }
    });
  });
}

function mapGcodeState(gcodeState: string | undefined): BambuPrinterState['status'] {
  switch (gcodeState) {
    case 'RUNNING': return 'PRINTING';
    case 'PAUSE': return 'PAUSED';
    case 'FAILED': return 'ERROR';
    case 'IDLE': return 'IDLE';
    default: return 'OFFLINE';
  }
}

export class BambuLanAdapter implements BambuDispatchAdapter {
  constructor(
    private readonly downloader: JobDownloader,
    private readonly logger: Logger,
  ) {}

  async fetchPrinterState(input: FetchPrinterStateInput): Promise<BambuPrinterState> {
    const { printer } = input;
    const ip = printer.ipAddress ?? '';
    const serial = printer.serialNumber ?? '';
    const accessCode = requireAccessCode(printer);

    try {
      const report = await fetchMqttReport(ip, serial, accessCode);
      const print = report.print as Record<string, unknown> | undefined;

      return {
        printerId: printer.id,
        connected: true,
        status: mapGcodeState(print?.gcode_state as string | undefined),
        progressPercent: typeof print?.mc_percent === 'number' ? print.mc_percent : null,
        nozzleTemperatureC: typeof print?.nozzle_temper === 'number' ? print.nozzle_temper : null,
        bedTemperatureC: typeof print?.bed_temper === 'number' ? print.bed_temper : null,
        chamberTemperatureC: typeof print?.chamber_temper === 'number' ? print.chamber_temper : null,
        activeJobId: null,
        observedAt: new Date(),
        metadata: { adapter: 'bambu-lan', serial },
      };
    } catch (error) {
      this.logger.warn({ error, printerId: printer.id }, 'Failed to fetch Bambu printer state via MQTT');
      return {
        printerId: printer.id,
        connected: false,
        status: 'OFFLINE',
        progressPercent: null,
        nozzleTemperatureC: null,
        bedTemperatureC: null,
        chamberTemperatureC: null,
        activeJobId: null,
        observedAt: new Date(),
        metadata: { adapter: 'bambu-lan', error: String(error) },
      };
    }
  }

  async validatePrinterAvailability(
    input: ValidatePrinterAvailabilityInput,
  ): Promise<ValidatePrinterAvailabilityResult> {
    const state = await this.fetchPrinterState({ printer: input.printer });

    if (!state.connected) {
      return {
        available: false,
        checkedAt: new Date(),
        reasons: ['Printer is not reachable via MQTT'],
        metadata: { adapter: 'bambu-lan' },
      };
    }

    if (state.status !== 'IDLE') {
      return {
        available: false,
        checkedAt: new Date(),
        reasons: [`Printer is not idle (current status: ${state.status})`],
        metadata: { adapter: 'bambu-lan' },
      };
    }

    return {
      available: true,
      checkedAt: new Date(),
      reasons: [],
      metadata: { adapter: 'bambu-lan' },
    };
  }

  async importPrintFile(input: ImportPrintFileInput): Promise<ImportPrintFileResult> {
    const { printer, file } = input;
    const ip = printer.ipAddress ?? '';
    const accessCode = requireAccessCode(printer);
    const filename = path.basename(file.localPath);

    const ftp = new FtpClient();
    ftp.ftp.verbose = false;

    try {
      await ftp.access({
        host: ip,
        port: 990,
        user: 'bblp',
        password: accessCode,
        secure: true,
        secureOptions: { rejectUnauthorized: false },
      });

      await ftp.uploadFrom(file.localPath, `/userdata/cache/ftp/${filename}`);

      this.logger.info({ printerId: printer.id, filename }, 'Uploaded .3mf via FTPS');

      return {
        imported: true,
        importReference: filename,
        importedAt: new Date(),
        message: `Uploaded ${filename} to printer cache`,
        metadata: { adapter: 'bambu-lan' },
      };
    } finally {
      ftp.close();
    }
  }

  async dispatchJob(input: DispatchJobInput): Promise<DispatchJobResult> {
    const { printer, importReference } = input;
    const ip = printer.ipAddress ?? '';
    const serial = printer.serialNumber ?? '';
    const accessCode = requireAccessCode(printer);

    const client = await mqttConnect(ip, 8883, 'bblp', accessCode);
    const requestTopic = `device/${serial}/request`;
    const reportTopic = `device/${serial}/report`;

    const command = {
      print: {
        sequence_id: '1',
        command: 'project_file',
        param: 'Metadata/plate_1.gcode',
        project_id: '0',
        profile_id: '0',
        task_id: '0',
        subtask_id: '0',
        url: `file:///userdata/cache/ftp/${importReference}`,
        bed_type: 'auto',
        timelapse: false,
        bed_leveling: true,
        flow_cali: true,
        vibration_cali: true,
        layer_inspect: false,
        use_ams: false,
      },
    };

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        void client.endAsync(true);
        reject(new Error('Timeout waiting for Bambu ACK on project_file command'));
      }, 10_000);

      client.subscribe(reportTopic, (err) => {
        if (err) {
          clearTimeout(timer);
          void client.endAsync(true);
          reject(err);
          return;
        }

        client.publish(requestTopic, JSON.stringify(command), (pubErr) => {
          if (pubErr) {
            clearTimeout(timer);
            void client.endAsync(true);
            reject(pubErr);
          }
        });
      });

      client.on('message', (_topic: string, payload: Buffer) => {
        try {
          const msg = JSON.parse(payload.toString()) as Record<string, unknown>;
          const print = msg.print as Record<string, unknown> | undefined;
          if (print?.command === 'project_file') {
            clearTimeout(timer);
            void client.endAsync(true);
            resolve();
          }
        } catch {
          // ignore parse errors, keep waiting
        }
      });
    });

    this.logger.info({ printerId: printer.id, importReference }, 'Dispatched print job via MQTTS');

    return {
      accepted: true,
      dispatchReference: importReference,
      startedAt: new Date(),
      message: `Print command sent for ${importReference}`,
      metadata: { adapter: 'bambu-lan', serial },
    };
  }
}
