import { ImapFlow } from "imapflow";
import { ImapAppConfig } from "./types";

export function createImapFlowConfig(appConfig: ImapAppConfig) {
  const {
    host,
    port,
    secure,
    user,
    password,
    authTimeout,
    allowUnauthorizedTls,
  } = appConfig;

  return {
    host,
    port: port || 993,
    secure: secure !== false, // default to true
    auth: {
      user,
      pass: password,
    },
    authTimeout: authTimeout || 3000,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    tls: {
      // Secure by default: only disable validation if explicitly configured
      rejectUnauthorized: allowUnauthorizedTls !== true,
      servername: host,
    },
  };
}

export async function connectToImap(
  appConfig: ImapAppConfig,
): Promise<ImapFlow> {
  const config = createImapFlowConfig(appConfig);
  const client = new ImapFlow(config);
  await client.connect();
  return client;
}
