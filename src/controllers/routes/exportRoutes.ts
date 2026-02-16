import { Router } from 'express';
import exportController from '../ExportController';

const router = Router();

// POST /api/export/pdf - Exportar a PDF
router.post('/pdf', (req, res) => exportController.exportToPDF(req, res));

// POST /api/export/word - Exportar a Word
router.post('/word', (req, res) => exportController.exportToWord(req, res));

export default router;
