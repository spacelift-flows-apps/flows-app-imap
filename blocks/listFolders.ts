import { AppBlock, events } from "@slflows/sdk/v1";
import { connectToImap } from "../imapConfig";
import { ImapAppConfig } from "../types";

export const listFolders: AppBlock = {
  name: "List Folders",
  description: "List all available IMAP folders/mailboxes",
  category: "Email",

  inputs: {
    default: {
      config: {},
      onEvent: async ({ app }) => {
        let client;
        try {
          client = await connectToImap(app.config as ImapAppConfig);

          // ImapFlow uses list() method to get mailboxes
          const mailboxes = await client.list();

          const folders = mailboxes
            .filter((mailbox) => !mailbox.flags.has("\\Noselect")) // Only selectable folders
            .map((mailbox) => mailbox.path);

          await events.emit({ folders });
        } finally {
          if (client) {
            await client.logout();
          }
        }
      },
    },
  },

  outputs: {
    default: {
      name: "Folder List",
      description: "List of available IMAP folders",
      default: true,
      type: {
        type: "object",
        properties: {
          folders: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: ["folders"],
      },
    },
  },
};
