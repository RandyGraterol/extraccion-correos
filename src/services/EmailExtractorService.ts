import imaps from 'imap-simple';
import { simpleParser, ParsedMail } from 'mailparser';

/**
 * Configuración para conexión IMAP
 */
export interface IMAPConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

/**
 * Mensaje de email extraído
 */
export interface EmailMessage {
  messageId: string;
  subject: string;
  from: string;
  to: string[];
  date: Date;
  body: string;
  accountId: number;
}

/**
 * Tipo de carpeta de correos
 */
export type FolderType = 'sent' | 'inbox';

/**
 * Interfaz para el extractor de emails
 */
export interface IEmailExtractor {
  connect(config: IMAPConfig): Promise<void>;
  disconnect(): Promise<void>;
  fetchEmails(startDate: Date, endDate: Date, folderType: FolderType): Promise<EmailMessage[]>;
  getFolderName(folderType: FolderType): Promise<string>;
}

/**
 * Servicio para extraer emails mediante IMAP
 */
export class EmailExtractorService implements IEmailExtractor {
  private connection: any = null;
  private accountId: number = 0;

  /**
   * Conecta al servidor IMAP
   */
  async connect(config: IMAPConfig): Promise<void> {
    try {
      // Validar que use SSL/TLS cuando el puerto es 993
      if (config.port === 993 && !config.secure) {
        throw new Error('El puerto 993 requiere conexión segura (secure: true)');
      }

      // DEBUG: Mostrar configuración (ocultar parte de la contraseña)
      const passPreview = config.auth.pass ? 
        `${config.auth.pass.substring(0, 4)}...${config.auth.pass.substring(config.auth.pass.length - 4)} (${config.auth.pass.length} chars)` : 
        'NO PASSWORD';
      console.log('========== DEBUG IMAP CONFIG ==========');
      console.log(`Host: ${config.host}`);
      console.log(`Port: ${config.port}`);
      console.log(`Secure/TLS: ${config.secure}`);
      console.log(`User: ${config.auth.user}`);
      console.log(`Password: ${passPreview}`);
      console.log(`Password tiene espacios: ${config.auth.pass?.includes(' ')}`);
      console.log(`Password length: ${config.auth.pass?.length}`);
      console.log('=======================================');

      // Configuración de imap-simple
      const imapConfig = {
        imap: {
          user: config.auth.user,
          password: config.auth.pass,
          host: config.host,
          port: config.port,
          tls: config.secure,
          tlsOptions: {
            rejectUnauthorized: false, // Para certificados autofirmados
          },
          authTimeout: 30000, // Aumentado a 30 segundos
        },
      };

      console.log('Intentando conectar al servidor IMAP...');
      this.connection = await imaps.connect(imapConfig);
      console.log(`✓ Conectado exitosamente a ${config.host}:${config.port}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Error desconocido al conectar';
      console.error(`✗ Error al conectar con IMAP: ${errorMessage}`);
      console.error('Error completo:', error);
      throw new Error(`No se pudo conectar al servidor IMAP: ${errorMessage}`);
    }
  }

  /**
   * Desconecta del servidor IMAP
   */
  async disconnect(): Promise<void> {
    try {
      if (this.connection) {
        await this.connection.end();
        this.connection = null;
        console.log('✓ Desconectado del servidor IMAP');
      }
    } catch (error) {
      console.error('✗ Error al desconectar:', error);
      throw new Error('Error al cerrar la conexión IMAP');
    }
  }

  /**
   * Obtiene el nombre de la carpeta según el tipo
   */
  async getFolderName(folderType: FolderType): Promise<string> {
    if (!this.connection) {
      throw new Error('No hay conexión IMAP activa');
    }

    try {
      const boxes = await this.connection.getBoxes();

      // Nombres de carpetas según tipo
      const folderNames = folderType === 'sent' 
        ? ['Sent', 'Sent Items', 'Sent Mail', 'Enviados', '[Gmail]/Sent Mail', '[Gmail]/Enviados', 'INBOX.Sent']
        : ['INBOX', 'Inbox', 'Bandeja de entrada', '[Gmail]/All Mail'];

      const findFolder = (boxList: any, names: string[]): string | null => {
        for (const name of names) {
          if (boxList[name]) {
            return name;
          }
        }
        for (const key in boxList) {
          if (boxList[key].children) {
            const found = findFolder(boxList[key].children, names);
            if (found) {
              return `${key}/${found}`;
            }
          }
        }
        return null;
      };

      const folder = findFolder(boxes, folderNames);

      if (!folder) {
        const defaultFolder = folderType === 'sent' ? 'Sent' : 'INBOX';
        console.warn(`⚠ No se encontró carpeta de ${folderType}, usando "${defaultFolder}" por defecto`);
        return defaultFolder;
      }

      console.log(`✓ Carpeta encontrada: ${folder}`);
      return folder;
    } catch (error) {
      console.error('✗ Error al obtener carpeta:', error);
      throw new Error('Error al identificar la carpeta');
    }
  }

  /**
   * Extrae emails en un rango de fechas de la carpeta especificada
   */
  async fetchEmails(startDate: Date, endDate: Date, folderType: FolderType = 'sent'): Promise<EmailMessage[]> {
    if (!this.connection) {
      throw new Error('No hay conexión IMAP activa');
    }

    try {
      const folder = await this.getFolderName(folderType);
      await this.connection.openBox(folder);

      const searchCriteria = [
        ['SINCE', this.formatDate(startDate)],
        ['BEFORE', this.formatDate(new Date(endDate.getTime() + 86400000))],
      ];

      const fetchOptions = {
        bodies: ['HEADER', 'TEXT', ''],
        markSeen: false,
      };

      const messages = await this.connection.search(searchCriteria, fetchOptions);
      console.log(`✓ Encontrados ${messages.length} mensajes en ${folder}`);

      const emails: EmailMessage[] = [];
      for (const message of messages) {
        try {
          const email = await this.parseMessage(message);
          if (email) {
            emails.push(email);
          }
        } catch (error) {
          console.warn('⚠ Error al parsear mensaje, continuando...', error);
        }
      }

      return emails;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      console.error(`✗ Error al extraer emails: ${errorMessage}`);
      throw new Error(`Error al extraer correos: ${errorMessage}`);
    }
  }

  // Mantener compatibilidad con método anterior
  async fetchSentEmails(startDate: Date, endDate: Date): Promise<EmailMessage[]> {
    return this.fetchEmails(startDate, endDate, 'sent');
  }

  async getSentFolderName(): Promise<string> {
    return this.getFolderName('sent');
  }

  /**
   * Parsea un mensaje IMAP a EmailMessage
   */
  private async parseMessage(message: any): Promise<EmailMessage | null> {
    try {
      // Obtener el cuerpo completo del mensaje
      const all = message.parts.find((part: any) => part.which === '');
      if (!all) {
        return null;
      }

      // Parsear con mailparser
      const parsed: ParsedMail = await simpleParser(all.body);

      // Extraer información
      const messageId = parsed.messageId || `${Date.now()}@extracted`;
      const subject = parsed.subject || '(Sin asunto)';
      const from = parsed.from?.text || '';
      const to = parsed.to ? this.extractAddresses(parsed.to) : [];
      const date = parsed.date || new Date();
      const body = parsed.text || parsed.html || '';

      return {
        messageId,
        subject,
        from,
        to,
        date,
        body,
        accountId: this.accountId,
      };
    } catch (error) {
      console.error('Error al parsear mensaje:', error);
      return null;
    }
  }

  /**
   * Extrae direcciones de email de un objeto de dirección
   */
  private extractAddresses(addressObj: any): string[] {
    if (!addressObj) return [];

    if (Array.isArray(addressObj)) {
      return addressObj.map((addr) => addr.address || addr.text || '').filter(Boolean);
    }

    if (typeof addressObj === 'object' && addressObj.text) {
      return [addressObj.text];
    }

    return [];
  }

  /**
   * Formatea una fecha para búsqueda IMAP (formato: DD-MMM-YYYY)
   */
  private formatDate(date: Date): string {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];

    const day = date.getDate();
    const month = months[date.getMonth()];
    const year = date.getFullYear();

    return `${day}-${month}-${year}`;
  }

  /**
   * Establece el ID de la cuenta para asociar los emails extraídos
   */
  setAccountId(accountId: number): void {
    this.accountId = accountId;
  }
}

export default EmailExtractorService;
