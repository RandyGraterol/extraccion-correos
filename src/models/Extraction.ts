import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface ExtractionAttributes {
  id: number;
  name: string;
  description: string;
  folderType: string;
  startDate: Date;
  endDate: Date;
  emailCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExtractionCreationAttributes
  extends Optional<ExtractionAttributes, 'id' | 'description' | 'emailCount' | 'createdAt' | 'updatedAt'> {}

class Extraction extends Model<ExtractionAttributes, ExtractionCreationAttributes> implements ExtractionAttributes {
  public id!: number;
  public name!: string;
  public description!: string;
  public folderType!: string;
  public startDate!: Date;
  public endDate!: Date;
  public emailCount!: number;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Extraction.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      defaultValue: '',
    },
    folderType: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'sent',
      field: 'folder_type',
    },
    startDate: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'start_date',
    },
    endDate: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'end_date',
    },
    emailCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'email_count',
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
    tableName: 'extractions',
    timestamps: true,
    underscored: true,
  }
);

export default Extraction;
