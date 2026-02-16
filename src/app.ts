import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import apiRoutes from './controllers/routes';

/**
 * Crea y configura la aplicación Express
 */
export function createApp(): Application {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Logging de peticiones en desarrollo
  if (process.env.NODE_ENV === 'development') {
    app.use((req: Request, _res: Response, next: NextFunction) => {
      console.log(`${req.method} ${req.path}`);
      next();
    });
  }

  // Rutas API
  app.use('/api', apiRoutes);

  // Servir archivos estáticos del frontend
  app.use(express.static(path.join(__dirname, 'public')));

  // Ruta raíz
  app.get('/', (_req: Request, res: Response) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  // Ruta de health check
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: 'Servidor funcionando correctamente',
      timestamp: new Date().toISOString(),
    });
  });

  // Manejo de rutas no encontradas
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Ruta no encontrada: ${req.method} ${req.path}`,
      },
    });
  });

  // Middleware de manejo de errores global
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Error no manejado:', err);

    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Error interno del servidor',
        details: process.env.NODE_ENV === 'development' ? err.message : undefined,
      },
    });
  });

  return app;
}

export default createApp;
