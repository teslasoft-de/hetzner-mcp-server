import { z } from 'zod';
import type { DnsClient } from '../api/dns-client.js';
import type {
  DnsRecord,
  DnsRecordType,
  DnsSingleResponse,
  DnsBulkCreateResponse,
} from '../types/dns.js';
import type { ToolRegistrar } from '../index.js';

const recordTypeEnum = z.enum([
  'A',
  'AAAA',
  'NS',
  'MX',
  'CNAME',
  'RP',
  'TXT',
  'SOA',
  'HINFO',
  'SRV',
  'DANE',
  'TLSA',
  'DS',
  'CAA',
]);

export function registerDnsRecordTools(
  register: ToolRegistrar,
  dns: DnsClient
): void {
  register(
    'hetzner_dns_records_list',
    'List DNS records for a zone',
    {
      zone_id: z.string().describe('Zone ID'),
      type: recordTypeEnum
        .optional()
        .describe('Filter by record type (A, AAAA, CNAME, etc.)'),
      name: z
        .string()
        .optional()
        .describe('Filter by record name'),
    },
    async (args) => {
      const { zone_id, type, name } = args as { zone_id: string; type?: DnsRecordType; name?: string };
      const params: Record<string, string> = { zone_id };
      if (type) params.type = type;
      if (name) params.name = name;

      const records = await dns.requestAllPages<DnsRecord>(
        '/records',
        params
      );
      if (records.length === 0) return 'No records found.';

      return records
        .map(
          (r) =>
            `${r.id} | ${r.type.padEnd(5)} ${r.name.padEnd(30)} → ${r.value}${r.ttl ? ` (TTL: ${r.ttl})` : ''}`
        )
        .join('\n');
    }
  );

  register(
    'hetzner_dns_record_get',
    'Get a specific DNS record by ID',
    { record_id: z.string().describe('Record ID') },
    async (args) => {
      const { record_id } = args as { record_id: string };
      const result = await dns.request<DnsSingleResponse<DnsRecord>>(
        `/records/${record_id}`
      );
      const r = result.data;
      return [
        `Record: ${r.id}`,
        `Type: ${r.type} | Name: ${r.name}`,
        `Value: ${r.value}`,
        `Zone: ${r.zone_id}`,
        `TTL: ${r.ttl ?? 'default'}`,
        `Created: ${r.created} | Modified: ${r.modified}`,
      ].join('\n');
    }
  );

  register(
    'hetzner_dns_record_create',
    'Create a new DNS record',
    {
      zone_id: z.string().describe('Zone ID'),
      type: recordTypeEnum.describe('Record type (A, AAAA, CNAME, MX, TXT, etc.)'),
      name: z
        .string()
        .describe('Record name (e.g. "@" for root, "www", "mail")'),
      value: z
        .string()
        .describe('Record value (e.g. IP address, hostname)'),
      ttl: z
        .number()
        .optional()
        .describe('TTL in seconds (omit for zone default)'),
    },
    async (args) => {
      const { zone_id, type, name, value, ttl } = args as { zone_id: string; type: DnsRecordType; name: string; value: string; ttl?: number };
      const body: Record<string, unknown> = {
        zone_id,
        type,
        name,
        value,
      };
      if (ttl !== undefined) body.ttl = ttl;

      const result = await dns.request<DnsSingleResponse<DnsRecord>>(
        '/records',
        { method: 'POST', body }
      );
      const r = result.data;
      return `Record created: ${r.id} | ${r.type} ${r.name} → ${r.value}`;
    }
  );

  register(
    'hetzner_dns_record_update',
    'Update an existing DNS record',
    {
      record_id: z.string().describe('Record ID to update'),
      zone_id: z.string().describe('Zone ID'),
      type: recordTypeEnum.describe('Record type'),
      name: z.string().describe('Record name'),
      value: z.string().describe('New record value'),
      ttl: z.number().optional().describe('TTL in seconds'),
    },
    async (args) => {
      const { record_id, zone_id, type, name, value, ttl } = args as { record_id: string; zone_id: string; type: DnsRecordType; name: string; value: string; ttl?: number };
      const body: Record<string, unknown> = {
        zone_id,
        type,
        name,
        value,
      };
      if (ttl !== undefined) body.ttl = ttl;

      const result = await dns.request<DnsSingleResponse<DnsRecord>>(
        `/records/${record_id}`,
        { method: 'PUT', body }
      );
      const r = result.data;
      return `Record updated: ${r.id} | ${r.type} ${r.name} → ${r.value}`;
    }
  );

  register(
    'hetzner_dns_record_delete',
    'Delete a DNS record. WARNING: This permanently removes the record.',
    { record_id: z.string().describe('Record ID to delete') },
    async (args) => {
      const { record_id } = args as { record_id: string };
      await dns.request(`/records/${record_id}`, { method: 'DELETE' });
      return `Record ${record_id} deleted.`;
    }
  );

  register(
    'hetzner_dns_records_bulk_create',
    'Create multiple DNS records at once. WARNING: Creates all records in a single API call.',
    {
      zone_id: z.string().describe('Zone ID for all records'),
      records: z
        .array(
          z.object({
            type: recordTypeEnum,
            name: z.string(),
            value: z.string(),
            ttl: z.number().optional(),
          })
        )
        .describe('Array of records to create'),
    },
    async (args) => {
      const { zone_id, records } = args as { zone_id: string; records: Array<{ type: DnsRecordType; name: string; value: string; ttl?: number }> };
      const body = {
        records: records.map((r) => ({ ...r, zone_id })),
      };
      const result = await dns.request<DnsBulkCreateResponse>(
        '/records/bulk',
        { method: 'POST', body }
      );
      const lines = [
        `Bulk create complete:`,
        `  Valid: ${result.valid_records.length}`,
      ];
      if (result.invalid_records.length > 0) {
        lines.push(`  Invalid: ${result.invalid_records.length}`);
        for (const inv of result.invalid_records) {
          lines.push(
            `    ${inv.record.type} ${inv.record.name}: ${inv.message}`
          );
        }
      }
      return lines.join('\n');
    }
  );
}
