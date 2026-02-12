import { z } from 'zod';
import type { RobotClient } from '../api/robot-client.js';
import type { RobotStorageBox } from '../types/robot.js';
import type { ToolRegistrar } from '../index.js';

export function registerStorageBoxTools(
  register: ToolRegistrar,
  robot: RobotClient
): void {
  register(
    'hetzner_storagebox_list',
    'List all Storage Boxes in your Hetzner account',
    {},
    async () => {
      const boxes = await robot.request<RobotStorageBox[]>('/storagebox');
      if (boxes.length === 0) return 'No Storage Boxes found.';

      return boxes
        .map((b) => {
          const s = b.storagebox;
          const usagePct =
            s.disk_quota > 0
              ? ((s.disk_usage / s.disk_quota) * 100).toFixed(1)
              : '0';
          return `#${s.id} ${s.name} (${s.login}) — ${s.product} @ ${s.location} | ${usagePct}% used | linked: ${s.linked_server ?? 'none'}`;
        })
        .join('\n');
    }
  );

  register(
    'hetzner_storagebox_get',
    'Get detailed information about a Storage Box',
    { storagebox_id: z.number().describe('Storage Box ID') },
    async (args) => {
      const { storagebox_id } = args as { storagebox_id: number };
      const result = await robot.request<RobotStorageBox>(
        `/storagebox/${storagebox_id}`
      );
      const s = result.storagebox;
      const usagePct =
        s.disk_quota > 0
          ? ((s.disk_usage / s.disk_quota) * 100).toFixed(1)
          : '0';
      return [
        `Storage Box #${s.id}: ${s.name}`,
        `Login: ${s.login} | Product: ${s.product}`,
        `Location: ${s.location} | Server: ${s.server}`,
        `Linked server: ${s.linked_server ?? 'none'}`,
        `Quota: ${formatBytes(s.disk_quota)} | Used: ${formatBytes(s.disk_usage)} (${usagePct}%)`,
        `  Data: ${formatBytes(s.disk_usage_data)} | Snapshots: ${formatBytes(s.disk_usage_snapshots)}`,
        `Protocols: WebDAV=${s.webdav} Samba=${s.samba} SSH=${s.ssh}`,
        `External: ${s.external_reachability} | ZFS: ${s.zfs}`,
        `Paid until: ${s.paid_until} | Cancelled: ${s.cancelled} | Locked: ${s.locked}`,
      ].join('\n');
    }
  );

  register(
    'hetzner_storagebox_update',
    'Update Storage Box settings (protocols, name)',
    {
      storagebox_id: z.number().describe('Storage Box ID'),
      storagebox_name: z
        .string()
        .optional()
        .describe('New name'),
      webdav: z.boolean().optional().describe('Enable WebDAV'),
      samba: z.boolean().optional().describe('Enable Samba/CIFS'),
      ssh: z.boolean().optional().describe('Enable SSH/SFTP'),
      external_reachability: z
        .boolean()
        .optional()
        .describe('Enable external reachability'),
      zfs: z.boolean().optional().describe('Enable ZFS'),
    },
    async (args) => {
      const { storagebox_id, ...settings } = args as { storagebox_id: number; [key: string]: unknown };
      const body: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(settings)) {
        if (value !== undefined) body[key] = value;
      }

      await robot.request(`/storagebox/${storagebox_id}`, {
        method: 'POST',
        body,
      });
      return `Storage Box #${storagebox_id} updated.`;
    }
  );

  register(
    'hetzner_storagebox_snapshots',
    'List snapshots for a Storage Box',
    { storagebox_id: z.number().describe('Storage Box ID') },
    async (args) => {
      const { storagebox_id } = args as { storagebox_id: number };
      const snapshots = await robot.request<
        Array<{ snapshot: { name: string; timestamp: string; size: number } }>
      >(`/storagebox/${storagebox_id}/snapshot`);

      if (snapshots.length === 0) return 'No snapshots found.';

      return snapshots
        .map(
          (s) =>
            `${s.snapshot.name} — ${s.snapshot.timestamp} (${formatBytes(s.snapshot.size)})`
        )
        .join('\n');
    }
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}
