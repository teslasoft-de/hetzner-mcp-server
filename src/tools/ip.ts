import { z } from 'zod';
import type { RobotClient } from '../api/robot-client.js';
import type { RobotIP } from '../types/robot.js';
import type { ToolRegistrar } from '../index.js';

export function registerIpTools(
  register: ToolRegistrar,
  robot: RobotClient
): void {
  register(
    'hetzner_ip_list',
    'List all IP addresses across all servers',
    {
      server_ip: z
        .string()
        .optional()
        .describe('Filter by server main IP'),
    },
    async (args) => {
      const { server_ip } = args as { server_ip?: string };
      const path = server_ip ? `/ip?server_ip=${server_ip}` : '/ip';
      const ips = await robot.request<RobotIP[]>(path);
      if (ips.length === 0) return 'No IPs found.';

      return ips
        .map(
          (entry) =>
            `${entry.ip.ip}/${entry.ip.mask} → server ${entry.ip.server_ip} (#${entry.ip.server_number}) | locked: ${entry.ip.locked} | mac: ${entry.ip.separate_mac ?? 'none'}`
        )
        .join('\n');
    }
  );

  register(
    'hetzner_ip_get',
    'Get details for a specific IP address',
    { ip: z.string().describe('IP address') },
    async (args) => {
      const { ip } = args as { ip: string };
      const result = await robot.request<RobotIP>(`/ip/${ip}`);
      const i = result.ip;
      return [
        `IP: ${i.ip}/${i.mask}`,
        `Gateway: ${i.gateway} | Broadcast: ${i.broadcast}`,
        `Server: ${i.server_ip} (#${i.server_number})`,
        `Locked: ${i.locked} | MAC: ${i.separate_mac ?? 'none'}`,
        `Traffic warnings: ${i.traffic_warnings}`,
        `Traffic: hourly=${i.traffic_hourly} daily=${i.traffic_daily} monthly=${i.traffic_monthly}`,
      ].join('\n');
    }
  );

  register(
    'hetzner_ip_set_rdns',
    'Set reverse DNS (PTR record) for an IP address',
    {
      ip: z.string().describe('IP address'),
      ptr: z.string().describe('PTR record value (hostname)'),
    },
    async (args) => {
      const { ip, ptr } = args as { ip: string; ptr: string };
      await robot.request(`/rdns/${ip}`, {
        method: 'POST',
        body: { ptr },
      });
      return `Reverse DNS set: ${ip} → ${ptr}`;
    }
  );
}
