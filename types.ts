export interface EmailEvent {
  uid: number;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  date: string;
  text?: string;
  html?: string;
}

export interface ImapMessagePart {
  which: string;
  body: any;
}

export interface ImapAppConfig {
  host: string;
  port?: number;
  secure?: boolean;
  user: string;
  password: string;
  authTimeout?: number;
  allowUnauthorizedTls?: boolean;
}
