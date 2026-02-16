import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import Account from './Account';

// Interfaz para los atributos del modelo Email
export interface EmailAttributes {
  id: number;
  messageId: string;
  accountId: number;
  extractionId: number | null;
  subject: string;
  from: string;
  to: string; // JSON array serializado como string
  date: Date;
  body: string;
  folder: string; // 'sent' o 'inbox'
  createdAt: Date;
  updatedAt: Date;
}

// Atributos opcionales al crear un email
export interface EmailCreationAttributes
  extends Optional<EmailAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

// Clase del modelo Email
class Email extends Model<EmailAttributes, EmailCreationAttributes> implements EmailAttributes {
  public id!: number;
  public messageId!: string;
  public accountId!: number;
  public extractionId!: number | null;
  public subject!: string;
  public from!: string;
  public to!: string;
  public date!: Date;
  public body!: string;
  public folder!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;

  /**
   * Método para obtener los destinatarios como array
   */
  public getToAddresses(): string[] {
    try {
      return JSON.parse(this.to);
    } catch {
      return [];
    }
  }

  /**
   * Método para establecer los destinatarios desde un array
   */
  public setToAddresses(addresses: string[]): void {
    this.to = JSON.stringify(addresses);
  }

  /**
   * Método para obtener un extracto del cuerpo del correo
   */
  public getBodyExcerpt(maxLength: number = 150): string {
    if (!this.body) return '';
    const cleanBody = this.body.replace(/\s+/g, ' ').trim();
    return cleanBody.length > maxLength
      ? cleanBody.substring(0, maxLength) + '...'
      : cleanBody;
  }
}

// Definir el modelo Email
Email.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    messageId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      field: 'message_id',
      validate: {
        notEmpty: {
          msg: 'El messageId no puede estar vacío',
        },
      },
    },
    accountId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'account_id',
      references: {
        model: 'accounts',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    extractionId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'extraction_id',
      references: {
        model: 'extractions',
        key: 'id',
      },
      onDelete: 'SET NULL',
    },
    subject: {
      type: DataTypes.TEXT,
      allowNull: true,
      defaultValue: '(Sin asunto)',
    },
    from: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'from_address',
      validate: {
        notEmpty: {
          msg: 'El remitente no puede estar vacío',
        },
      },
    },
    to: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'to_addresses',
      validate: {
        notEmpty: {
          msg: 'Los destinatarios no pueden estar vacíos',
        },
        isValidJSON(value: string) {
          try {
            const parsed = JSON.parse(value);
            if (!Array.isArray(parsed)) {
              throw new Error('Los destinatarios deben ser un array JSON');
            }
          } catch (error) {
            throw new Error('Los destinatarios deben ser un array JSON válido');
          }
        },
      },
    },
    date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    body: {
      type: DataTypes.TEXT,
      allowNull: true,
      defaultValue: '',
    },
    folder: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'sent',
      validate: {
        isIn: [['sent', 'inbox']],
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
    tableName: 'emails',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        name: 'idx_emails_message_id',
        fields: ['message_id'],
      },
      {
        name: 'idx_emails_account_id',
        fields: ['account_id'],
      },
      {
        name: 'idx_emails_date',
        fields: ['date'],
      },
    ],
  }
);

// Definir relaciones
Email.belongsTo(Account, {
  foreignKey: 'accountId',
  as: 'account',
});

Account.hasMany(Email, {
  foreignKey: 'accountId',
  as: 'emails',
});

export default Email;
