import bcrypt from 'bcryptjs';
import {
  AlertSeverity,
  ConnectorStatus,
  JobStatus,
  PrismaClient,
  PrinterStatus,
  QueuePriority,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();

const SEED_PASSWORD = process.env.SEED_PASSWORD ?? 'changeme123';

async function main() {
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.connectorHeartbeat.deleteMany();
  await prisma.jobAttempt.deleteMany();
  await prisma.queueEntry.deleteMany();
  await prisma.printerEvent.deleteMany();
  await prisma.printerStatusSnapshot.deleteMany();
  await prisma.amsSlot.deleteMany();
  await prisma.amsUnit.deleteMany();
  await prisma.job.deleteMany();
  await prisma.printProfile.deleteMany();
  await prisma.fileAsset.deleteMany();
  await prisma.project.deleteMany();
  await prisma.filament.deleteMany();
  await prisma.printer.deleteMany();
  await prisma.connectorNode.deleteMany();
  await prisma.location.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const organization = await prisma.organization.create({
    data: {
      name: 'Nova Fabrica 3D',
      slug: 'nova-fabrica-3d',
    },
  });

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);

  const [owner, operator] = await Promise.all([
    prisma.user.create({
      data: {
        organizationId: organization.id,
        email: 'owner@novafabrica3d.local',
        name: 'Ana Ribeiro',
        role: UserRole.OWNER,
        passwordHash,
      },
    }),
    prisma.user.create({
      data: {
        organizationId: organization.id,
        email: 'ops@novafabrica3d.local',
        name: 'Bruno Costa',
        role: UserRole.OPERATOR,
        passwordHash,
      },
    }),
  ]);

  const [locationA, locationB] = await Promise.all([
    prisma.location.create({
      data: {
        organizationId: organization.id,
        name: 'Sao Paulo Lab',
        code: 'SPLAB',
        timezone: 'America/Sao_Paulo',
      },
    }),
    prisma.location.create({
      data: {
        organizationId: organization.id,
        name: 'Campinas Cell',
        code: 'CPS',
        timezone: 'America/Sao_Paulo',
      },
    }),
  ]);

  const filaments = await Promise.all([
    prisma.filament.create({
      data: {
        organizationId: organization.id,
        name: 'PLA Matte White',
        brand: 'Bambu Compatible',
        material: 'PLA',
        colorHex: '#f5f5f4',
        spoolWeightGrams: 1000,
        remainingWeightGrams: 720,
      },
    }),
    prisma.filament.create({
      data: {
        organizationId: organization.id,
        name: 'PETG Black',
        brand: 'Bambu Compatible',
        material: 'PETG',
        colorHex: '#111827',
        spoolWeightGrams: 1000,
        remainingWeightGrams: 510,
      },
    }),
    prisma.filament.create({
      data: {
        organizationId: organization.id,
        name: 'PLA Neon Green',
        brand: 'Bambu Compatible',
        material: 'PLA',
        colorHex: '#84cc16',
        spoolWeightGrams: 1000,
        remainingWeightGrams: 860,
      },
    }),
  ]);

  const printers = await Promise.all([
    prisma.printer.create({
      data: {
        organizationId: organization.id,
        locationId: locationA.id,
        name: 'Bambu X1C-01',
        vendor: 'Bambu Lab',
        model: 'X1 Carbon',
        serialNumber: 'X1C-FAKE-001',
        status: PrinterStatus.PRINTING,
        buildVolumeXMm: 256,
        buildVolumeYMm: 256,
        buildVolumeZMm: 256,
        nozzleDiameterMm: 0.4,
        supportedMaterials: ['PLA', 'PETG'],
        hasAms: true,
      },
    }),
    prisma.printer.create({
      data: {
        organizationId: organization.id,
        locationId: locationA.id,
        name: 'Bambu P1S-02',
        vendor: 'Bambu Lab',
        model: 'P1S',
        serialNumber: 'P1S-FAKE-002',
        status: PrinterStatus.IDLE,
        buildVolumeXMm: 256,
        buildVolumeYMm: 256,
        buildVolumeZMm: 256,
        nozzleDiameterMm: 0.4,
        supportedMaterials: ['PLA', 'PETG'],
        hasAms: true,
      },
    }),
    prisma.printer.create({
      data: {
        organizationId: organization.id,
        locationId: locationB.id,
        name: 'Bambu A1-03',
        vendor: 'Bambu Lab',
        model: 'A1',
        serialNumber: 'A1-FAKE-003',
        status: PrinterStatus.MAINTENANCE,
        buildVolumeXMm: 256,
        buildVolumeYMm: 256,
        buildVolumeZMm: 256,
        nozzleDiameterMm: 0.4,
        supportedMaterials: ['PLA'],
        hasAms: false,
        maintenanceBlocked: true,
        maintenanceReason: 'Nozzle replacement pending',
      },
    }),
    prisma.printer.create({
      data: {
        organizationId: organization.id,
        locationId: locationB.id,
        name: 'Bambu X1E-04',
        vendor: 'Bambu Lab',
        model: 'X1E',
        serialNumber: 'X1E-FAKE-004',
        status: PrinterStatus.OFFLINE,
        buildVolumeXMm: 256,
        buildVolumeYMm: 256,
        buildVolumeZMm: 256,
        nozzleDiameterMm: 0.6,
        supportedMaterials: ['PLA', 'PETG', 'ABS'],
        hasAms: true,
      },
    }),
  ]);

  for (const [index, printer] of printers.entries()) {
    if (!printer.hasAms) {
      continue;
    }

    const amsUnit = await prisma.amsUnit.create({
      data: {
        printerId: printer.id,
        unitNumber: 1,
        name: `${printer.name} AMS`,
      },
    });

    for (let slotNumber = 1; slotNumber <= 4; slotNumber += 1) {
      const filament = filaments[(index + slotNumber - 1) % filaments.length];

      await prisma.amsSlot.create({
        data: {
          amsUnitId: amsUnit.id,
          slotNumber,
          filamentId: filament?.id,
          isLoaded: true,
          loadedAt: new Date(Date.now() - slotNumber * 3600_000),
        },
      });
    }
  }

  const connectorNode = await prisma.connectorNode.create({
    data: {
      organizationId: organization.id,
      name: 'connector-local',
      status: ConnectorStatus.ONLINE,
      version: '0.1.0',
      host: 'localhost',
    },
  });

  await prisma.connectorHeartbeat.create({
    data: {
      connectorNodeId: connectorNode.id,
      status: ConnectorStatus.ONLINE,
      queueDepth: 4,
      printerCount: printers.length,
      metadata: {
        mode: 'seed',
      },
    },
  });

  const project = await prisma.project.create({
    data: {
      organizationId: organization.id,
      name: 'Farm Fixtures',
      slug: 'farm-fixtures',
      description: 'Production assets for jigs, trays and housings.',
    },
  });

  const [fileAssetA, fileAssetB] = await Promise.all([
    prisma.fileAsset.create({
      data: {
        organizationId: organization.id,
        projectId: project.id,
        uploadedById: owner.id,
        name: 'fixture-bracket.3mf',
        storageKey: 'projects/farm-fixtures/fixture-bracket.3mf',
        checksum: 'chk-fixture-bracket',
        mimeType: 'application/octet-stream',
        sizeBytes: 12400000,
        sourceType: 'manual-upload',
      },
    }),
    prisma.fileAsset.create({
      data: {
        organizationId: organization.id,
        projectId: project.id,
        uploadedById: owner.id,
        name: 'sensor-case.3mf',
        storageKey: 'projects/farm-fixtures/sensor-case.3mf',
        checksum: 'chk-sensor-case',
        mimeType: 'application/octet-stream',
        sizeBytes: 8600000,
        sourceType: 'manual-upload',
      },
    }),
  ]);

  const [profileA, profileB] = await Promise.all([
    prisma.printProfile.create({
      data: {
        organizationId: organization.id,
        projectId: project.id,
        name: 'PLA Standard 0.2',
        nozzleTempC: 220,
        bedTempC: 60,
        layerHeightMm: 0.2,
        printSpeedMmS: 180,
        requiresAms: false,
        requiredNozzleMm: 0.4,
        requiredMaterial: 'PLA',
        minBuildVolumeXMm: 120,
        minBuildVolumeYMm: 120,
        minBuildVolumeZMm: 120,
        metadata: {
          supports: 'normal',
        },
      },
    }),
    prisma.printProfile.create({
      data: {
        organizationId: organization.id,
        projectId: project.id,
        name: 'PETG Durable 0.24',
        nozzleTempC: 250,
        bedTempC: 80,
        layerHeightMm: 0.24,
        printSpeedMmS: 120,
        requiresAms: true,
        requiredNozzleMm: 0.4,
        requiredMaterial: 'PETG',
        minBuildVolumeXMm: 150,
        minBuildVolumeYMm: 150,
        minBuildVolumeZMm: 120,
        metadata: {
          cooling: 'reduced',
        },
      },
    }),
  ]);

  const jobs = [];

  for (let index = 0; index < 10; index += 1) {
    const printer = printers[index % printers.length];
    const statusCycle = [
      JobStatus.QUEUED,
      JobStatus.READY,
      JobStatus.PRINTING,
      JobStatus.COMPLETED,
      JobStatus.FAILED,
    ];
    const status = statusCycle[index % statusCycle.length];
    const priorityCycle = [
      QueuePriority.NORMAL,
      QueuePriority.HIGH,
      QueuePriority.LOW,
      QueuePriority.URGENT,
    ];
    const createdAt = new Date(Date.now() - index * 6 * 3600_000);

    const job = await prisma.job.create({
      data: {
        organizationId: organization.id,
        projectId: project.id,
        fileAssetId: index % 2 === 0 ? fileAssetA.id : fileAssetB.id,
        printProfileId: index % 2 === 0 ? profileA.id : profileB.id,
        createdById: index % 2 === 0 ? owner.id : operator.id,
        printerId: index < 6 ? printer.id : null,
        title: `Production job ${index + 1}`,
        quantity: (index % 3) + 1,
        priority: priorityCycle[index % priorityCycle.length],
        status,
        requiredMaterial: index % 2 === 0 ? 'PLA' : 'PETG',
        requiresAms: index % 2 !== 0,
        requiredNozzleMm: 0.4,
        minBuildVolumeXMm: 120,
        minBuildVolumeYMm: 120,
        minBuildVolumeZMm: 120,
        requestedStartAt: new Date(createdAt.getTime() + 2 * 3600_000),
        readyAt: status === JobStatus.READY ? new Date(createdAt.getTime() + 1800_000) : null,
        startedAt: status === JobStatus.PRINTING ? new Date(createdAt.getTime() + 3600_000) : null,
        completedAt:
          status === JobStatus.COMPLETED ? new Date(createdAt.getTime() + 3 * 3600_000) : null,
        failedAt:
          status === JobStatus.FAILED ? new Date(createdAt.getTime() + 3 * 3600_000) : null,
        createdAt,
      },
    });

    jobs.push(job);

    await prisma.jobAttempt.create({
      data: {
        jobId: job.id,
        printerId: job.printerId,
        connectorNodeId: connectorNode.id,
        attemptNumber: 1,
        status,
        startedAt: createdAt,
        completedAt:
          status === JobStatus.COMPLETED || status === JobStatus.FAILED
            ? new Date(createdAt.getTime() + 3 * 3600_000)
            : null,
        failureReason: status === JobStatus.FAILED ? 'Thermal drift detected' : null,
        operationalMetadata: {
          source: 'seed',
          attemptLatencyMs: 4500 + index * 250,
        },
      },
    });

    await prisma.queueEntry.create({
      data: {
        organizationId: organization.id,
        jobId: job.id,
        printerId: index < 4 ? null : printer.id,
        priority: priorityCycle[index % priorityCycle.length],
        position: index,
        queueLabel: index < 4 ? 'Global dispatch queue' : `${printer.name} local queue`,
        notes: index % 2 === 0 ? 'Auto-balanced by scheduler' : 'Pinned to preferred printer',
        enqueuedAt: createdAt,
        availableAt: createdAt,
        dispatchedAt: status === JobStatus.PRINTING ? new Date(createdAt.getTime() + 3000_000) : null,
        completedAt:
          status === JobStatus.COMPLETED ? new Date(createdAt.getTime() + 3 * 3600_000) : null,
      },
    });
  }

  for (const [index, printer] of printers.entries()) {
    const activeJob = jobs[index];

    await prisma.printerStatusSnapshot.createMany({
      data: [
        {
          printerId: printer.id,
          status: printer.status,
          nozzleTemperatureC: printer.status === PrinterStatus.PRINTING ? 223 : 28,
          bedTemperatureC: printer.status === PrinterStatus.PRINTING ? 61 : 24,
          chamberTemperatureC: printer.status === PrinterStatus.PRINTING ? 39 : 23,
          progressPercent: printer.status === PrinterStatus.PRINTING ? 48 : null,
          activeJobId: activeJob?.id ?? null,
          connected: printer.status !== PrinterStatus.OFFLINE,
          capturedAt: new Date(Date.now() - index * 1800_000),
        },
        {
          printerId: printer.id,
          status:
            printer.status === PrinterStatus.PRINTING ? PrinterStatus.PREPARING : printer.status,
          nozzleTemperatureC: printer.status === PrinterStatus.PRINTING ? 150 : 26,
          bedTemperatureC: printer.status === PrinterStatus.PRINTING ? 55 : 24,
          chamberTemperatureC: printer.status === PrinterStatus.PRINTING ? 34 : 22,
          progressPercent: printer.status === PrinterStatus.PRINTING ? 12 : null,
          activeJobId: activeJob?.id ?? null,
          connected: printer.status !== PrinterStatus.OFFLINE,
          capturedAt: new Date(Date.now() - index * 1800_000 - 3600_000),
        },
      ],
    });

    await prisma.printerEvent.createMany({
      data: [
        {
          printerId: printer.id,
          eventType: 'STATUS_CHANGE',
          severity:
            printer.status === PrinterStatus.MAINTENANCE
              ? AlertSeverity.WARNING
              : AlertSeverity.INFO,
          message: `${printer.name} moved to ${printer.status}`,
          payload: {
            status: printer.status,
          },
          occurredAt: new Date(Date.now() - index * 2400_000),
        },
        {
          printerId: printer.id,
          eventType: 'TEMPERATURE_SAMPLE',
          severity: AlertSeverity.INFO,
          message: `${printer.name} telemetry ingested`,
          payload: {
            nozzleTemperatureC: printer.status === PrinterStatus.PRINTING ? 223 : 28,
          },
          occurredAt: new Date(Date.now() - index * 2400_000 - 1800_000),
        },
      ],
    });
  }

  const [alertA, alertB] = await Promise.all([
    prisma.alert.create({
      data: {
        organizationId: organization.id,
        printerId: printers[2]?.id,
        connectorNodeId: connectorNode.id,
        severity: AlertSeverity.WARNING,
        title: 'Maintenance lock active',
        message: 'A1-03 is blocked for maintenance until nozzle replacement is completed.',
        metadata: {
          source: 'seed',
        },
      },
    }),
    prisma.alert.create({
      data: {
        organizationId: organization.id,
        printerId: printers[3]?.id,
        severity: AlertSeverity.ERROR,
        title: 'Connector lost printer heartbeat',
        message: 'X1E-04 is offline and has not reported telemetry recently.',
        metadata: {
          source: 'seed',
        },
      },
    }),
  ]);

  await prisma.notification.createMany({
    data: [
      {
        organizationId: organization.id,
        userId: owner.id,
        alertId: alertA.id,
        channel: 'email',
        subject: 'Maintenance lock active',
        body: 'Printer A1-03 is maintenance-blocked.',
      },
      {
        organizationId: organization.id,
        userId: operator.id,
        alertId: alertB.id,
        channel: 'in-app',
        subject: 'Printer offline',
        body: 'X1E-04 requires inspection.',
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        organizationId: organization.id,
        userId: owner.id,
        action: 'seed.organization.initialized',
        resourceType: 'organization',
        resourceId: organization.id,
        metadata: {
          source: 'prisma-seed',
        },
      },
      {
        organizationId: organization.id,
        userId: operator.id,
        action: 'seed.jobs.created',
        resourceType: 'job',
        resourceId: jobs[0]?.id ?? 'unknown',
        metadata: {
          totalJobs: jobs.length,
        },
      },
    ],
  });

  console.log('Seed completed successfully.');
}

void main()
  .catch((error) => {
    console.error('Seed failed', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
