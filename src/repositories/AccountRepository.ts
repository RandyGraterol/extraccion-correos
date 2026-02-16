import { Account, AccountAttributes, AccountCreationAttributes } from '../models';

/**
 * Interfaz para el repositorio de cuentas
 */
export interface IAccountRepository {
  create(account: AccountCreationAttributes): Promise<AccountAttributes>;
  findAll(): Promise<AccountAttributes[]>;
  findById(id: number): Promise<AccountAttributes | null>;
  findByEmail(email: string): Promise<AccountAttributes | null>;
  delete(id: number): Promise<boolean>;
}

/**
 * Repositorio para gestionar operaciones de cuentas de correo
 */
export class AccountRepository implements IAccountRepository {
  /**
   * Crea una nueva cuenta de correo
   * @throws Error si el email ya existe
   */
  async create(accountData: AccountCreationAttributes): Promise<AccountAttributes> {
    try {
      // Verificar si el email ya existe
      const existingAccount = await Account.findOne({
        where: { email: accountData.email },
      });

      if (existingAccount) {
        throw new Error(`Ya existe una cuenta con el email: ${accountData.email}`);
      }

      // Crear la cuenta
      const account = await Account.create(accountData);
      return account.toJSON();
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Error al crear la cuenta');
    }
  }

  /**
   * Obtiene todas las cuentas (sin contraseñas)
   */
  async findAll(): Promise<AccountAttributes[]> {
    try {
      const accounts = await Account.findAll({
        attributes: { exclude: ['password'] },
        order: [['createdAt', 'DESC']],
      });

      return accounts.map((account) => account.toJSON());
    } catch (error) {
      throw new Error('Error al obtener las cuentas');
    }
  }

  /**
   * Busca una cuenta por ID
   */
  async findById(id: number): Promise<AccountAttributes | null> {
    try {
      const account = await Account.findByPk(id);
      return account ? account.toJSON() : null;
    } catch (error) {
      throw new Error(`Error al buscar la cuenta con ID: ${id}`);
    }
  }

  /**
   * Busca una cuenta por email
   */
  async findByEmail(email: string): Promise<AccountAttributes | null> {
    try {
      const account = await Account.findOne({
        where: { email },
      });
      return account ? account.toJSON() : null;
    } catch (error) {
      throw new Error(`Error al buscar la cuenta con email: ${email}`);
    }
  }

  /**
   * Elimina una cuenta por ID
   * @returns true si se eliminó, false si no se encontró
   */
  async delete(id: number): Promise<boolean> {
    try {
      const account = await Account.findByPk(id);

      if (!account) {
        return false;
      }

      await account.destroy();
      return true;
    } catch (error) {
      throw new Error(`Error al eliminar la cuenta con ID: ${id}`);
    }
  }
}

// Exportar instancia singleton
export default new AccountRepository();
