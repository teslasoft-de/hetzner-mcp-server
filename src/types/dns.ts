/** DNS API zone */
export interface DnsZone {
  id: string;
  name: string;
  ttl: number;
  registrar: string;
  legacy_dns_host: string;
  legacy_ns: string[];
  ns: string[];
  created: string;
  verified: string;
  modified: string;
  project: string;
  owner: string;
  permission: string;
  zone_type: {
    id: string;
    name: string;
    description: string;
    prices: unknown;
  };
  status: 'verified' | 'failed' | 'pending';
  paused: boolean;
  is_secondary_dns: boolean;
  txt_verification: {
    name: string;
    token: string;
  };
  records_count: number;
}

/** DNS API record */
export interface DnsRecord {
  id: string;
  type: DnsRecordType;
  name: string;
  value: string;
  zone_id: string;
  created: string;
  modified: string;
  ttl?: number;
}

export type DnsRecordType =
  | 'A'
  | 'AAAA'
  | 'NS'
  | 'MX'
  | 'CNAME'
  | 'RP'
  | 'TXT'
  | 'SOA'
  | 'HINFO'
  | 'SRV'
  | 'DANE'
  | 'TLSA'
  | 'DS'
  | 'CAA';

/** DNS API paginated response */
export interface DnsPaginatedResponse<T> {
  data: T[];
  meta: {
    pagination: {
      page: number;
      per_page: number;
      previous_page: number;
      next_page: number;
      last_page: number;
      total_entries: number;
    };
  };
}

/** DNS API single response */
export interface DnsSingleResponse<T> {
  data: T;
}

/** DNS API error */
export interface DnsError {
  error: {
    message: string;
    code: number;
  };
}

/** DNS API zone file export */
export interface DnsZoneExport {
  zone: string; // BIND format zone file content
}

/** DNS API validation result */
export interface DnsValidation {
  parsed_records: number;
  valid_records: Array<{
    name: string;
    type: string;
    value: string;
    ttl: number;
  }>;
}

/** DNS bulk create request */
export interface DnsBulkCreateRequest {
  records: Array<{
    name: string;
    type: DnsRecordType;
    value: string;
    zone_id: string;
    ttl?: number;
  }>;
}

/** DNS bulk create response */
export interface DnsBulkCreateResponse {
  records: DnsRecord[];
  valid_records: DnsRecord[];
  invalid_records: Array<{
    record: DnsRecord;
    message: string;
  }>;
}
