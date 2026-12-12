import mongoose, { Schema, Document } from 'mongoose';

export interface IComparison extends Document {
  userId: mongoose.Types.ObjectId;
  source: string;
  destinations: string[];
  startDate: string;
  endDate: string;
  travelers: number;
  budget: number;
  currency: string;
  winner: string;
  winnerReason: string;
  items: any[];
  createdAt: Date;
}

const ComparisonSchema = new Schema<IComparison>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, required: true },
    destinations: { type: [String], required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    travelers: { type: Number, required: true },
    budget: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    winner: { type: String, required: true },
    winnerReason: { type: String, required: true },
    items: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true }
);

ComparisonSchema.index({ userId: 1, createdAt: -1 });

export const ComparisonModel = mongoose.model<IComparison>('Comparison', ComparisonSchema);
