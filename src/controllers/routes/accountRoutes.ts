import { Router } from 'express';
import accountController from '../AccountController';

const router = Router();

// POST /api/accounts - Crear nueva cuenta
router.post('/', (req, res) => accountController.create(req, res));

// GET /api/accounts - Listar todas las cuentas
router.get('/', (req, res) => accountController.getAll(req, res));

// GET /api/accounts/:id - Obtener cuenta por ID
router.get('/:id', (req, res) => accountController.getById(req, res));

// DELETE /api/accounts/:id - Eliminar cuenta
router.delete('/:id', (req, res) => accountController.delete(req, res));

export default router;
