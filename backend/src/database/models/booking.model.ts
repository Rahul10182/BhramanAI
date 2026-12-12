import mongoose, { Schema, Document } from 'mongoose';
import crypto from 'crypto';

export type BookingType = 'flight' | 'hotel' | 'activity' | 'food' | 'transport';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface IBooking extends Document {
  userId: mongoose.Types.ObjectId;
  tripId?: mongoose.Types.ObjectId;
  type: BookingType;
  title: string;
  details: string;
  date: string;
  time: string;
  status: BookingStatus;
  price: number;
  currency: string;
  bookingRef: string;
  image?: string;
  notes?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema: Schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tripId: { type: Schema.Types.ObjectId, ref: 'Trip', required: false, index: true },
    type: {
      type: String,
      enum: ['flight', 'hotel', 'activity', 'food', 'transport'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    details: { type: String, default: '' },
    date: { type: String, default: '' },
    time: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'completed', 'cancelled'],
      default: 'pending',
    },
    price: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    bookingRef: {
      type: String,
      default: () => `BH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    image: { type: String, default: '' },
    notes: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
  }
);

BookingSchema.index({ userId: 1, createdAt: -1 });
BookingSchema.index({ userId: 1, status: 1 });

export const BookingModel = mongoose.model<IBooking>('Booking', BookingSchema);
