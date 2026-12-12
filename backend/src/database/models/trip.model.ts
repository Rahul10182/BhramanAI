import mongoose, { Schema, Document } from 'mongoose';

export interface ISelectedHotel {
  id?: string | undefined;
  name: string;
  price: number;
  rating?: number | undefined;
  location?: string | undefined;
  image?: string | undefined;
  amenities?: string[] | undefined;
}

export interface ITrip extends Document {
  userId: mongoose.Types.ObjectId;
  chatId?: string;
  source?: string;
  destination: string;
  start_date: Date;
  endDate: Date;
  budget: number;
  baseCurrency: string;
  travelers: number;
  travelStyle: string;
  status: 'planning' | 'booked' | 'completed' | 'failed';
  shareToken?: string;
  isShared?: boolean;
  selectedHotel?: ISelectedHotel;
  notes?: string;
  weatherSummary?: Record<string, any>;
  routeSummary?: Record<string, any>;
  eventsSummary?: any[];
  budgetBreakdown?: Record<string, any>;
  budgetOptimizations?: any[];
  easyGuideSummary?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const TripSchema: Schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    chatId: { type: String, required: false },
    source: { type: String, default: '' },
    destination: { type: String, required: true },
    start_date: { type: Date, required: true },
    endDate: { type: Date, required: true },
    budget: { type: Number, required: true },
    baseCurrency: { type: String, default: 'INR' },
    travelers: { type: Number, required: true, default: 1 },
    travelStyle: { type: String, default: 'balanced' },
    status: {
      type: String,
      enum: ['planning', 'booked', 'completed', 'failed'],
      default: 'planning',
    },
    shareToken: { type: String, sparse: true, unique: true },
    isShared: { type: Boolean, default: false },
    selectedHotel: {
      type: {
        id: String,
        name: String,
        price: Number,
        rating: Number,
        location: String,
        image: String,
        amenities: [String],
      },
      required: false,
    },
    notes: { type: String, default: '' },
    weatherSummary: { type: Schema.Types.Mixed, required: false },
    routeSummary: { type: Schema.Types.Mixed, required: false },
    eventsSummary: { type: [Schema.Types.Mixed], default: [] },
    budgetBreakdown: { type: Schema.Types.Mixed, required: false },
    budgetOptimizations: { type: [Schema.Types.Mixed], default: [] },
    easyGuideSummary: { type: [String], default: [] },
  },
  {
    timestamps: true,
  }
);

TripSchema.index({ userId: 1, createdAt: -1 });
TripSchema.index({ userId: 1, status: 1 });

export const TripModel = mongoose.model<ITrip>('Trip', TripSchema);
