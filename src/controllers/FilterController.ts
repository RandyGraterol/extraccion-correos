import { Request, Response } from 'express';
import { emailRepository } from '../repositories';
import smartFilterService, { FilterType, SmartFilterOptions } from '../services/SmartFilterService';

/**
 * Controlador para filtros inteligentes de correos
 */
export class FilterController {
  /**
   * GET /api/emails/filter - Filtrar correos con filtros inteligentes
   */
  async filterEmails(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = this.validateLimit(parseInt(req.query.limit as string, 10));
      const offset = (page - 1) * limit;

      // Obtener parámetros de filtro
      const filterType = this.validateFilterType(req.query.type as string);
      const pattern = req.query.pattern as string;
      const accountIds = this.parseAccountIds(req.query.accountIds as string);
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;
      const searchQuery = req.query.q as string;

      // Validar patrón si se proporciona
      if (pattern && !smartFilterService.isValidPattern(pattern)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_PATTERN',
            message: 'El patrón de búsqueda no es válido',
          },
        });
        return;
      }

      // Obtener todos los correos (sin paginación inicial para filtrar)
      const allEmails = await emailRepository.findAll({
        limit: 10000,
        offset: 0,
        accountId: accountIds.length === 1 ? accountIds[0] : undefined,
      });

      // Construir opciones de filtro
      const filterOptions: SmartFilterOptions = {
        type: filterType,
        pattern,
        accountIds: accountIds.length > 0 ? accountIds : undefined,
        dateRange: startDate && endDate ? { start: startDate, end: endDate } : undefined,
        searchQuery,
      };

      // Aplicar filtros inteligentes
      const filteredEmails = smartFilterService.filterEmails(allEmails.rows, filterOptions);

      // Aplicar paginación manual
      const totalCount = filteredEmails.length;
      const totalPages = Math.ceil(totalCount / limit);
      const paginatedEmails = filteredEmails.slice(offset, offset + limit);

      // Formatear respuesta
      const formattedEmails = paginatedEmails.map((email) => ({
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
        pagination: {
          currentPage: page,
          totalPages,
          totalCount,
          limit,
        },
        filters: {
          type: filterType,
          pattern: pattern || null,
          accountIds: accountIds.length > 0 ? accountIds : null,
          dateRange: startDate && endDate ? { start: startDate, end: endDate } : null,
          searchQuery: searchQuery || null,
        },
      });
    } catch (error) {
      console.error('Error al filtrar correos:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al filtrar los correos',
        },
      });
    }
  }

  /**
   * Valida y retorna un tipo de filtro válido
   */
  private validateFilterType(type: string): FilterType {
    const validTypes: FilterType[] = ['numbers', 'text', 'both', 'all'];
    if (validTypes.includes(type as FilterType)) {
      return type as FilterType;
    }
    return 'all';
  }

  /**
   * Valida y retorna un límite de paginación válido
   */
  private validateLimit(limit: number): number {
    const validLimits = [10, 25, 50, 100];
    if (validLimits.includes(limit)) {
      return limit;
    }
    return 10;
  }

  /**
   * Parsea los IDs de cuentas desde string
   */
  private parseAccountIds(accountIds: string): number[] {
    if (!accountIds) return [];
    
    try {
      // Puede venir como "1,2,3" o como JSON array "[1,2,3]"
      if (accountIds.startsWith('[')) {
        return JSON.parse(accountIds);
      }
      return accountIds.split(',').map((id) => parseInt(id.trim(), 10)).filter((id) => !isNaN(id));
    } catch {
      return [];
    }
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

export default new FilterController();
