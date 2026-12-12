import { Router } from 'express';
import {
  handleChat,
  getConversations,
  getConversation,
  deleteConversation,
} from '../controllers/chat.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authMiddleware);

router.get('/', getConversations);
router.get('/:chatId', getConversation);
router.post('/:chatId', handleChat);
router.delete('/:chatId', deleteConversation);

export default router;
