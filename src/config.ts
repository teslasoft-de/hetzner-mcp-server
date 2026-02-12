export interface HetznerConfig {
  robot: {
    user: string;
    password: string;
    baseUrl: string;
  } | null;
  dns: {
    token: string;
    baseUrl: string;
  } | null;
}

export function loadConfig(): HetznerConfig {
  const robotUser = process.env.HETZNER_ROBOT_USER;
  const robotPassword = process.env.HETZNER_ROBOT_PASSWORD;
  const dnsToken = process.env.HETZNER_DNS_TOKEN;

  return {
    robot:
      robotUser && robotPassword
        ? {
            user: robotUser,
            password: robotPassword,
            baseUrl:
              process.env.HETZNER_ROBOT_URL ??
              'https://robot-ws.your-server.de',
          }
        : null,
    dns: dnsToken
      ? {
          token: dnsToken,
          baseUrl:
            process.env.HETZNER_DNS_URL ?? 'https://dns.hetzner.com/api/v1',
        }
      : null,
  };
}

export function describeConfig(config: HetznerConfig): string {
  const parts: string[] = [];
  if (config.robot) {
    parts.push(`Robot API: configured (user: ${config.robot.user})`);
  } else {
    parts.push(
      'Robot API: not configured (set HETZNER_ROBOT_USER + HETZNER_ROBOT_PASSWORD)'
    );
  }
  if (config.dns) {
    parts.push('DNS API: configured');
  } else {
    parts.push('DNS API: not configured (set HETZNER_DNS_TOKEN)');
  }
  return parts.join('\n');
}
