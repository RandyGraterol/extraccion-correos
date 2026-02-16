import accountRepository, { AccountRepository, IAccountRepository } from './AccountRepository';
import emailRepository, {
  EmailRepository,
  IEmailRepository,
  PaginationOptions,
  PaginatedResult,
} from './EmailRepository';
import extractionRepository, { IExtractionRepository } from './ExtractionRepository';

// Exportar instancias singleton
export { accountRepository, emailRepository, extractionRepository };

// Exportar clases
export { AccountRepository, EmailRepository };

// Exportar interfaces
export type { IAccountRepository, IEmailRepository, IExtractionRepository, PaginationOptions, PaginatedResult };
