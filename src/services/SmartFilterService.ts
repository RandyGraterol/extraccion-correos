import { EmailAttributes } from '../models';

/**
 * Tipos de filtro inteligente
 */
export type FilterType = 'numbers' | 'text' | 'both' | 'all';

/**
 * Opciones para filtros inteligentes
 */
export interface SmartFilterOptions {
  type: FilterType;
  pattern?: string;
  accountIds?: number[];
  dateRange?: { start: Date; end: Date };
  searchQuery?: string;
}

/**
 * Interfaz para el servicio de filtros inteligentes
 */
export interface ISmartFilterService {
  filterEmails(emails: EmailAttributes[], options: SmartFilterOptions): EmailAttributes[];
  containsNumbers(text: string): boolean;
  containsOnlyText(text: string): boolean;
  containsNumbersAndText(text: string): boolean;
  matchesPattern(text: string, pattern: string): boolean;
}

/**
 * Servicio para aplicar filtros inteligentes a correos
 */
export class SmartFilterService implements ISmartFilterService {
  /**
   * Filtra correos según las opciones especificadas
   */
  filterEmails(emails: EmailAttributes[], options: SmartFilterOptions): EmailAttributes[] {
    let filtered = [...emails];

    // Filtrar por tipo de contenido
    if (options.type && options.type !== 'all') {
      filtered = filtered.filter((email) => {
        const text = `${email.subject || ''} ${email.body || ''}`;
        
        switch (options.type) {
          case 'numbers':
            return this.containsNumbers(text);
          case 'text':
            return this.containsOnlyText(text);
          case 'both':
            return this.containsNumbersAndText(text);
          default:
            return true;
        }
      });
    }

    // Filtrar por patrón específico
    if (options.pattern) {
      filtered = filtered.filter((email) => {
        const text = `${email.subject || ''} ${email.body || ''}`;
        return this.matchesPattern(text, options.pattern!);
      });
    }

    // Filtrar por cuentas
    if (options.accountIds && options.accountIds.length > 0) {
      filtered = filtered.filter((email) => 
        options.accountIds!.includes(email.accountId)
      );
    }

    // Filtrar por rango de fechas
    if (options.dateRange) {
      const { start, end } = options.dateRange;
      filtered = filtered.filter((email) => {
        const emailDate = new Date(email.date);
        return emailDate >= start && emailDate <= end;
      });
    }

    // Filtrar por búsqueda de texto
    if (options.searchQuery) {
      const query = options.searchQuery.toLowerCase();
      filtered = filtered.filter((email) => {
        const subject = (email.subject || '').toLowerCase();
        const body = (email.body || '').toLowerCase();
        return subject.includes(query) || body.includes(query);
      });
    }

    return filtered;
  }

  /**
   * Verifica si el texto contiene secuencias numéricas
   */
  containsNumbers(text: string): boolean {
    if (!text) return false;
    const numberRegex = /\d+/;
    return numberRegex.test(text);
  }

  /**
   * Verifica si el texto contiene solo palabras alfabéticas (sin números)
   */
  containsOnlyText(text: string): boolean {
    if (!text) return false;
    // Verificar que tenga letras y NO tenga números
    const hasLetters = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/.test(text);
    const hasNumbers = /\d/.test(text);
    return hasLetters && !hasNumbers;
  }

  /**
   * Verifica si el texto contiene tanto números como texto alfabético
   */
  containsNumbersAndText(text: string): boolean {
    if (!text) return false;
    const hasLetters = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/.test(text);
    const hasNumbers = /\d/.test(text);
    return hasLetters && hasNumbers;
  }

  /**
   * Verifica si el texto coincide con un patrón específico
   */
  matchesPattern(text: string, pattern: string): boolean {
    if (!text || !pattern) return false;
    
    try {
      const regex = new RegExp(pattern, 'i');
      return regex.test(text);
    } catch {
      // Si el patrón no es un regex válido, buscar como texto literal
      return text.toLowerCase().includes(pattern.toLowerCase());
    }
  }

  /**
   * Extrae todos los números de un texto
   */
  extractNumbers(text: string): string[] {
    if (!text) return [];
    const matches = text.match(/\b\d+(?:\.\d+)?\b/g);
    return matches ? [...new Set(matches)] : [];
  }

  /**
   * Valida si un patrón de regex es válido
   */
  isValidPattern(pattern: string): boolean {
    try {
      new RegExp(pattern);
      return true;
    } catch {
      return false;
    }
  }
}

export default new SmartFilterService();
