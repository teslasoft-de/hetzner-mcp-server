/** Robot API server object */
export interface RobotServer {
  server: {
    server_ip: string;
    server_ipv6_net: string;
    server_number: number;
    server_name: string;
    product: string;
    dc: string;
    traffic: string;
    status: 'ready' | 'in process';
    cancelled: boolean;
    paid_until: string;
    ip: string[];
    subnet: Array<{ ip: string; mask: string }>;
  };
}

/** Robot API single server detail */
export interface RobotServerDetail {
  server: RobotServer['server'] & {
    reset: boolean;
    rescue: boolean;
    vnc: boolean;
    windows: boolean;
    plesk: boolean;
    cpanel: boolean;
    wol: boolean;
    hot_swap: boolean;
  };
}

/** Robot API reset response */
export interface RobotResetResponse {
  reset: {
    server_ip: string;
    type: 'sw' | 'hw' | 'man';
  };
}

/** Robot API rescue mode */
export interface RobotRescueResponse {
  rescue: {
    server_ip: string;
    server_number: number;
    os: string;
    arch: number;
    active: boolean;
    password: string | null;
    authorized_key: string[];
    host_key: string[];
  };
}

/** Robot API firewall */
export interface RobotFirewallRule {
  ip_version: 'ipv4' | 'ipv6';
  name: string;
  dst_ip: string | null;
  dst_port: string | null;
  src_ip: string | null;
  src_port: string | null;
  protocol: string | null;
  tcp_flags: string | null;
  action: 'accept' | 'discard';
}

export interface RobotFirewall {
  firewall: {
    server_ip: string;
    server_number: number;
    status: 'active' | 'disabled' | 'in process';
    filter_ipv6: boolean;
    whitelist_hos: boolean;
    port: 'main' | 'kvm';
    rules: {
      input: RobotFirewallRule[];
      output: RobotFirewallRule[];
    };
  };
}

/** Robot API SSH key */
export interface RobotSSHKey {
  key: {
    name: string;
    fingerprint: string;
    type: string;
    size: number;
    data: string;
  };
}

/** Robot API IP */
export interface RobotIP {
  ip: {
    ip: string;
    gateway: string;
    mask: number;
    broadcast: string;
    server_ip: string;
    server_number: number;
    locked: boolean;
    separate_mac: string | null;
    traffic_warnings: boolean;
    traffic_hourly: number;
    traffic_daily: number;
    traffic_monthly: number;
  };
}

/** Robot API failover */
export interface RobotFailover {
  failover: {
    ip: string;
    netmask: string;
    server_ip: string;
    server_number: number;
    active_server_ip: string;
  };
}

/** Robot API Storage Box */
export interface RobotStorageBox {
  storagebox: {
    id: number;
    login: string;
    name: string;
    product: string;
    cancelled: boolean;
    locked: boolean;
    location: string;
    linked_server: number | null;
    paid_until: string;
    disk_quota: number;
    disk_usage: number;
    disk_usage_data: number;
    disk_usage_snapshots: number;
    webdav: boolean;
    samba: boolean;
    ssh: boolean;
    external_reachability: boolean;
    zfs: boolean;
    server: string;
  };
}

/** Robot API vSwitch */
export interface RobotVSwitch {
  id: number;
  name: string;
  vlan: number;
  cancelled: boolean;
  server: Array<{
    server_ip: string;
    server_number: number;
    status: 'ready' | 'in process';
  }>;
  subnet: Array<{
    ip: string;
    mask: number;
    gateway: string;
  }>;
  cloud_network: Array<{
    id: number;
    ip: string;
    mask: number;
    gateway: string;
  }>;
}

/** Robot API error */
export interface RobotError {
  error: {
    status: number;
    code: string;
    message: string;
  };
}
