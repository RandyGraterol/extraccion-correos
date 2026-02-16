import { Router } from 'express';
import emailController from '../EmailController';

const router = Router();

// GET /api/emails/search - Buscar correos (debe ir antes de /:id)
router.get('/search', (req, res) => emailController.search(req, res));

// GET /api/emails - Listar correos con paginación
router.get('/', (req, res) => emailController.getAll(req, res));

// GET /api/emails/:id - Obtener detalle de un correo
router.get('/:id', (req, res) => emailController.getById(req, res));

export default router;
