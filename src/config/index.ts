import dotenv from 'dotenv';

// Cargar variables de entorno
dotenv.config();

export const config = {
  // Servidor
  port: parseInt(process.env.PORT || '3004', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Base de datos
  database: {
    path: process.env.DB_PATH || './data/emails.db',
  },

  // Seguridad
  encryptionKey: process.env.ENCRYPTION_KEY || 'default-encryption-key-change-in-production',

  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',
};

export default config;
