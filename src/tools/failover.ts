import { z } from 'zod';
import type { RobotClient } from '../api/robot-client.js';
import type { RobotFailover } from '../types/robot.js';
import type { ToolRegistrar } from '../index.js';

export function registerFailoverTools(
  register: ToolRegistrar,
  robot: RobotClient
): void {
  register(
    'hetzner_failover_list',
    'List all failover IPs',
    {},
    async () => {
      const failovers = await robot.request<RobotFailover[]>('/failover');
      if (failovers.length === 0) return 'No failover IPs found.';

      return failovers
        .map(
          (f) =>
            `${f.failover.ip}/${f.failover.netmask} → active: ${f.failover.active_server_ip} (server: ${f.failover.server_ip} #${f.failover.server_number})`
        )
        .join('\n');
    }
  );

  register(
    'hetzner_failover_get',
    'Get details for a specific failover IP',
    { failover_ip: z.string().describe('Failover IP address') },
    async (args) => {
      const { failover_ip } = args as { failover_ip: string };
      const result = await robot.request<RobotFailover>(
        `/failover/${failover_ip}`
      );
      const f = result.failover;
      return [
        `Failover IP: ${f.ip}/${f.netmask}`,
        `Server: ${f.server_ip} (#${f.server_number})`,
        `Active server: ${f.active_server_ip}`,
      ].join('\n');
    }
  );

  register(
    'hetzner_failover_route',
    'Route a failover IP to a different server. WARNING: This changes which server handles traffic for this IP.',
    {
      failover_ip: z.string().describe('Failover IP address'),
      active_server_ip: z
        .string()
        .describe('Target server IP to route traffic to'),
    },
    async (args) => {
      const { failover_ip, active_server_ip } = args as { failover_ip: string; active_server_ip: string };
      await robot.request(`/failover/${failover_ip}`, {
        method: 'POST',
        body: { active_server_ip },
      });
      return `Failover ${failover_ip} routed to ${active_server_ip}.`;
    }
  );

  register(
    'hetzner_failover_delete_route',
    'Delete failover routing (return to default server). WARNING: This will change traffic routing.',
    {
      failover_ip: z.string().describe('Failover IP address'),
    },
    async (args) => {
      const { failover_ip } = args as { failover_ip: string };
      await robot.request(`/failover/${failover_ip}`, { method: 'DELETE' });
      return `Failover routing for ${failover_ip} deleted (returned to default).`;
    }
  );
}
