import { AppBlock, events, kv } from "@slflows/sdk/v1";
import { connectToImap } from "../imapConfig";
import { EmailEvent, ImapAppConfig } from "../types";
// @ts-ignore - mailparser types may not be available
import { simpleParser } from "mailparser";

const LAST_UID_KEY = "lastUid";

function extractEmailAddress(addressField: any): string {
  if (!addressField) return "";

  // Handle different mailparser address formats
  if (typeof addressField === "string") {
    // Extract email from "Name <email@domain.com>" format
    const match = addressField.match(/<([^>]+)>/);
    return match ? match[1] : addressField;
  }

  if (addressField.value && addressField.value[0]?.address) {
    return addressField.value[0].address;
  }

  if (addressField.text) {
    const match = addressField.text.match(/<([^>]+)>/);
    return match ? match[1] : addressField.text;
  }

  return String(addressField);
}

function extractEmailAddresses(addressField: any): string[] {
  if (!addressField) return [];

  // Handle array of addresses
  if (addressField.value && Array.isArray(addressField.value)) {
    return addressField.value
      .map((addr: any) => addr.address || "")
      .filter(Boolean);
  }

  // Handle single address
  const single = extractEmailAddress(addressField);
  return single ? [single] : [];
}

async function _initializeLastUid(app: any, block: any): Promise<number> {
  let client;
  try {
    client = await connectToImap(app.config);

    // Get mailbox lock and check current state
    const lock = await client.getMailboxLock(block.config.folder);
    try {
      const totalMessages = client.mailbox ? client.mailbox.exists : 0;

      let highestUid = 0;
      if (totalMessages > 0) {
        // Get the highest UID efficiently by fetching the last message
        const lastMessage = await client.fetchOne(totalMessages, { uid: true });
        highestUid = lastMessage ? lastMessage.uid : 0;
      }

      await kv.block.set({ key: LAST_UID_KEY, value: highestUid });
      return highestUid;
    } finally {
      lock.release();
    }
  } finally {
    if (client) {
      await client.logout();
    }
  }
}

export const folderSubscription: AppBlock = {
  name: "Folder Subscription",
  description: "Subscribe to an IMAP folder and receive events for new emails",
  category: "Email",
  entrypoint: true,

  async onSync({ app, block }) {
    const { value: lastUid } = await kv.block.get(LAST_UID_KEY);

    if (lastUid === undefined) {
      try {
        await _initializeLastUid(app, block);
        return { newStatus: "ready" };
      } catch (error) {
        console.error("Failed to initialize folder subscription:", error);
        return {
          newStatus: "failed",
          customStatusDescription: "See logs for details",
        };
      }
    }

    return { newStatus: "ready" };
  },

  schedules: {
    checkEmails: {
      description: "Check for new emails",
      customizable: true,
      definition: {
        type: "frequency",
        frequency: {
          interval: 1,
          unit: "minutes",
        },
      },
      onTrigger: async ({ app, block }) => {
        let { value: lastUid } = await kv.block.get(LAST_UID_KEY);

        if (!lastUid) {
          console.warn("Last UID not found, please confirm the block...");
          return;
        }

        let client;
        try {
          client = await connectToImap(app.config as ImapAppConfig);
          const lock = await client.getMailboxLock(block.config.folder);

          try {
            // Check if there are actually any new messages
            const currentTotalMessages = client.mailbox
              ? client.mailbox.exists
              : 0;
            let currentHighestUid = 0;
            if (currentTotalMessages > 0) {
              const lastMessage = await client.fetchOne(currentTotalMessages, {
                uid: true,
              });
              currentHighestUid = lastMessage ? lastMessage.uid : 0;
            }

            // Only search if there are actually new messages
            if (currentHighestUid <= lastUid) {
              return; // No new messages to process
            }

            // Fetch the specific range of new messages
            const uidRange = `${lastUid + 1}:${currentHighestUid}`;
            const fetchOptions = {
              uid: true,
              envelope: true,
              source: block.config.includeBody,
            };

            let newLastUid = lastUid;

            for await (const message of client.fetch(uidRange, fetchOptions, {
              uid: true,
            })) {
              if (message.uid > newLastUid) {
                newLastUid = message.uid;
              }

              let email: EmailEvent;

              if (block.config.includeBody && message.source) {
                try {
                  const parsed = await simpleParser(message.source);
                  email = {
                    uid: message.uid,
                    from: extractEmailAddress(parsed.from),
                    to: extractEmailAddresses(parsed.to),
                    cc: extractEmailAddresses(parsed.cc),
                    bcc: extractEmailAddresses(parsed.bcc),
                    subject: parsed.subject || "",
                    date: parsed.date?.toISOString() || "",
                    text: parsed.text || "",
                    html: parsed.html || "",
                  };
                } catch (parseError) {
                  console.warn("Failed to parse email body:", parseError);
                  email = {
                    uid: message.uid,
                    from: message.envelope?.from?.[0]?.address || "",
                    to:
                      message.envelope?.to
                        ?.map((addr) => addr.address || "")
                        .filter(Boolean) || [],
                    cc:
                      message.envelope?.cc
                        ?.map((addr) => addr.address || "")
                        .filter(Boolean) || [],
                    bcc:
                      message.envelope?.bcc
                        ?.map((addr) => addr.address || "")
                        .filter(Boolean) || [],
                    subject: message.envelope?.subject || "",
                    date: message.envelope?.date?.toISOString() || "",
                  };
                }
              } else {
                email = {
                  uid: message.uid,
                  from: message.envelope?.from?.[0]?.address || "",
                  to:
                    message.envelope?.to
                      ?.map((addr) => addr.address || "")
                      .filter(Boolean) || [],
                  cc:
                    message.envelope?.cc
                      ?.map((addr) => addr.address || "")
                      .filter(Boolean) || [],
                  bcc:
                    message.envelope?.bcc
                      ?.map((addr) => addr.address || "")
                      .filter(Boolean) || [],
                  subject: message.envelope?.subject || "",
                  date: message.envelope?.date?.toISOString() || "",
                };
              }

              await events.emit(email);
            }

            if (newLastUid > lastUid) {
              await kv.block.set({ key: LAST_UID_KEY, value: newLastUid });
            }
          } finally {
            lock.release();
          }
        } catch (error) {
          console.error(
            `Error during email check for folder "${block.config.folder}":`,
            error,
          );
        } finally {
          if (client) {
            await client.logout();
          }
        }
      },
    },
  },

  config: {
    folder: {
      name: "Folder Name",
      description: "IMAP folder name to monitor (e.g., INBOX, Sent, Drafts)",
      type: "string",
      required: true,
      fixed: true,
      default: "INBOX",
    },
    markAsRead: {
      name: "Mark as Read",
      description: "Mark new emails as read when processing",
      type: "boolean",
      required: false,
      default: false,
    },
    includeBody: {
      name: "Include Email Body",
      description: "Include the email body content in the event",
      type: "boolean",
      required: false,
      default: true,
    },
  },

  outputs: {
    default: {
      description: "Events emitted when new emails arrive or errors occur",
      default: true,
      type: {
        type: "object",
        properties: {
          uid: { type: "number" },
          from: { type: "string" },
          to: { type: "string" },
          subject: { type: "string" },
          date: { type: "string" },
          text: { type: "string" },
          html: { type: "string" },
        },
        required: ["uid", "from", "to", "subject", "date"],
      },
    },
  },
};
