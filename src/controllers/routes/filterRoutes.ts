import { Router } from 'express';
import filterController from '../FilterController';

const router = Router();

// GET /api/filter - Filtrar correos con filtros inteligentes
router.get('/', (req, res) => filterController.filterEmails(req, res));

export default router;
