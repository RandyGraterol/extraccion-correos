import { Router } from 'express';
import accountRoutes from './accountRoutes';
import extractionRoutes from './extractionRoutes';
import extractionsRoutes from './extractionsRoutes';
import emailRoutes from './emailRoutes';
import numbersRoutes from './numbersRoutes';
import filterRoutes from './filterRoutes';
import exportRoutes from './exportRoutes';

const router = Router();

// Rutas de cuentas
router.use('/accounts', accountRoutes);

// Rutas de extracción (proceso)
router.use('/extract', extractionRoutes);

// Rutas de extracciones (sesiones)
router.use('/extractions', extractionsRoutes);

// Rutas de correos
router.use('/emails', emailRoutes);

// Rutas de números
router.use('/numbers', numbersRoutes);

// Rutas de filtros inteligentes
router.use('/filter', filterRoutes);

// Rutas de exportación
router.use('/export', exportRoutes);

export default router;
