import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema, loginSchema } from '../src/api/validators/auth.validator.js';
import { planTripSchema, updateTripSchema } from '../src/api/validators/trip.validator.js';
import { createBookingSchema, updateBookingSchema } from '../src/api/validators/booking.validator.js';
import { activitySchema, patchActivitySchema } from '../src/api/validators/itinerary.validator.js';

test('auth validators accept valid payloads and reject invalid ones', () => {
  const validReg = registerSchema.safeParse({
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    password: 'Password123',
    phone: '9876543210',
  });
  assert.equal(validReg.success, true);

  const shortPass = registerSchema.safeParse({
    name: 'Aarav',
    email: 'aarav@example.com',
    password: '123',
  });
  assert.equal(shortPass.success, false);

  const validLogin = loginSchema.safeParse({
    email: 'aarav@example.com',
    password: 'Password123',
  });
  assert.equal(validLogin.success, true);
});

test('trip validators enforce valid date range and positive budget', () => {
  const validTrip = planTripSchema.safeParse({
    destination: 'Goa, India',
    source: 'Delhi',
    start_date: '2026-12-20',
    endDate: '2026-12-25',
    budget: 50000,
    travelers: 2,
    travelStyle: 'adventure',
    baseCurrency: 'INR',
  });
  assert.equal(validTrip.success, true);

  const reversedDates = planTripSchema.safeParse({
    destination: 'Goa',
    start_date: '2026-12-25',
    endDate: '2026-12-20',
    budget: 50000,
    travelers: 2,
  });
  assert.equal(reversedDates.success, false);

  const negativeBudget = planTripSchema.safeParse({
    destination: 'Goa',
    start_date: '2026-12-20',
    endDate: '2026-12-25',
    budget: -100,
    travelers: 2,
  });
  assert.equal(negativeBudget.success, false);

  const validUpdate = updateTripSchema.safeParse({
    status: 'booked',
    notes: 'Flights confirmed',
  });
  assert.equal(validUpdate.success, true);

  const invalidStatus = updateTripSchema.safeParse({
    status: 'confirmed',
  });
  assert.equal(invalidStatus.success, false);
});

test('booking validators validate types, statuses, and prices', () => {
  const validBooking = createBookingSchema.safeParse({
    type: 'hotel',
    title: 'Taj Holiday Village',
    details: 'North Goa',
    price: 12500,
    currency: 'INR',
    status: 'pending',
  });
  assert.equal(validBooking.success, true);

  const invalidType = createBookingSchema.safeParse({
    type: 'submarine',
    title: 'Deep Dive',
  });
  assert.equal(invalidType.success, false);

  const validPatch = updateBookingSchema.safeParse({
    status: 'confirmed',
    notes: 'Check-in 2 PM',
  });
  assert.equal(validPatch.success, true);
});

test('itinerary activity validators enforce categories and allow partial patches', () => {
  const validAct = activitySchema.safeParse({
    time: '09:30 AM',
    title: 'Fort Aguada Visit',
    category: 'attraction',
    estimatedCost: 500,
  });
  assert.equal(validAct.success, true);

  const invalidCategory = activitySchema.safeParse({
    time: '09:30 AM',
    title: 'Test',
    category: 'invalid_cat',
  });
  assert.equal(invalidCategory.success, false);

  const toggleCompleted = patchActivitySchema.safeParse({
    completed: true,
    notes: 'Bring sunscreen',
  });
  assert.equal(toggleCompleted.success, true);
});
