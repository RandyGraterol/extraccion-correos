import { Request, Response } from 'express';
import { emailRepository } from '../repositories';
import exportService, { AppliedFilters } from '../services/ExportService';
import smartFilterService, { FilterType, SmartFilterOptions } from '../services/SmartFilterService';

/**
 * Controlador para exportación de correos
 */
export class ExportController {
  /**
   * POST /api/export/pdf - Exportar correos filtrados a PDF
   */
  async exportToPDF(req: Request, res: Response): Promise<void> {
    try {
      const { emails, filters } = await this.getFilteredEmails(req);

      const pdfBuffer = await exportService.exportToPDF({ emails, filters });

      // Configurar headers para descarga
      const filename = `correos_${new Date().toISOString().split('T')[0]}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', pdfBuffer.length);

      res.send(pdfBuffer);
    } catch (error) {
      console.error('Error al exportar a PDF:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'EXPORT_ERROR',
          message: 'Error al generar el archivo PDF',
        },
      });
    }
  }

  /**
   * POST /api/export/word - Exportar correos filtrados a Word
   */
  async exportToWord(req: Request, res: Response): Promise<void> {
    try {
      const { emails, filters } = await this.getFilteredEmails(req);

      const docxBuffer = await exportService.exportToWord({ emails, filters });

      // Configurar headers para descarga
      const filename = `correos_${new Date().toISOString().split('T')[0]}.docx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', docxBuffer.length);

      res.send(docxBuffer);
    } catch (error) {
      console.error('Error al exportar a Word:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'EXPORT_ERROR',
          message: 'Error al generar el archivo Word',
        },
      });
    }
  }

  /**
   * Obtiene los correos filtrados según los parámetros de la petición
   */
  private async getFilteredEmails(req: Request): Promise<{ emails: any[]; filters: AppliedFilters }> {
    // Obtener parámetros de filtro del body o query
    const params = { ...req.query, ...req.body };

    const filterType = this.validateFilterType(params.type as string);
    const pattern = params.pattern as string;
    const accountIds = this.parseAccountIds(params.accountIds);
    const startDate = params.startDate ? new Date(params.startDate as string) : undefined;
    const endDate = params.endDate ? new Date(params.endDate as string) : undefined;
    const searchQuery = params.q as string || params.searchQuery as string;

    // Obtener todos los correos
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

    // Construir objeto de filtros aplicados
    const filters: AppliedFilters = {
      filterType: filterType !== 'all' ? filterType : undefined,
      searchQuery,
      accountIds: accountIds.length > 0 ? accountIds : undefined,
      dateRange: startDate && endDate ? { start: startDate, end: endDate } : undefined,
    };

    return { emails: filteredEmails, filters };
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
   * Parsea los IDs de cuentas
   */
  private parseAccountIds(accountIds: any): number[] {
    if (!accountIds) return [];

    if (Array.isArray(accountIds)) {
      return accountIds.map((id) => parseInt(id, 10)).filter((id) => !isNaN(id));
    }

    if (typeof accountIds === 'string') {
      try {
        if (accountIds.startsWith('[')) {
          return JSON.parse(accountIds);
        }
        return accountIds.split(',').map((id) => parseInt(id.trim(), 10)).filter((id) => !isNaN(id));
      } catch {
        return [];
      }
    }

    return [];
  }
}

export default new ExportController();
