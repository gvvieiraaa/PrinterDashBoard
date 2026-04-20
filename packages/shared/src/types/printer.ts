import type { z } from 'zod';

import type {
  PrinterEventInput,
  PrinterInput,
  PrinterSnapshotInput,
  printerEventSchema,
  printerSchema,
  printerSnapshotSchema,
} from '../schemas/printer';

export type Printer = PrinterInput;
export type PrinterSnapshot = PrinterSnapshotInput;
export type PrinterEvent = PrinterEventInput;

export type PrinterStatusSnapshotRecord = z.infer<typeof printerSnapshotSchema>;
export type PrinterEventRecord = z.infer<typeof printerEventSchema>;
export type PrinterRecord = z.infer<typeof printerSchema>;
