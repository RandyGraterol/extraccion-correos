import { Request, Response } from 'express';
import { Extraction, Email } from '../models';

export class ExtractionsController {
  async getAll(_req: Request, res: Response): Promise<void> {
    try {
      let extractions: Extraction[] = [];
      
      try {
        extractions = await Extraction.findAll({
          order: [['createdAt', 'DESC']],
        });
      } catch (dbError) {
        console.error('Error de base de datos en extractions:', dbError);
        // Devolver lista vacía si hay error de DB
      }

      res.status(200).json({
        success: true,
        data: extractions,
      });
    } catch (error) {
      console.error('Error al obtener extracciones:', error);
      res.status(200).json({
        success: true,
        data: [],
      });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);

      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          error: { code: 'INVALID_ID', message: 'ID inválido' },
        });
        return;
      }

      try {
        // Eliminar correos asociados
        await Email.destroy({ where: { extractionId: id } });
      } catch (emailError) {
        console.error('Error al eliminar correos:', emailError);
      }

      // Eliminar extracción
      const deleted = await Extraction.destroy({ where: { id } });

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Extracción no encontrada' },
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Extracción eliminada',
      });
    } catch (error) {
      console.error('Error al eliminar extracción:', error);
      res.status(500).json({
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Error al eliminar' },
      });
    }
  }
}

export default new ExtractionsController();
