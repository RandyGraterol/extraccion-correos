import { Router } from 'express';
import extractionController from '../ExtractionController';

const router = Router();

// POST /api/extract - Iniciar extracción de correos
router.post('/', (req, res) => extractionController.startExtraction(req, res));

// GET /api/extract/status - Obtener estado de extracción
router.get('/status', (req, res) => extractionController.getStatus(req, res));

// GET /api/extractions - Listar extracciones
router.get('/list', (req, res) => extractionController.getExtractions(req, res));

// DELETE /api/extract/:id - Eliminar extracción
router.delete('/:id', (req, res) => extractionController.deleteExtraction(req, res));

export default router;
