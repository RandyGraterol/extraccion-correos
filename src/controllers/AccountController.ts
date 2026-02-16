import { Request, Response } from 'express';
import { accountRepository } from '../repositories';
import { AccountCreationAttributes } from '../models';

/**
 * Controlador para gestionar cuentas de correo
 */
export class AccountController {
  /**
   * POST /api/accounts - Agregar nueva cuenta de correo
   */
  async create(req: Request, res: Response): Promise<void> {
    try {
      const { email, host, port, secure, password } = req.body;

      // Validar campos requeridos
      if (!email || !host || !port || password === undefined) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Faltan campos requeridos: email, host, port, password',
          },
        });
        return;
      }

      // Validar formato de email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_EMAIL',
            message: 'El formato del email no es válido',
          },
        });
        return;
      }

      // Validar puerto
      if (port < 1 || port > 65535) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_PORT',
            message: 'El puerto debe estar entre 1 y 65535',
          },
        });
        return;
      }

      const accountData: AccountCreationAttributes = {
        email,
        host,
        port: parseInt(port, 10),
        secure: secure !== undefined ? Boolean(secure) : true,
        password,
      };

      // DEBUG: Log de datos que se van a guardar
      console.log('========== DEBUG CREATE ACCOUNT ==========');
      console.log(`Email: ${email}`);
      console.log(`Host: ${host}`);
      console.log(`Port: ${port}`);
      console.log(`Secure: ${secure}`);
      console.log(`Password length: ${password?.length}`);
      console.log(`Password has spaces: ${password?.includes(' ')}`);
      console.log(`Password preview: ${password?.substring(0, 4)}...`);
      console.log('==========================================');

      const account = await accountRepository.create(accountData);

      // Ocultar contraseña en la respuesta
      const { password: _, ...safeAccount } = account;

      res.status(201).json({
        success: true,
        data: safeAccount,
        message: 'Cuenta creada exitosamente',
      });
    } catch (error) {
      if (error instanceof Error && error.message.includes('Ya existe una cuenta')) {
        res.status(409).json({
          success: false,
          error: {
            code: 'DUPLICATE_EMAIL',
            message: error.message,
          },
        });
        return;
      }

      console.error('Error al crear cuenta:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al crear la cuenta',
        },
      });
    }
  }

  /**
   * GET /api/accounts - Listar cuentas configuradas
   */
  async getAll(_req: Request, res: Response): Promise<void> {
    try {
      const accounts = await accountRepository.findAll();

      res.status(200).json({
        success: true,
        data: accounts,
        count: accounts.length,
      });
    } catch (error) {
      console.error('Error al obtener cuentas:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al obtener las cuentas',
        },
      });
    }
  }

  /**
   * GET /api/accounts/:id - Obtener cuenta por ID
   */
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);

      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'El ID debe ser un número válido',
          },
        });
        return;
      }

      const account = await accountRepository.findById(id);

      if (!account) {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `No se encontró la cuenta con ID: ${id}`,
          },
        });
        return;
      }

      // Ocultar contraseña
      const { password: _, ...safeAccount } = account;

      res.status(200).json({
        success: true,
        data: safeAccount,
      });
    } catch (error) {
      console.error('Error al obtener cuenta:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al obtener la cuenta',
        },
      });
    }
  }

  /**
   * DELETE /api/accounts/:id - Eliminar cuenta
   */
  async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);

      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'El ID debe ser un número válido',
          },
        });
        return;
      }

      const deleted = await accountRepository.delete(id);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `No se encontró la cuenta con ID: ${id}`,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Cuenta eliminada exitosamente',
      });
    } catch (error) {
      console.error('Error al eliminar cuenta:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error al eliminar la cuenta',
        },
      });
    }
  }
}

export default new AccountController();
