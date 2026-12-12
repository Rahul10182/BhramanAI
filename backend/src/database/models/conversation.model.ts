// src/database/models/conversation.model.ts
import mongoose, { Schema, Document } from 'mongoose';

export interface IMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface IConversation extends Document {
  userId: mongoose.Types.ObjectId;
  chatId: string;
  title: string;
  messages: IMessage[];
  extractedData: Record<string, any>;
  tripId?: mongoose.Types.ObjectId;
  status: 'chatting' | 'planning' | 'complete';
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ConversationSchema = new Schema<IConversation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    chatId: { type: String, required: true, unique: true, index: true },
    title: { type: String, default: 'New Conversation' },
    messages: { type: [MessageSchema], default: [] },
    extractedData: { type: Schema.Types.Mixed, default: {} },
    tripId: { type: Schema.Types.ObjectId, ref: 'Trip', default: null },
    status: {
      type: String,
      enum: ['chatting', 'planning', 'complete'],
      default: 'chatting',
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficiently listing a user's conversations sorted by recent activity
ConversationSchema.index({ userId: 1, updatedAt: -1 });

export const ConversationModel = mongoose.model<IConversation>('Conversation', ConversationSchema);
