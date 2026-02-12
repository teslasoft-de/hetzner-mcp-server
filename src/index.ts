import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import type { ZodRawShape } from 'zod';

import { loadConfig, describeConfig } from './config.js';
import { RobotClient, RobotApiError } from './api/robot-client.js';
import { DnsClient, DnsApiError } from './api/dns-client.js';
import { registerServerTools } from './tools/server.js';
import { registerFirewallTools } from './tools/firewall.js';
import { registerIpTools } from './tools/ip.js';
import { registerFailoverTools } from './tools/failover.js';
import { registerSshKeyTools } from './tools/ssh-keys.js';
import { registerStorageBoxTools } from './tools/storage-box.js';
import { registerVSwitchTools } from './tools/vswitch.js';
import { registerDnsZoneTools } from './tools/dns-zones.js';
import { registerDnsRecordTools } from './tools/dns-records.js';

/**
 * Tool registrar function passed to each tool module.
 * Wraps the MCP server's tool() method with error handling.
 * Args type uses Record<string, unknown> — runtime validation is handled by zod schemas.
 */
export type ToolRegistrar = (
  name: string,
  description: string,
  params: ZodRawShape,
  handler: (args: Record<string, unknown>) => Promise<string>
) => void;

function createRegistrar(server: McpServer): ToolRegistrar {
  return (name, description, params, handler) => {
    server.tool(name, description, params, async (args) => {
      try {
        const result = await handler(args as Record<string, unknown>);
        return { content: [{ type: 'text', text: result }] };
      } catch (error) {
        const message =
          error instanceof RobotApiError || error instanceof DnsApiError
            ? error.message
            : error instanceof Error
              ? `Unexpected error: ${error.message}`
              : 'Unknown error occurred';

        console.error(`[${name}] ${message}`);
        return {
          content: [{ type: 'text', text: message }],
          isError: true,
        };
      }
    });
  };
}

async function main() {
  const config = loadConfig();

  const server = new McpServer({
    name: 'hetzner-mcp-server',
    version: '0.1.0',
  });

  const register = createRegistrar(server);

  // Create API clients for configured backends
  const robot = config.robot ? new RobotClient(config.robot) : null;
  const dns = config.dns ? new DnsClient(config.dns) : null;

  // Register Robot API tools (if configured)
  if (robot) {
    registerServerTools(register, robot);
    registerFirewallTools(register, robot);
    registerIpTools(register, robot);
    registerFailoverTools(register, robot);
    registerSshKeyTools(register, robot);
    registerStorageBoxTools(register, robot);
    registerVSwitchTools(register, robot);
  }

  // Register DNS API tools (if configured)
  if (dns) {
    registerDnsZoneTools(register, dns);
    registerDnsRecordTools(register, dns);
  }

  // Status tool for checking what's configured
  server.tool(
    'hetzner_status',
    'Show which Hetzner APIs are configured and available',
    {},
    async () => ({
      content: [
        {
          type: 'text' as const,
          text: [
            'Hetzner MCP Server v0.1.0',
            '',
            describeConfig(config),
            '',
            `Robot tools: ${robot ? 'enabled (7 groups)' : 'disabled'}`,
            `DNS tools: ${dns ? 'enabled (2 groups)' : 'disabled'}`,
          ].join('\n'),
        },
      ],
    })
  );

  // Start server
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error(
    `Hetzner MCP Server started.\n${describeConfig(config)}`
  );
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
