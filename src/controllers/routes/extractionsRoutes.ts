import { Router } from 'express';
import extractionsController from '../ExtractionsController';

const router = Router();

router.get('/', (req, res) => extractionsController.getAll(req, res));
router.delete('/:id', (req, res) => extractionsController.delete(req, res));

export default router;
