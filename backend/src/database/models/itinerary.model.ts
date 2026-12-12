import mongoose, { Schema, Document } from 'mongoose';

export interface IActivity {
  time: string;
  title: string;
  description: string;
  location: string;
  category: string;
  estimatedCost: number;
  aiGenerated: boolean;
  completed?: boolean;
  notes?: string;
  bookingId?: mongoose.Types.ObjectId;
}

export interface IWeather {
  condition: string;
  tempHigh: number;
  tempLow: number;
  icon: string;
}

export interface IItinerary extends Document {
  tripId: mongoose.Types.ObjectId;
  dayNumber: number;
  date: Date;
  activities: IActivity[];
  weather?: IWeather;
  dailyBudget: number;
  createdAt: Date;
  updatedAt: Date;
}

const ItinerarySchema: Schema = new Schema(
  {
    tripId: { type: Schema.Types.ObjectId, ref: 'Trip', required: true, index: true },
    dayNumber: { type: Number, required: true },
    date: { type: Date, required: true },
    activities: [
      {
        time: { type: String, required: true },
        title: { type: String, required: true },
        description: { type: String, default: '' },
        location: { type: String, default: '' },
        category: { type: String, default: 'other' },
        estimatedCost: { type: Number, default: 0 },
        aiGenerated: { type: Boolean, default: true },
        completed: { type: Boolean, default: false },
        notes: { type: String, default: '' },
        bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: false },
      },
    ],
    weather: {
      type: {
        condition: { type: String },
        tempHigh: { type: Number },
        tempLow: { type: Number },
        icon: { type: String },
      },
      required: false,
    },
    dailyBudget: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

ItinerarySchema.index({ tripId: 1, dayNumber: 1 });

export const ItineraryModel = mongoose.model<IItinerary>('Itinerary', ItinerarySchema);
