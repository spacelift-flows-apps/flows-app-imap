import { defineApp } from "@slflows/sdk/v1";
import { blocks } from "./blocks/index";
import { connectToImap } from "./imapConfig";
import { ImapAppConfig } from "./types";

export const app = defineApp({
  name: "IMAP Email",
  installationInstructions: `
Connect to IMAP servers to monitor email folders and receive new email notifications.

**For Gmail users:**
1. Host: imap.gmail.com
2. Port: 993
3. Enable 2-factor authentication in your Google account
4. Generate an App Password (not your regular password): 
   Google Account → Security → 2-Step Verification → App passwords
5. Use your email address and the app password

**General setup:**
1. Add your IMAP server host
2. Enter your email address
3. Enter your password or app-specific password
4. Configure port and security settings as needed
5. Start using the blocks to subscribe to folders
  `.trim(),

  blocks,

  async onSync({ app }) {
    // Test IMAP connection with detailed config
    try {
      const client = await connectToImap(app.config as ImapAppConfig);

      // Test that we can list mailboxes
      await client.list();
      await client.logout();

      return { newStatus: "ready" };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error("IMAP connection test failed:", errorMessage);

      // Provide more specific error messages where possible.
      if (errorMessage.includes("ENOTFOUND")) {
        console.error("Host not found - check server address");
      } else if (errorMessage.includes("ECONNREFUSED")) {
        console.error("Connection refused - check host and port");
      } else if (errorMessage.includes("timeout")) {
        console.error("Connection timeout - check network/firewall");
      } else if (errorMessage.includes("authentication")) {
        console.error("Authentication failed - check credentials");
      } else if (errorMessage.includes("Connection ended unexpectedly")) {
        console.error(
          "Server closed connection - check TLS/SSL settings or server compatibility",
        );
      } else if (
        errorMessage.includes("DEPTH_ZERO_SELF_SIGNED_CERT") ||
        errorMessage.includes("self-signed certificate")
      ) {
        console.error(
          "Certificate validation failed - this may be a network/proxy issue or server configuration problem",
        );
      } else {
        console.error("Unknown error, see above for details");
      }

      return { newStatus: "failed" };
    }
  },

  config: {
    host: {
      name: "IMAP Server Host",
      description: "IMAP server hostname (e.g., imap.gmail.com)",
      type: "string",
      required: true,
      fixed: true,
    },
    user: {
      name: "Email Address",
      description: "Your email address for authentication",
      type: "string",
      required: true,
      fixed: true,
    },
    password: {
      name: "Password",
      description: "Your password or app-specific password",
      type: "string",
      required: true,
      sensitive: true,
    },
    port: {
      name: "Port",
      description: "IMAP server port",
      type: "number",
      required: false,
      default: 993,
    },
    secure: {
      name: "Use TLS/SSL",
      description: "Use secure connection (TLS/SSL)",
      type: "boolean",
      required: false,
      default: true,
    },
    authTimeout: {
      name: "Auth Timeout (ms)",
      description: "Authentication timeout in milliseconds",
      type: "number",
      required: false,
      default: 10000,
    },
    allowUnauthorizedTls: {
      name: "Allow Unauthorized TLS",
      description:
        "DANGER: Allow self-signed certificates. Only enable if you must use a server with invalid certificates. This reduces security.",
      type: "boolean",
      required: false,
      default: false,
    },
  },
});
