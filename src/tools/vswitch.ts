import { z } from 'zod';
import type { RobotClient } from '../api/robot-client.js';
import type { RobotVSwitch } from '../types/robot.js';
import type { ToolRegistrar } from '../index.js';

export function registerVSwitchTools(
  register: ToolRegistrar,
  robot: RobotClient
): void {
  register(
    'hetzner_vswitch_list',
    'List all vSwitches',
    {},
    async () => {
      const vswitches = await robot.request<RobotVSwitch[]>('/vswitch');
      if (vswitches.length === 0) return 'No vSwitches found.';

      return vswitches
        .map(
          (v) =>
            `#${v.id} ${v.name} (VLAN ${v.vlan}) — ${v.server.length} servers, ${v.subnet.length} subnets | cancelled: ${v.cancelled}`
        )
        .join('\n');
    }
  );

  register(
    'hetzner_vswitch_get',
    'Get details for a specific vSwitch',
    { vswitch_id: z.number().describe('vSwitch ID') },
    async (args) => {
      const { vswitch_id } = args as { vswitch_id: number };
      const v = await robot.request<RobotVSwitch>(
        `/vswitch/${vswitch_id}`
      );
      const lines = [
        `vSwitch #${v.id}: ${v.name}`,
        `VLAN: ${v.vlan} | Cancelled: ${v.cancelled}`,
        '',
        `Servers (${v.server.length}):`,
        ...v.server.map(
          (s) => `  ${s.server_ip} (#${s.server_number}) [${s.status}]`
        ),
        '',
        `Subnets (${v.subnet.length}):`,
        ...v.subnet.map(
          (s) => `  ${s.ip}/${s.mask} (gw: ${s.gateway})`
        ),
      ];
      if (v.cloud_network.length > 0) {
        lines.push(
          '',
          `Cloud Networks (${v.cloud_network.length}):`,
          ...v.cloud_network.map(
            (c) => `  #${c.id} ${c.ip}/${c.mask} (gw: ${c.gateway})`
          )
        );
      }
      return lines.join('\n');
    }
  );

  register(
    'hetzner_vswitch_create',
    'Create a new vSwitch',
    {
      name: z.string().describe('vSwitch name'),
      vlan: z.number().describe('VLAN ID (1-4094)'),
    },
    async (args) => {
      const { name, vlan } = args as { name: string; vlan: number };
      const result = await robot.request<RobotVSwitch>('/vswitch', {
        method: 'POST',
        body: { name, vlan },
      });
      return `vSwitch created: #${result.id} ${result.name} (VLAN ${result.vlan})`;
    }
  );

  register(
    'hetzner_vswitch_delete',
    'Delete a vSwitch. WARNING: This removes the vSwitch and disconnects all servers.',
    { vswitch_id: z.number().describe('vSwitch ID to delete') },
    async (args) => {
      const { vswitch_id } = args as { vswitch_id: number };
      await robot.request(`/vswitch/${vswitch_id}`, { method: 'DELETE' });
      return `vSwitch #${vswitch_id} deleted.`;
    }
  );

  register(
    'hetzner_vswitch_add_server',
    'Add a server to a vSwitch',
    {
      vswitch_id: z.number().describe('vSwitch ID'),
      server: z.number().describe('Server number to add'),
    },
    async (args) => {
      const { vswitch_id, server } = args as { vswitch_id: number; server: number };
      await robot.request(`/vswitch/${vswitch_id}/server`, {
        method: 'POST',
        body: { server },
      });
      return `Server #${server} added to vSwitch #${vswitch_id}.`;
    }
  );

  register(
    'hetzner_vswitch_remove_server',
    'Remove a server from a vSwitch',
    {
      vswitch_id: z.number().describe('vSwitch ID'),
      server: z.number().describe('Server number to remove'),
    },
    async (args) => {
      const { vswitch_id, server } = args as { vswitch_id: number; server: number };
      await robot.request(`/vswitch/${vswitch_id}/server`, {
        method: 'DELETE',
        body: { server },
      });
      return `Server #${server} removed from vSwitch #${vswitch_id}.`;
    }
  );
}
