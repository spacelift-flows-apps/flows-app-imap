# IMAP Email

## Description

Connect to IMAP servers to monitor email folders and receive notifications for new emails. Supports Gmail, Outlook, and other IMAP-compatible email providers.

## Config

The app requires IMAP server credentials:

- **Host**: IMAP server hostname (e.g., imap.gmail.com)
- **Port**: Server port (default: 993 for TLS)
- **User/Password**: Email credentials or app-specific passwords
- **TLS Security**: Configurable certificate validation (secure by default)

**For Gmail users**: Enable 2-factor authentication and generate an App Password instead of using your regular password.

## Blocks

### `folderSubscription`

- **Description**: Subscribe to an IMAP folder and receive events for new emails with configurable polling intervals
- **Implementation**: Uses scheduled polling with UID tracking to detect new messages efficiently. Maintains per-block state to avoid processing duplicate emails.

### `listFolders`

- **Description**: List all available IMAP folders/mailboxes from the server
- **Implementation**: Connects to IMAP server and retrieves folder hierarchy, filtering out non-selectable folders.

## Security

- TLS certificate validation enabled by default
- Sensitive credentials marked as sensitive in configuration
- Optional `allowUnauthorizedTls` setting for development environments

## Testing

Configure with your IMAP credentials, create a folder subscription block for "INBOX", and send yourself a test email to verify events are emitted correctly.
