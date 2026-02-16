import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

// Interfaz para los atributos del modelo Account
export interface AccountAttributes {
  id: number;
  email: string;
  host: string;
  port: number;
  secure: boolean;
  password: string;
  createdAt: Date;
  updatedAt: Date;
}

// Atributos opcionales al crear una cuenta (id, timestamps se generan automáticamente)
export interface AccountCreationAttributes
  extends Optional<AccountAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

// Clase del modelo Account
class Account extends Model<AccountAttributes, AccountCreationAttributes> implements AccountAttributes {
  public id!: number;
  public email!: string;
  public host!: string;
  public port!: number;
  public secure!: boolean;
  public password!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;

  /**
   * Método para comparar una contraseña en texto plano
   * Nota: Para IMAP necesitamos la contraseña en texto plano, no encriptada
   */
  public async comparePassword(plainPassword: string): Promise<boolean> {
    return this.password === plainPassword;
  }

  /**
   * Método para obtener los datos de la cuenta sin la contraseña
   */
  public toSafeObject(): Omit<AccountAttributes, 'password'> {
    const { password, ...safeAccount } = this.toJSON();
    return safeAccount;
  }
}

// Definir el modelo Account
Account.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      validate: {
        isEmail: {
          msg: 'Debe proporcionar un email válido',
        },
      },
    },
    host: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'El host no puede estar vacío',
        },
      },
    },
    port: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: {
          args: [1],
          msg: 'El puerto debe ser mayor a 0',
        },
        max: {
          args: [65535],
          msg: 'El puerto debe ser menor a 65536',
        },
      },
    },
    secure: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    password: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'La contraseña no puede estar vacía',
        },
      },
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'accounts',
    timestamps: true,
    underscored: true,
    // Nota: No encriptamos la contraseña porque necesitamos enviarla
    // en texto plano al servidor IMAP para autenticación
  }
);

export default Account;
