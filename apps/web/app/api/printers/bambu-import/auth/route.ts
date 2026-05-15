import { z } from 'zod';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { BadRequestError } from '@/lib/errors';

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    await assertOrgAccess(request);
    const { email, password } = credentialsSchema.parse(await request.json());

    // Step 1: Authenticate. Credentials are NOT stored — only the token is used in-flight.
    const authRes = await fetch('https://bambulab.com/api/sign-in/form', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ account: email, password }),
    });

    if (!authRes.ok) {
      const body = await authRes.text().catch(() => '');
      throw new BadRequestError(
        `Bambu authentication failed (HTTP ${authRes.status}): ${body.slice(0, 300)}`,
      );
    }

    const authData = (await authRes.json()) as {
      accessToken?: string;
      access_token?: string;
    };
    const token = authData.accessToken ?? authData.access_token;

    if (!token) {
      throw new BadRequestError('Could not extract access token from Bambu response');
    }

    // Step 2: Fetch device list. Token is used only here, then discarded.
    const devicesRes = await fetch(
      'https://api.bambulab.com/v1/iot-service/api/user/device/list',
      { headers: { authorization: `Bearer ${token}` } },
    );

    if (!devicesRes.ok) {
      throw new BadRequestError('Failed to fetch Bambu device list');
    }

    const devicesData = (await devicesRes.json()) as {
      devices?: Array<{
        dev_id?: string;
        dev_model_name?: string;
        name?: string;
      }>;
    };

    const printers = (devicesData.devices ?? []).map((device) => ({
      serial: device.dev_id ?? '',
      model: device.dev_model_name ?? '',
      name: device.name ?? 'Unnamed Printer',
      vendor: 'Bambu Lab',
    }));

    return { printers };
  });
}
