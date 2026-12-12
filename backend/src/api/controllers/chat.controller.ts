import { Request, Response } from 'express';
import { HumanMessage, AIMessage } from '@langchain/core/messages';
import { chatGraph } from '../../langgraph/graph/chat.graph.js';
import { TripModel } from '../../database/models/trip.model.js';
import { TripService } from '../../services/trip.service.js';
import { ConversationRepository } from '../../database/repositories/conversation.repository.js';

const getUserId = (req: Request): string | null => {
  return (req as any).user?._id?.toString() || (req as any).user?.id?.toString() || null;
};

export const handleChat = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const chatId = req.params.chatId as string;
    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required' });
      return;
    }

    // Ensure conversation exists and verify ownership
    const existingConv = await ConversationRepository.findByChatId(chatId);
    if (existingConv && existingConv.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const conversation = existingConv || (await ConversationRepository.findOrCreate(chatId, userId));

    // Save the latest user message to DB
    const lastUserMsg = messages[messages.length - 1];
    if (lastUserMsg && lastUserMsg.role === 'user') {
      await ConversationRepository.addMessage(chatId, {
        role: 'user',
        content: String(lastUserMsg.content || ''),
      });
    }

    // Format messages for LangChain
    const formattedMessages = messages.map((msg: any) =>
      msg.role === 'user' ? new HumanMessage(String(msg.content || '')) : new AIMessage(String(msg.content || ''))
    );

    // Preserve previously extracted context across turns
    const previousContext = conversation.extractedData || {};
    const chatState = await chatGraph.invoke({
      messages: formattedMessages,
      ...(Object.keys(previousContext).length > 0 ? { tripContext: previousContext as any } : {}),
    });

    if (!chatState.isComplete) {
      await ConversationRepository.addMessage(chatId, {
        role: 'assistant',
        content: chatState.aiResponse,
      });

      if (chatState.tripContext) {
        await ConversationRepository.updateExtractedData(chatId, chatState.tripContext);
      }

      res.status(200).json({
        status: 'chatting',
        reply: chatState.aiResponse,
        extractedData: chatState.tripContext,
      });
      return;
    }

    const parseValidDate = (value: unknown, fallback: Date): Date => {
      if (!value) return fallback;
      const parsed = new Date(value as string | number | Date);
      return Number.isNaN(parsed.getTime()) ? fallback : parsed;
    };

    const tripData: any = chatState.tripContext;
    const finalDestination =
      tripData.destinations && tripData.destinations.length > 0
        ? tripData.destinations[0]
        : tripData.destination || 'Unknown';

    const startDate = parseValidDate(tripData.start_date, new Date());
    const defaultEnd = new Date(startDate.getTime() + 4 * 24 * 60 * 60 * 1000);
    const parsedEndDate = parseValidDate(tripData.endDate, defaultEnd);
    const endDate = parsedEndDate.getTime() >= startDate.getTime() ? parsedEndDate : defaultEnd;

    const trip = new TripModel({
      userId,
      chatId,
      source: tripData.source || 'DEL',
      destination: finalDestination,
      start_date: startDate,
      endDate,
      budget: tripData.totalBudget || 50000,
      baseCurrency: tripData.baseCurrency || 'INR',
      travelers: tripData.travelerCount || 1,
      travelStyle: tripData.travelStyle || (tripData.preferences && tripData.preferences[0]) || 'balanced',
      status: 'planning',
    });

    await trip.save();

    await ConversationRepository.addMessage(chatId, {
      role: 'assistant',
      content: chatState.aiResponse,
    });

    await ConversationRepository.updateStatus(chatId, 'planning', trip._id.toString());
    await ConversationRepository.updateExtractedData(chatId, tripData);

    // Fire & Forget background AI orchestration (also updates conversation status on completion)
    TripService.generateAITrip(trip._id.toString(), {
      ...tripData,
      destination: finalDestination,
      start_date: startDate.toISOString(),
      endDate: endDate.toISOString(),
      chatId,
    });

    res.status(202).json({
      status: 'planning_initiated',
      tripId: trip._id,
      reply: chatState.aiResponse,
      extractedData: tripData,
    });
  } catch (error) {
    console.error('Chat Controller Error:', error);
    res.status(500).json({ error: 'Failed to process chat message' });
  }
};

/**
 * GET /api/v1/chat/
 * Returns all conversations for the authenticated user.
 */
export const getConversations = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const conversations = await ConversationRepository.findByUser(userId);
    res.status(200).json(conversations);
  } catch (error) {
    console.error('Get Conversations Error:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
};

/**
 * GET /api/v1/chat/:chatId
 * Returns a single conversation with all messages (ownership enforced).
 */
export const getConversation = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const chatId = req.params.chatId as string;
    const conversation = await ConversationRepository.findByChatId(chatId);

    if (!conversation) {
      res.status(200).json(null);
      return;
    }

    if (conversation.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    res.status(200).json(conversation);
  } catch (error) {
    console.error('Get Conversation Error:', error);
    res.status(500).json({ error: 'Failed to fetch conversation' });
  }
};

/**
 * DELETE /api/v1/chat/:chatId
 * Deletes a conversation owned by the authenticated user.
 */
export const deleteConversation = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const chatId = req.params.chatId as string;
    const conversation = await ConversationRepository.findByChatId(chatId);

    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    if (conversation.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    await ConversationRepository.deleteByChatId(chatId);
    res.status(200).json({ success: true, message: 'Conversation deleted' });
  } catch (error) {
    console.error('Delete Conversation Error:', error);
    res.status(500).json({ error: 'Failed to delete conversation' });
  }
};
