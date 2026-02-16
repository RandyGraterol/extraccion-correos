declare module 'mailparser' {
  export interface ParsedMail {
    messageId?: string;
    subject?: string;
    from?: {
      text: string;
      value: Array<{ address: string; name: string }>;
    };
    to?: any;
    cc?: any;
    bcc?: any;
    date?: Date;
    text?: string;
    html?: string;
    attachments?: any[];
  }

  export function simpleParser(source: any, options?: any): Promise<ParsedMail>;
}
