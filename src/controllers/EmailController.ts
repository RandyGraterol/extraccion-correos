import { Request, Response } from 'express';
import { emailRepository } from '../repositories';
import { Email } from '../models';
import { Op } from 'sequelize';

export class EmailController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = this.validateLimit(parseInt(req.query.limit as string, 10));
      const accountId = req.query.accountId ? parseInt(req.query.accountId as string, 10) : undefined;
      const extractionId = req.query.extractionId ? parseInt(req.query.extractionId as string, 10) : undefined;
      const folder = req.query.folder as string;
      const q = req.query.q as string;

      const offset = (page - 1) * limit;

      // Construir where clause
      const where: any = {};
      if (accountId) where.accountId = accountId;
      if (extractionId) where.extractionId = extractionId;
      if (folder) where.folder = folder;
      if (q) {
        where[Op.or] = [
          { subject: { [Op.like]: `%${q}%` } },
          { body: { [Op.like]: `%${q}%` } },
        ];
      }

      let rows: Email[] = [];
      let count = 0;

      try {
        const result = await Email.findAndCountAll({
          where,
          limit,
          offset,
          order: [['date', 'DESC']],
        });
        rows = result.rows;
        count = result.count;
      } catch (dbError) {
        // Si hay error de base de datos, devolver lista vacía
        console.error('Error de base de datos:', dbError);
        res.status(200).json({
          success: true,
          data: [],
          pagination: { currentPage: 1, totalPages: 0, totalCount: 0, limit },
        });
        return;
      }

      const totalPages = Math.ceil(count / limit);

      const formattedEmails = rows.map((email) => ({
        id: email.id,
        subject: email.subject,
        from: email.from,
        to: this.parseToAddresses(email.to),
        date: email.date,
        body: email.body,
        folder: email.folder || 'sent',
        excerpt: this.getExcerpt(email.body, 150),
        accountId: email.accountId,
        extractionId: email.extractionId || null,
      }));

      res.status(200).json({
        success: true,
        data: formattedEmails,
        pagination: {
          currentPage: page,
          totalPages,
          totalCount: count,
          limit,
        },
      });
    } catch (error) {
      console.error('Error en getAll:', error);
      res.status(200).json({
        success: true,
        data: [],
        pagination: { currentPage: 1, totalPages: 0, totalCount: 0, limit: 10 },
      });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        res.status(400).json({ success: false, error: { message: 'ID inválido' } });
        return;
      }

      const email = await emailRepository.findById(id);
      if (!email) {
        res.status(404).json({ success: false, error: { message: 'No encontrado' } });
        return;
      }

      res.status(200).json({
        success: true,
        data: { ...email, to: this.parseToAddresses(email.to) },
      });
    } catch (error) {
      console.error('Error:', error);
      res.status(500).json({ success: false, error: { message: 'Error' } });
    }
  }

  async search(req: Request, res: Response): Promise<void> {
    try {
      const query = req.query.q as string;
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = this.validateLimit(parseInt(req.query.limit as string, 10));
      const offset = (page - 1) * limit;

      if (!query?.trim()) {
        res.status(400).json({ success: false, error: { message: 'Proporcione término de búsqueda' } });
        return;
      }

      const result = await emailRepository.search(query.trim(), { limit, offset });

      res.status(200).json({
        success: true,
        data: result.rows.map((email) => ({
          id: email.id,
          subject: email.subject,
          from: email.from,
          to: this.parseToAddresses(email.to),
          date: email.date,
          folder: email.folder,
          excerpt: this.getExcerpt(email.body, 150),
        })),
        pagination: {
          currentPage: result.currentPage,
          totalPages: result.totalPages,
          totalCount: result.count,
          limit,
        },
      });
    } catch (error) {
      console.error('Error:', error);
      res.status(500).json({ success: false, error: { message: 'Error al buscar' } });
    }
  }

  private validateLimit(limit: number): number {
    return [10, 25, 50, 100, 10000].includes(limit) ? limit : 10;
  }

  private getExcerpt(text: string, maxLength: number): string {
    if (!text) return '';
    const clean = text.replace(/\s+/g, ' ').trim();
    return clean.length > maxLength ? clean.substring(0, maxLength) + '...' : clean;
  }

  private parseToAddresses(to: string): string[] {
    try { return JSON.parse(to); } catch { return []; }
  }
}

export default new EmailController();
