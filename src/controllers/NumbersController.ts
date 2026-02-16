import { Request, Response } from 'express';
import { emailRepository } from '../repositories';
import { EmailAttributes } from '../models';

/**
 * Resultado de extracción de números
 */
interface NumberResult {
  number: string;
  count: number;
  emailIds: number[];
}

/**
 * Controlador para análisis de números en correos
 */
export class NumbersController {
  /**
   * GET /api/numbers/extract - Extraer números únicos de correos filtrados
   */
  async extractNumbers(req: Request, res: Response): Promise<void> {
    try {
      const accountId = req.query.accountId ? parseInt(req.query.accountId as string, 10) : undefined;
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;
      const searchQuery = req.query.q as string;

      // Obtener correos según filtros
      let emails: EmailAttributes[];

      if (startDate && endDate) {
        emails = await emailRepository.findByDateRange(startDate, endDate, accountId);
      } else {
        const result = await emailRepository.findAll({
          limit: 10000, // Límite alto para obtener todos
          offset: 0,
          accountId,
        });
        emails = result.rows;
      }

      // Filtrar por búsqueda si se proporciona
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        emails = emails.filter(
          (email) =>
            email.subject?.toLowerCase().includes(query) ||
            email.body?.toLowerCase().includes(query)
        );
      }

      // Extraer números de todos los correos
      const numbersMap = new Map<string, NumberResult>();

      for (const email of emails) {
        const numbersInEmail = this.extractNumbersFromText(
          `${email.subject || ''} ${email.body || ''}`
        );

        for (const num of numbersInEmail) {
          if (numbersMap.has(num)) {
            const existing = numbersMap.get(num)!;
            existing.count++;
            if (!existing.emailIds.includes(email.id)) {
              existing.emailIds.push(email.id);
            }
          } else {
            numbersMap.set(num, {
              number: num,
              count: 1,
              emailIds: [email.id],
            });
          }
        }
      }

      // Convertir a array y ordenar ascendentemente
      const numbers = Array.from(numbersMap.values()).sort((a, b) => {
        const numA = parseFloat(a.number);
        const numB = parseFloat(b.number);
        return numA - numB;
      });

      if (numbers.length === 0) {
        res.status(200).json({
          success: true,
          data: [],
          message: 'No se encontraron números en los correos filtrados',
          totalEmails: emails.length,
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: numbers,
        totalNumbers: numbers.length,
        totalEmails: emails.length,
      });
    } catch (error) {
      console.error('Error al extraer números:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al extraer números de los correos',
        },
      });
    }
  }

  /**
   * GET /api/numbers/:number - Obtener correos que contienen un número específico
   */
  async getEmailsByNumber(req: Request, res: Response): Promise<void> {
    try {
      const number = req.params.number;
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 10;
      const accountId = req.query.accountId ? parseInt(req.query.accountId as string, 10) : undefined;

      if (!number) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Debe proporcionar un número para buscar',
          },
        });
        return;
      }

      const offset = (page - 1) * limit;

      // Buscar correos que contengan el número
      const result = await emailRepository.search(number, {
        limit,
        offset,
        accountId,
      });

      // Filtrar solo los que realmente contienen el número como número (no como parte de texto)
      const filteredEmails = result.rows.filter((email) => {
        const text = `${email.subject || ''} ${email.body || ''}`;
        const numbers = this.extractNumbersFromText(text);
        return numbers.includes(number);
      });

      // Formatear respuesta
      const formattedEmails = filteredEmails.map((email) => ({
        id: email.id,
        subject: email.subject,
        from: email.from,
        to: this.parseToAddresses(email.to),
        date: email.date,
        excerpt: this.getExcerpt(email.body, 150),
        accountId: email.accountId,
      }));

      res.status(200).json({
        success: true,
        data: formattedEmails,
        number,
        totalCount: filteredEmails.length,
      });
    } catch (error) {
      console.error('Error al buscar correos por número:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al buscar correos por número',
        },
      });
    }
  }


  /**
   * Extrae números de un texto
   * Detecta números enteros y decimales
   */
  private extractNumbersFromText(text: string): string[] {
    if (!text) return [];

    // Regex para encontrar números (enteros y decimales)
    const regex = /\b\d+(?:\.\d+)?\b/g;
    const matches = text.match(regex);

    if (!matches) return [];

    // Eliminar duplicados y retornar
    return [...new Set(matches)];
  }

  /**
   * Parsea el campo 'to' de JSON string a array
   */
  private parseToAddresses(to: string): string[] {
    try {
      return JSON.parse(to);
    } catch {
      return [];
    }
  }

  /**
   * Obtiene un extracto del texto
   */
  private getExcerpt(text: string, maxLength: number): string {
    if (!text) return '';
    const cleanText = text.replace(/\s+/g, ' ').trim();
    return cleanText.length > maxLength
      ? cleanText.substring(0, maxLength) + '...'
      : cleanText;
  }
}

export default new NumbersController();
