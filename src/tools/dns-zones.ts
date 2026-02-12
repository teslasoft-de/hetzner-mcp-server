import { z } from 'zod';
import type { DnsClient } from '../api/dns-client.js';
import type {
  DnsZone,
  DnsSingleResponse,
  DnsZoneExport,
  DnsValidation,
} from '../types/dns.js';
import type { ToolRegistrar } from '../index.js';

export function registerDnsZoneTools(
  register: ToolRegistrar,
  dns: DnsClient
): void {
  register(
    'hetzner_dns_zones_list',
    'List all DNS zones in your Hetzner DNS account',
    {
      name: z
        .string()
        .optional()
        .describe('Filter by zone name (exact match)'),
    },
    async (args) => {
      const { name } = args as { name?: string };
      const params: Record<string, string> = {};
      if (name) params.name = name;

      const zones = await dns.requestAllPages<DnsZone>('/zones', params);
      if (zones.length === 0) return 'No DNS zones found.';

      return zones
        .map(
          (z) =>
            `${z.name} (${z.id}) — ${z.records_count} records, status: ${z.status}, paused: ${z.paused}`
        )
        .join('\n');
    }
  );

  register(
    'hetzner_dns_zone_get',
    'Get detailed information about a DNS zone',
    { zone_id: z.string().describe('Zone ID') },
    async (args) => {
      const { zone_id } = args as { zone_id: string };
      const result = await dns.request<DnsSingleResponse<DnsZone>>(
        `/zones/${zone_id}`
      );
      const zone = result.data;
      return [
        `Zone: ${zone.name} (${zone.id})`,
        `Status: ${zone.status} | Paused: ${zone.paused}`,
        `TTL: ${zone.ttl} | Records: ${zone.records_count}`,
        `NS: ${zone.ns.join(', ')}`,
        `Registrar: ${zone.registrar}`,
        `Created: ${zone.created} | Modified: ${zone.modified}`,
        `Secondary DNS: ${zone.is_secondary_dns}`,
        zone.txt_verification
          ? `TXT Verification: ${zone.txt_verification.name} = ${zone.txt_verification.token}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
    }
  );

  register(
    'hetzner_dns_zone_create',
    'Create a new DNS zone',
    {
      name: z.string().describe('Domain name (e.g. example.com)'),
      ttl: z.number().optional().describe('Default TTL in seconds'),
    },
    async (args) => {
      const { name, ttl } = args as { name: string; ttl?: number };
      const body: Record<string, unknown> = { name };
      if (ttl !== undefined) body.ttl = ttl;

      const result = await dns.request<DnsSingleResponse<DnsZone>>('/zones', {
        method: 'POST',
        body,
      });
      const zone = result.data;
      return `Zone created: ${zone.name} (${zone.id}), status: ${zone.status}`;
    }
  );

  register(
    'hetzner_dns_zone_update',
    'Update a DNS zone',
    {
      zone_id: z.string().describe('Zone ID'),
      name: z.string().describe('Domain name'),
      ttl: z.number().optional().describe('Default TTL in seconds'),
    },
    async (args) => {
      const { zone_id, name, ttl } = args as { zone_id: string; name: string; ttl?: number };
      const body: Record<string, unknown> = { name };
      if (ttl !== undefined) body.ttl = ttl;

      const result = await dns.request<DnsSingleResponse<DnsZone>>(
        `/zones/${zone_id}`,
        { method: 'PUT', body }
      );
      return `Zone updated: ${result.data.name} (${result.data.id})`;
    }
  );

  register(
    'hetzner_dns_zone_delete',
    'Delete a DNS zone. WARNING: This permanently removes the zone and ALL its records.',
    { zone_id: z.string().describe('Zone ID to delete') },
    async (args) => {
      const { zone_id } = args as { zone_id: string };
      await dns.request(`/zones/${zone_id}`, { method: 'DELETE' });
      return `Zone ${zone_id} deleted.`;
    }
  );

  register(
    'hetzner_dns_zone_export',
    'Export a DNS zone as BIND zone file format',
    { zone_id: z.string().describe('Zone ID') },
    async (args) => {
      const { zone_id } = args as { zone_id: string };
      const result = await dns.request<DnsZoneExport>(
        `/zones/${zone_id}/export`
      );
      return result.zone;
    }
  );

  register(
    'hetzner_dns_zone_validate',
    'Validate a BIND zone file',
    {
      zone_file: z
        .string()
        .describe('BIND zone file content to validate'),
    },
    async (args) => {
      const { zone_file } = args as { zone_file: string };
      const result = await dns.request<DnsValidation>(
        '/zones/file/validate',
        {
          method: 'POST',
          body: { zone_file },
        }
      );
      return [
        `Parsed records: ${result.parsed_records}`,
        `Valid records:`,
        ...result.valid_records.map(
          (r) => `  ${r.name} ${r.type} ${r.value} (TTL: ${r.ttl})`
        ),
      ].join('\n');
    }
  );
}
