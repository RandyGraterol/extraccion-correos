import { Request, Response } from 'express';
import { accountRepository, emailRepository, extractionRepository } from '../repositories';
import { EmailExtractorService, IMAPConfig, EmailMessage, FolderType } from '../services/EmailExtractorService';

/**
 * Estado de extracción en progreso
 */
interface ExtractionStatus {
  isRunning: boolean;
  currentAccount: string | null;
  currentAccountIndex: number;
  totalAccounts: number;
  extractedEmails: number;
  errors: string[];
  startTime: Date | null;
  extractionId: number | null;
}

// Estado global de extracción
let extractionStatus: ExtractionStatus = {
  isRunning: false,
  currentAccount: null,
  currentAccountIndex: 0,
  totalAccounts: 0,
  extractedEmails: 0,
  errors: [],
  startTime: null,
  extractionId: null,
};

/**
 * Controlador para gestionar la extracción de correos
 */
export class ExtractionController {
  /**
   * POST /api/extract - Iniciar extracción de correos
   */
  async startExtraction(req: Request, res: Response): Promise<void> {
    try {
      const { accountIds, startDate, endDate, folderType, name } = req.body;

      // Validar que no haya una extracción en progreso
      if (extractionStatus.isRunning) {
        res.status(409).json({
          success: false,
          error: {
            code: 'EXTRACTION_IN_PROGRESS',
            message: 'Ya hay una extracción en progreso',
          },
        });
        return;
      }

      // Validar campos requeridos
      if (!accountIds || !Array.isArray(accountIds) || accountIds.length === 0) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Debe seleccionar al menos una cuenta para extraer',
          },
        });
        return;
      }

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Debe especificar fecha de inicio y fecha de fin',
          },
        });
        return;
      }

      // Parsear fechas
      const start = new Date(startDate);
      const end = new Date(endDate);

      // Validar rango de fechas
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_DATE',
            message: 'Las fechas proporcionadas no son válidas',
          },
        });
        return;
      }

      if (start > end) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_DATE_RANGE',
            message: 'La fecha de inicio debe ser anterior o igual a la fecha de fin',
          },
        });
        return;
      }

      // Crear registro de extracción
      const folder: FolderType = folderType === 'inbox' ? 'inbox' : 'sent';
      const extractionName = name || `Extracción ${new Date().toLocaleString('es-ES')}`;
      
      const extraction = await extractionRepository.create({
        name: extractionName,
        folderType: folder,
        startDate: start,
        endDate: end,
      });

      // Iniciar extracción asíncrona
      this.runExtraction(accountIds, start, end, folder, extraction.id);

      res.status(202).json({
        success: true,
        message: 'Extracción iniciada',
        data: {
          extractionId: extraction.id,
          accountIds,
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          folderType: folder,
        },
      });
    } catch (error) {
      console.error('Error al iniciar extracción:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al iniciar la extracción',
        },
      });
    }
  }

  /**
   * GET /api/extract/status - Obtener estado de extracción
   */
  async getStatus(_req: Request, res: Response): Promise<void> {
    try {
      res.status(200).json({
        success: true,
        data: {
          ...extractionStatus,
          elapsedTime: extractionStatus.startTime
            ? Date.now() - extractionStatus.startTime.getTime()
            : 0,
        },
      });
    } catch (error) {
      console.error('Error al obtener estado:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al obtener el estado de extracción',
        },
      });
    }
  }

  /**
   * GET /api/extractions - Listar todas las extracciones
   */
  async getExtractions(_req: Request, res: Response): Promise<void> {
    try {
      const extractions = await extractionRepository.findAll();
      res.status(200).json({
        success: true,
        data: extractions,
      });
    } catch (error) {
      console.error('Error al obtener extracciones:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al obtener las extracciones',
        },
      });
    }
  }

  /**
   * DELETE /api/extractions/:id - Eliminar una extracción
   */
  async deleteExtraction(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        res.status(400).json({ success: false, error: { message: 'ID inválido' } });
        return;
      }

      // Eliminar correos asociados
      await emailRepository.deleteByExtractionId(id);
      
      // Eliminar extracción
      const deleted = await extractionRepository.delete(id);
      
      if (!deleted) {
        res.status(404).json({ success: false, error: { message: 'Extracción no encontrada' } });
        return;
      }

      res.status(200).json({ success: true, message: 'Extracción eliminada' });
    } catch (error) {
      console.error('Error al eliminar extracción:', error);
      res.status(500).json({
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Error al eliminar la extracción' },
      });
    }
  }


  /**
   * Ejecuta la extracción de correos de forma asíncrona
   */
  private async runExtraction(
    accountIds: number[],
    startDate: Date,
    endDate: Date,
    folderType: FolderType = 'sent',
    extractionId: number
  ): Promise<void> {
    // Inicializar estado
    extractionStatus = {
      isRunning: true,
      currentAccount: null,
      currentAccountIndex: 0,
      totalAccounts: accountIds.length,
      extractedEmails: 0,
      errors: [],
      startTime: new Date(),
      extractionId,
    };

    const extractor = new EmailExtractorService();

    try {
      // Procesar cada cuenta secuencialmente
      for (let i = 0; i < accountIds.length; i++) {
        const accountId = accountIds[i];
        extractionStatus.currentAccountIndex = i + 1;

        try {
          // Obtener datos de la cuenta
          const account = await accountRepository.findById(accountId);

          if (!account) {
            extractionStatus.errors.push(`Cuenta con ID ${accountId} no encontrada`);
            continue;
          }

          extractionStatus.currentAccount = account.email;
          console.log(`\n📧 Extrayendo correos de: ${account.email}`);
          
          // DEBUG: Mostrar datos de la cuenta
          console.log('========== DEBUG ACCOUNT DATA ==========');
          console.log(`Account ID: ${account.id}`);
          console.log(`Email: ${account.email}`);
          console.log(`Host: ${account.host}`);
          console.log(`Port: ${account.port}`);
          console.log(`Secure: ${account.secure}`);
          console.log(`Password stored length: ${account.password?.length}`);
          console.log(`Password starts with $2: ${account.password?.startsWith('$2')}`); // Detectar si está hasheada con bcrypt
          console.log('========================================');

          // Configurar conexión IMAP
          const imapConfig: IMAPConfig = {
            host: account.host,
            port: account.port,
            secure: account.secure,
            auth: {
              user: account.email,
              pass: account.password,
            },
          };

          // Conectar al servidor IMAP
          await extractor.connect(imapConfig);
          extractor.setAccountId(accountId);

          // Extraer correos
          const emails = await extractor.fetchEmails(startDate, endDate, folderType);

          // Guardar correos en la base de datos
          let savedCount = 0;
          for (const email of emails) {
            try {
              await this.saveEmail(email, folderType, extractionId);
              savedCount++;
              extractionStatus.extractedEmails++;
            } catch (error) {
              // Ignorar duplicados silenciosamente
              if (error instanceof Error && !error.message.includes('Ya existe')) {
                console.warn(`⚠ Error al guardar email: ${error.message}`);
              }
            }
          }

          console.log(`✓ Guardados ${savedCount} correos de ${account.email}`);

          // Desconectar
          await extractor.disconnect();
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
          extractionStatus.errors.push(`Error en cuenta ${accountId}: ${errorMessage}`);
          console.error(`✗ Error al procesar cuenta ${accountId}:`, errorMessage);

          // Intentar desconectar en caso de error
          try {
            await extractor.disconnect();
          } catch {
            // Ignorar errores de desconexión
          }
        }
      }
    } finally {
      // Actualizar conteo de correos en la extracción
      if (extractionId) {
        await extractionRepository.updateEmailCount(extractionId, extractionStatus.extractedEmails);
      }
      
      // Finalizar extracción
      extractionStatus.isRunning = false;
      extractionStatus.currentAccount = null;
      console.log(`\n✓ Extracción completada. Total: ${extractionStatus.extractedEmails} correos`);
    }
  }

  /**
   * Guarda un email en la base de datos
   */
  private async saveEmail(email: EmailMessage, folder: FolderType, extractionId: number): Promise<void> {
    await emailRepository.create({
      messageId: email.messageId,
      accountId: email.accountId,
      extractionId: extractionId,
      subject: email.subject,
      from: email.from,
      to: JSON.stringify(email.to),
      date: email.date,
      body: email.body,
      folder: folder,
    });
  }
}

export default new ExtractionController();
