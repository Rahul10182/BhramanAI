// src/database/repositories/conversation.repository.ts
import { ConversationModel, IConversation } from '../models/conversation.model.js';

export class ConversationRepository {
  /**
   * Finds an existing conversation by chatId, or creates a new one for the user.
   */
  public static async findOrCreate(chatId: string, userId: string): Promise<IConversation> {
    let conversation = await ConversationModel.findOne({ chatId });
    if (!conversation) {
      conversation = await ConversationModel.create({
        chatId,
        userId,
        title: 'New Conversation',
        messages: [],
        extractedData: {},
        status: 'chatting',
      });
    }
    return conversation;
  }

  /**
   * Pushes a new message into the conversation's messages array.
   * Also auto-generates a title from the first user message.
   */
  public static async addMessage(
    chatId: string,
    message: { role: 'user' | 'assistant'; content: string }
  ): Promise<void> {
    const conversation = await ConversationModel.findOne({ chatId });

    const update: any = {
      $push: {
        messages: {
          role: message.role,
          content: message.content,
          timestamp: new Date(),
        },
      },
    };

    // Auto-generate title from the first user message
    if (
      conversation &&
      conversation.title === 'New Conversation' &&
      message.role === 'user'
    ) {
      update.$set = {
        title: message.content.length > 50
          ? message.content.substring(0, 50) + '...'
          : message.content,
      };
    }

    await ConversationModel.updateOne({ chatId }, update);
  }

  /**
   * Updates the conversation status and optionally links a tripId.
   */
  public static async updateStatus(
    chatId: string,
    status: 'chatting' | 'planning' | 'complete',
    tripId?: string
  ): Promise<void> {
    const update: any = { status };
    if (tripId) {
      update.tripId = tripId;
    }
    await ConversationModel.updateOne({ chatId }, { $set: update });
  }

  /**
   * Saves the latest extracted trip context data.
   */
  public static async updateExtractedData(
    chatId: string,
    data: Record<string, any>
  ): Promise<void> {
    await ConversationModel.updateOne(
      { chatId },
      { $set: { extractedData: data } }
    );
  }

  /**
   * Returns all conversations for a user, sorted by most recent.
   * Only returns summary fields for the sidebar list.
   */
  public static async findByUser(userId: string) {
    return ConversationModel.find({ userId })
      .select('chatId title status updatedAt')
      .sort({ updatedAt: -1 })
      .lean();
  }

  /**
   * Returns a full conversation with all messages by chatId.
   */
  public static async findByChatId(chatId: string): Promise<IConversation | null> {
    return ConversationModel.findOne({ chatId }).lean();
  }

  /**
   * Deletes a conversation by chatId.
   */
  public static async deleteByChatId(chatId: string): Promise<void> {
    await ConversationModel.deleteOne({ chatId });
  }
}
