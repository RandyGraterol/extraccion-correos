import { Router } from 'express';
import numbersController from '../NumbersController';

const router = Router();

// GET /api/numbers/extract - Extraer números de correos filtrados
router.get('/extract', (req, res) => numbersController.extractNumbers(req, res));

// GET /api/numbers/:number - Obtener correos que contienen un número
router.get('/:number', (req, res) => numbersController.getEmailsByNumber(req, res));

export default router;
