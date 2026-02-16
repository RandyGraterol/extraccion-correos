declare module 'imap-simple' {
  export interface ImapSimpleOptions {
    imap: {
      user: string;
      password: string;
      host: string;
      port: number;
      tls: boolean;
      tlsOptions?: any;
      authTimeout?: number;
    };
  }

  export interface Connection {
    openBox(boxName: string): Promise<any>;
    search(criteria: any[], fetchOptions: any): Promise<any[]>;
    getBoxes(): Promise<any>;
    end(): Promise<void>;
  }

  export function connect(options: ImapSimpleOptions): Promise<Connection>;
}
