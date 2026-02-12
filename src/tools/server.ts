import { z } from 'zod';
import type { RobotClient } from '../api/robot-client.js';
import type {
  RobotServer,
  RobotServerDetail,
  RobotResetResponse,
  RobotRescueResponse,
} from '../types/robot.js';
import type { ToolRegistrar } from '../index.js';

export function registerServerTools(
  register: ToolRegistrar,
  robot: RobotClient
): void {
  register(
    'hetzner_server_list',
    'List all dedicated servers in your Hetzner Robot account',
    {},
    async () => {
      const servers = await robot.request<RobotServer[]>('/server');
      const lines = servers.map((s) => {
        const srv = s.server;
        return `#${srv.server_number} ${srv.server_name} (${srv.server_ip}) — ${srv.product} @ ${srv.dc} [${srv.status}]`;
      });
      return lines.join('\n') || 'No servers found.';
    }
  );

  register(
    'hetzner_server_get',
    'Get detailed information about a specific server',
    { server_ip: z.string().describe('Server main IP address') },
    async (args) => {
      const { server_ip } = args as { server_ip: string };
      const result = await robot.request<RobotServerDetail>(
        `/server/${server_ip}`
      );
      const s = result.server;
      return [
        `Server #${s.server_number}: ${s.server_name}`,
        `IP: ${s.server_ip} | IPv6: ${s.server_ipv6_net}`,
        `Product: ${s.product} | DC: ${s.dc}`,
        `Status: ${s.status} | Cancelled: ${s.cancelled}`,
        `Traffic: ${s.traffic} | Paid until: ${s.paid_until}`,
        `Features: reset=${s.reset} rescue=${s.rescue} vnc=${s.vnc} wol=${s.wol}`,
        `IPs: ${s.ip.join(', ')}`,
        `Subnets: ${s.subnet.map((sub) => `${sub.ip}/${sub.mask}`).join(', ')}`,
      ].join('\n');
    }
  );

  register(
    'hetzner_server_rename',
    'Rename a dedicated server',
    {
      server_ip: z.string().describe('Server main IP address'),
      server_name: z.string().describe('New server name'),
    },
    async (args) => {
      const { server_ip, server_name } = args as { server_ip: string; server_name: string };
      await robot.request(`/server/${server_ip}`, {
        method: 'POST',
        body: { server_name },
      });
      return `Server ${server_ip} renamed to "${server_name}".`;
    }
  );

  register(
    'hetzner_server_reboot',
    'Software reboot a server. WARNING: This will restart the server and cause brief downtime.',
    {
      server_ip: z.string().describe('Server main IP address'),
      type: z
        .enum(['sw', 'hw', 'man'])
        .default('sw')
        .describe(
          'Reset type: sw=software, hw=hardware (requires manual), man=manual'
        ),
    },
    async (args) => {
      const { server_ip, type } = args as { server_ip: string; type: string };
      const result = await robot.request<RobotResetResponse>(
        `/reset/${server_ip}`,
        {
          method: 'POST',
          body: { type },
        }
      );
      return `Reset initiated for ${result.reset.server_ip} (type: ${result.reset.type}).`;
    }
  );

  register(
    'hetzner_server_rescue_enable',
    'Enable rescue mode on a server. WARNING: Next reboot will boot into rescue system. Data on disk is NOT accessible until normal boot.',
    {
      server_ip: z.string().describe('Server main IP address'),
      os: z
        .enum(['linux', 'linuxold', 'freebsd', 'freebsdax', 'vkvm'])
        .default('linux')
        .describe('Rescue OS to boot'),
      arch: z
        .enum(['64', '32'])
        .default('64')
        .describe('Architecture'),
      authorized_key: z
        .string()
        .optional()
        .describe('SSH key fingerprint to authorize'),
    },
    async (args) => {
      const { server_ip, os, arch, authorized_key } = args as { server_ip: string; os: string; arch: string; authorized_key?: string };
      const body: Record<string, unknown> = { os, arch };
      if (authorized_key) body.authorized_key = authorized_key;

      const result = await robot.request<RobotRescueResponse>(
        `/boot/${server_ip}/rescue`,
        { method: 'POST', body }
      );
      const r = result.rescue;
      const lines = [
        `Rescue mode enabled for server #${r.server_number} (${r.server_ip})`,
        `OS: ${r.os} (${r.arch}-bit)`,
        `Active: ${r.active}`,
      ];
      if (r.password) lines.push(`Password: ${r.password}`);
      if (r.authorized_key.length)
        lines.push(`Authorized keys: ${r.authorized_key.join(', ')}`);
      return lines.join('\n');
    }
  );

  register(
    'hetzner_server_rescue_disable',
    'Disable rescue mode. Next reboot will boot normally.',
    { server_ip: z.string().describe('Server main IP address') },
    async (args) => {
      const { server_ip } = args as { server_ip: string };
      await robot.request(`/boot/${server_ip}/rescue`, { method: 'DELETE' });
      return `Rescue mode disabled for ${server_ip}. Next reboot will boot normally.`;
    }
  );
}
