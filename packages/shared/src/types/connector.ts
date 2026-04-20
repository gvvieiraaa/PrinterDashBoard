import type { z } from 'zod';

import type {
  ConnectorHeartbeatInput,
  ConnectorNodeInput,
  connectorHeartbeatSchema,
  connectorNodeSchema,
} from '../schemas/connector';

export type ConnectorNode = ConnectorNodeInput;
export type ConnectorHeartbeat = ConnectorHeartbeatInput;

export type ConnectorNodeRecord = z.infer<typeof connectorNodeSchema>;
export type ConnectorHeartbeatRecord = z.infer<typeof connectorHeartbeatSchema>;
