import { config } from './config';
import { initializeDatabase, closeDatabase } from './config/database';
import { createApp } from './app';

async function startApplication(): Promise<void> {
  try {
    console.log('='.repeat(50));
    console.log('Sistema de Extracción de Correos');
    console.log('='.repeat(50));
    console.log(`Entorno: ${config.nodeEnv}`);
    console.log(`Puerto: ${config.port}`);
    console.log(`Base de datos: ${config.database.path}`);
    console.log('='.repeat(50));

    // Inicializar base de datos
    await initializeDatabase();

    // Crear aplicación Express
    const app = createApp();

    // Iniciar servidor
    const server = app.listen(config.port, () => {
      console.log(`\n✓ Servidor Express iniciado en http://localhost:${config.port}`);
      console.log('✓ Sistema inicializado correctamente');
      console.log('Presiona Ctrl+C para detener el servidor\n');
    });

    // Manejar cierre graceful
    const shutdown = async () => {
      console.log('\n\nCerrando aplicación...');
      server.close(() => {
        console.log('✓ Servidor HTTP cerrado');
      });
      await closeDatabase();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('\n✗ Error al inicializar el sistema:', error);
    process.exit(1);
  }
}

// Iniciar aplicación
startApplication();
