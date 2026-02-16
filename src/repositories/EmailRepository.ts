import { Op } from 'sequelize';
import { Email, EmailAttributes, EmailCreationAttributes } from '../models';

/**
 * Opciones de paginación
 */
export interface PaginationOptions {
  limit: number;
  offset: number;
  accountId?: number;
}

/**
 * Resultado paginado
 */
export interface PaginatedResult<T> {
  rows: T[];
  count: number;
  totalPages: number;
  currentPage: number;
}

/**
 * Interfaz para el repositorio de emails
 */
export interface IEmailRepository {
  create(email: EmailCreationAttributes): Promise<EmailAttributes>;
  findAll(options: PaginationOptions): Promise<PaginatedResult<EmailAttributes>>;
  findById(id: number): Promise<EmailAttributes | null>;
  search(query: string, options: PaginationOptions): Promise<PaginatedResult<EmailAttributes>>;
  findByDateRange(startDate: Date, endDate: Date, accountId?: number): Promise<EmailAttributes[]>;
  existsByMessageId(messageId: string): Promise<boolean>;
}

/**
 * Repositorio para gestionar operaciones de emails
 */
export class EmailRepository implements IEmailRepository {
  /**
   * Crea un nuevo email
   * Si el messageId ya existe, no lo crea (prevención de duplicados)
   */
  async create(emailData: EmailCreationAttributes): Promise<EmailAttributes> {
    try {
      // Verificar si el email ya existe
      const exists = await this.existsByMessageId(emailData.messageId);

      if (exists) {
        throw new Error(`Ya existe un email con messageId: ${emailData.messageId}`);
      }

      // Crear el email
      const email = await Email.create(emailData);
      return email.toJSON();
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Error al crear el email');
    }
  }

  /**
   * Obtiene todos los emails con paginación
   */
  async findAll(options: PaginationOptions): Promise<PaginatedResult<EmailAttributes>> {
    try {
      const { limit, offset, accountId } = options;

      const whereClause: any = {};
      if (accountId) {
        whereClause.accountId = accountId;
      }

      const { rows, count } = await Email.findAndCountAll({
        where: whereClause,
        limit,
        offset,
        order: [['date', 'DESC']],
      });

      const totalPages = Math.ceil(count / limit);
      const currentPage = Math.floor(offset / limit) + 1;

      return {
        rows: rows.map((email) => email.toJSON()),
        count,
        totalPages,
        currentPage,
      };
    } catch (error) {
      throw new Error('Error al obtener los emails');
    }
  }

  /**
   * Busca un email por ID
   */
  async findById(id: number): Promise<EmailAttributes | null> {
    try {
      const email = await Email.findByPk(id);
      return email ? email.toJSON() : null;
    } catch (error) {
      throw new Error(`Error al buscar el email con ID: ${id}`);
    }
  }

  /**
   * Busca emails por palabra clave o número en subject o body
   */
  async search(
    query: string,
    options: PaginationOptions
  ): Promise<PaginatedResult<EmailAttributes>> {
    try {
      const { limit, offset, accountId } = options;

      const whereClause: any = {
        [Op.or]: [
          { subject: { [Op.like]: `%${query}%` } },
          { body: { [Op.like]: `%${query}%` } },
        ],
      };

      if (accountId) {
        whereClause.accountId = accountId;
      }

      const { rows, count } = await Email.findAndCountAll({
        where: whereClause,
        limit,
        offset,
        order: [['date', 'DESC']],
      });

      const totalPages = Math.ceil(count / limit);
      const currentPage = Math.floor(offset / limit) + 1;

      return {
        rows: rows.map((email) => email.toJSON()),
        count,
        totalPages,
        currentPage,
      };
    } catch (error) {
      throw new Error('Error al buscar emails');
    }
  }

  /**
   * Busca emails por rango de fechas
   */
  async findByDateRange(
    startDate: Date,
    endDate: Date,
    accountId?: number
  ): Promise<EmailAttributes[]> {
    try {
      const whereClause: any = {
        date: {
          [Op.between]: [startDate, endDate],
        },
      };

      if (accountId) {
        whereClause.accountId = accountId;
      }

      const emails = await Email.findAll({
        where: whereClause,
        order: [['date', 'DESC']],
      });

      return emails.map((email) => email.toJSON());
    } catch (error) {
      throw new Error('Error al buscar emails por rango de fechas');
    }
  }

  /**
   * Verifica si existe un email con el messageId dado
   */
  async existsByMessageId(messageId: string): Promise<boolean> {
    try {
      const count = await Email.count({
        where: { messageId },
      });

      return count > 0;
    } catch (error) {
      throw new Error(`Error al verificar existencia del email: ${messageId}`);
    }
  }

  /**
   * Elimina todos los emails de una extracción
   */
  async deleteByExtractionId(extractionId: number): Promise<number> {
    try {
      const deleted = await Email.destroy({
        where: { extractionId },
      });
      return deleted;
    } catch (error) {
      throw new Error(`Error al eliminar emails de la extracción: ${extractionId}`);
    }
  }

  /**
   * Obtiene emails por extracción
   */
  async findByExtractionId(extractionId: number, options: PaginationOptions): Promise<PaginatedResult<EmailAttributes>> {
    try {
      const { limit, offset } = options;

      const { rows, count } = await Email.findAndCountAll({
        where: { extractionId },
        limit,
        offset,
        order: [['date', 'DESC']],
      });

      const totalPages = Math.ceil(count / limit);
      const currentPage = Math.floor(offset / limit) + 1;

      return {
        rows: rows.map((email) => email.toJSON()),
        count,
        totalPages,
        currentPage,
      };
    } catch (error) {
      throw new Error('Error al obtener emails por extracción');
    }
  }
}

// Exportar instancia singleton
export default new EmailRepository();
