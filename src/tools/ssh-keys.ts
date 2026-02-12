import { z } from 'zod';
import type { RobotClient } from '../api/robot-client.js';
import type { RobotSSHKey } from '../types/robot.js';
import type { ToolRegistrar } from '../index.js';

export function registerSshKeyTools(
  register: ToolRegistrar,
  robot: RobotClient
): void {
  register(
    'hetzner_ssh_key_list',
    'List all SSH keys stored in Hetzner Robot',
    {},
    async () => {
      const keys = await robot.request<RobotSSHKey[]>('/key');
      if (keys.length === 0) return 'No SSH keys found.';

      return keys
        .map(
          (k) =>
            `${k.key.name} — ${k.key.type} ${k.key.size}-bit (${k.key.fingerprint})`
        )
        .join('\n');
    }
  );

  register(
    'hetzner_ssh_key_get',
    'Get a specific SSH key by fingerprint',
    {
      fingerprint: z
        .string()
        .describe('SSH key fingerprint'),
    },
    async (args) => {
      const { fingerprint } = args as { fingerprint: string };
      const result = await robot.request<RobotSSHKey>(
        `/key/${fingerprint}`
      );
      const k = result.key;
      return [
        `Name: ${k.name}`,
        `Type: ${k.type} | Size: ${k.size}-bit`,
        `Fingerprint: ${k.fingerprint}`,
        `Data: ${k.data.substring(0, 80)}...`,
      ].join('\n');
    }
  );

  register(
    'hetzner_ssh_key_create',
    'Store a new SSH public key in Hetzner Robot',
    {
      name: z.string().describe('Key name/label'),
      data: z
        .string()
        .describe(
          'SSH public key data (e.g. "ssh-ed25519 AAAA...")'
        ),
    },
    async (args) => {
      const { name, data } = args as { name: string; data: string };
      const result = await robot.request<RobotSSHKey>('/key', {
        method: 'POST',
        body: { name, data },
      });
      return `SSH key created: ${result.key.name} (${result.key.fingerprint})`;
    }
  );

  register(
    'hetzner_ssh_key_rename',
    'Rename an SSH key',
    {
      fingerprint: z.string().describe('SSH key fingerprint'),
      name: z.string().describe('New key name'),
    },
    async (args) => {
      const { fingerprint, name } = args as { fingerprint: string; name: string };
      await robot.request(`/key/${fingerprint}`, {
        method: 'POST',
        body: { name },
      });
      return `SSH key ${fingerprint} renamed to "${name}".`;
    }
  );

  register(
    'hetzner_ssh_key_delete',
    'Delete an SSH key from Hetzner Robot. WARNING: This removes the key from all future rescue/install operations.',
    {
      fingerprint: z.string().describe('SSH key fingerprint to delete'),
    },
    async (args) => {
      const { fingerprint } = args as { fingerprint: string };
      await robot.request(`/key/${fingerprint}`, { method: 'DELETE' });
      return `SSH key ${fingerprint} deleted.`;
    }
  );
}
