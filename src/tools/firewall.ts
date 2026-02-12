import { z } from 'zod';
import type { RobotClient } from '../api/robot-client.js';
import type { RobotFirewall } from '../types/robot.js';
import type { ToolRegistrar } from '../index.js';

export function registerFirewallTools(
  register: ToolRegistrar,
  robot: RobotClient
): void {
  register(
    'hetzner_firewall_get',
    'Get firewall rules for a server',
    { server_ip: z.string().describe('Server main IP address') },
    async (args) => {
      const { server_ip } = args as { server_ip: string };
      const result = await robot.request<RobotFirewall>(
        `/firewall/${server_ip}`
      );
      const fw = result.firewall;
      const lines = [
        `Firewall for server #${fw.server_number} (${fw.server_ip})`,
        `Status: ${fw.status} | Port: ${fw.port} | IPv6 filter: ${fw.filter_ipv6}`,
        `Whitelist HOS: ${fw.whitelist_hos}`,
        '',
        '--- INPUT RULES ---',
        ...fw.rules.input.map(
          (r, i) =>
            `  ${i + 1}. ${r.action.toUpperCase()} ${r.protocol ?? 'any'} ${r.src_ip ?? '*'}:${r.src_port ?? '*'} → ${r.dst_ip ?? '*'}:${r.dst_port ?? '*'} (${r.name})`
        ),
        '',
        '--- OUTPUT RULES ---',
        ...fw.rules.output.map(
          (r, i) =>
            `  ${i + 1}. ${r.action.toUpperCase()} ${r.protocol ?? 'any'} ${r.src_ip ?? '*'}:${r.src_port ?? '*'} → ${r.dst_ip ?? '*'}:${r.dst_port ?? '*'} (${r.name})`
        ),
      ];
      return lines.join('\n');
    }
  );

  register(
    'hetzner_firewall_set_rules',
    'Set firewall rules for a server. WARNING: This REPLACES all existing rules. Review current rules first with hetzner_firewall_get.',
    {
      server_ip: z.string().describe('Server main IP address'),
      status: z
        .enum(['active', 'disabled'])
        .describe('Firewall status'),
      rules_input: z
        .array(
          z.object({
            action: z.enum(['accept', 'discard']),
            protocol: z.string().optional(),
            src_ip: z.string().optional(),
            src_port: z.string().optional(),
            dst_ip: z.string().optional(),
            dst_port: z.string().optional(),
            name: z.string(),
          })
        )
        .describe('Input (inbound) rules'),
    },
    async (args) => {
      const { server_ip, status, rules_input } = args as { server_ip: string; status: string; rules_input: Array<Record<string, unknown>> };
      const body: Record<string, unknown> = {
        status,
      };
      // Robot API expects rules as indexed form fields
      rules_input.forEach((rule, i) => {
        for (const [key, value] of Object.entries(rule)) {
          if (value !== undefined) {
            body[`rules[input][${i}][${key}]`] = value;
          }
        }
      });

      await robot.request(`/firewall/${server_ip}`, {
        method: 'POST',
        body,
      });
      return `Firewall rules updated for ${server_ip}. Status: ${status}, ${rules_input.length} input rules applied.`;
    }
  );
}
