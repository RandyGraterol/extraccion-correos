import { Sequelize } from 'sequelize';
import path from 'path';
import fs from 'fs';

const dbPath = process.env.DB_PATH || './data/emails.db';
const dbDir = path.dirname(dbPath);

// Crear directorio de datos si no existe
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Configurar Sequelize con SQLite3
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: dbPath,
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    timestamps: true,
    underscored: true,
  },
});

/**
 * Inicializa la conexión a la base de datos y sincroniza los modelos
 */
export async function initializeDatabase(): Promise<void> {
  try {
    // Importar modelos para que se registren en Sequelize
    await import('../models');

    // Verificar conexión
    await sequelize.authenticate();
    console.log('✓ Conexión a la base de datos establecida correctamente');

    // Sincronizar modelos (crear tablas si no existen, alter para agregar columnas nuevas)
    await sequelize.sync({ alter: false });
    console.log('✓ Modelos sincronizados con la base de datos');
  } catch (error) {
    console.error('✗ Error al conectar con la base de datos:', error);
    throw error;
  }
}

/**
 * Cierra la conexión a la base de datos
 */
export async function closeDatabase(): Promise<void> {
  try {
    await sequelize.close();
    console.log('✓ Conexión a la base de datos cerrada');
  } catch (error) {
    console.error('✗ Error al cerrar la base de datos:', error);
    throw error;
  }
}

export default sequelize;
