import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { EventEmitter } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-secret-for-ci';
process.env.GOOGLE_API_KEY = process.env.GOOGLE_API_KEY || 'test-google-key';

const { UserModel } = await import('../src/database/models/user.model.js');
const { TripModel } = await import('../src/database/models/trip.model.js');
const { ItineraryModel } = await import('../src/database/models/itinerary.model.js');
const { BookingModel } = await import('../src/database/models/booking.model.js');
const { ConversationModel } = await import('../src/database/models/conversation.model.js');
const { ConversationRepository } = await import('../src/database/repositories/conversation.repository.js');
const { RecommendationService } = await import('../src/services/recommendation.service.js');
const { SseService } = await import('../src/services/sse.service.js');
const { TripService } = await import('../src/services/trip.service.js');
const { GoogleCalendarService } = await import('../src/services/google-calendar.service.js');
const { personalizationAgent } = await import('../src/langgraph/agents/personalization.agent.js');

const { register, getCurrentUser } = await import('../src/api/controllers/auth.controller.js');
const { getProfile, updateProfile } = await import('../src/api/controllers/user.controller.js');
const {
  getTripById,
  updateTrip,
  deleteTrip,
  confirmTrip,
  shareTrip,
  getSharedTrip,
  unshareTrip,
  streamTripProgress,
} = await import('../src/api/controllers/trip.controller.js');
const {
  getTripItinerary,
  addActivity,
  patchActivity,
  replaceActivity,
  getAlternativeActivities,
} = await import('../src/api/controllers/itinerary.controller.js');
const {
  getUserBookings,
  createBooking,
  updateBooking,
  deleteBooking,
} = await import('../src/api/controllers/booking.controller.js');
const { applyRecommendations } = await import('../src/api/controllers/recommendation.controller.js');
const { handleChat } = await import('../src/api/controllers/chat.controller.js');
const { onboardingNode } = await import('../src/langgraph/nodes/onboarding.node.js');
const { chatGraph } = await import('../src/langgraph/graph/chat.graph.js');
const { updateProfileSchema } = await import('../src/api/validators/user.validator.js');

const createMockRes = () => {
  const events: string[] = [];
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    headersSent: false,
    body: undefined as any,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      this.headersSent = true;
      return this;
    },
    setHeader(key: string, val: string) {
      this.headers[key.toLowerCase()] = val;
    },
    writeHead(code: number, headers: Record<string, string>) {
      this.statusCode = code;
      Object.assign(this.headers, headers);
      this.headersSent = true;
    },
    write(chunk: string) {
      events.push(chunk);
      return true;
    },
    end() {
      return this;
    },
    flushHeaders() {},
    _sseChunks: events,
  };
  return res;
};

const createMockReq = (overrides: Record<string, any> = {}): any => {
  const emitter = new EventEmitter();
  return Object.assign(emitter, {
    params: {},
    query: {},
    body: {},
    headers: {},
    user: undefined,
    login(_user: any, cb: (err?: any) => void) {
      cb();
    },
    ...overrides,
  });
};

test('Auth register & getCurrentUser normalize user shape without leaking password', async (t) => {
  const uid = new mongoose.Types.ObjectId();
  t.mock.method(UserModel, 'findOne', async () => null);
  t.mock.method(UserModel, 'create', async (doc: any) => ({
    _id: uid,
    email: doc.email,
    name: doc.name,
    phone: doc.phone,
    password: doc.password,
    avatar: '',
    location: '',
    bio: '',
    travelStyle: '',
    languages: [],
  }));

  const req = createMockReq({
    body: {
      name: 'Ada Lovelace',
      email: 'ADA@EXAMPLE.COM',
      password: 'Password123',
      phone: '+91-9999999999',
    },
  });
  const res = createMockRes();
  await register(req, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.id, uid.toString());
  assert.equal(res.body.name, 'Ada Lovelace');
  assert.equal(res.body.email, 'ada@example.com');
  assert.equal(res.body.phone, '+91-9999999999');
  assert.equal('password' in res.body, false);

  const meReq = createMockReq({ user: { _id: uid, name: 'Ada', email: 'ada@example.com', password: 'secret' } });
  const meRes = createMockRes();
  getCurrentUser(meReq, meRes);
  assert.equal(meRes.statusCode, 200);
  assert.equal(meRes.body.user.id, uid.toString());
  assert.equal('password' in meRes.body.user, false);
});

test('User profile validator rejects empty/unsafe payloads and getProfile guards ObjectId', async (t) => {
  const emptyResult = updateProfileSchema.safeParse({ body: {} });
  assert.equal(emptyResult.success, false);

  const badAvatar = updateProfileSchema.safeParse({ body: { avatar: 'javascript:alert(1)' } });
  assert.equal(badAvatar.success, false);

  const goodResult = updateProfileSchema.safeParse({
    body: { name: 'Traveler One', languages: ['English', 'Hindi'], avatar: 'https://example.com/a.png' },
  });
  assert.equal(goodResult.success, true);

  const badReq = createMockReq({ params: { userId: 'not-an-id' } });
  const badRes = createMockRes();
  await getProfile(badReq, badRes);
  assert.equal(badRes.statusCode, 400);

  const uid = new mongoose.Types.ObjectId();
  let capturedSelect = '';
  t.mock.method(UserModel, 'findById', () => ({
    select(fields: string) {
      capturedSelect = fields;
      return {
        lean: async () => ({ _id: uid, name: 'Public User', location: 'Pune' }),
      };
    },
  }));
  const okReq = createMockReq({ params: { userId: uid.toString() } });
  const okRes = createMockRes();
  await getProfile(okReq, okRes);
  assert.equal(okRes.statusCode, 200);
  assert.equal(capturedSelect.includes('email'), false);
  assert.equal(capturedSelect.includes('name'), true);

  t.mock.method(UserModel, 'findByIdAndUpdate', () => ({
    select: async () => ({ _id: uid, name: 'Updated Name', travelStyle: 'budget' }),
  }));
  const updReq = createMockReq({
    user: { _id: uid },
    body: { name: 'Updated Name', travelStyle: 'budget', role: 'admin' },
  });
  const updRes = createMockRes();
  await updateProfile(updReq, updRes);
  assert.equal(updRes.statusCode, 200);
  assert.equal(updRes.body.user.name, 'Updated Name');
});

test('Trip ownership, mass-assignment protection, confirm -> booked, and cascade delete', async (t) => {
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const tripId = new mongoose.Types.ObjectId();

  t.mock.method(TripModel, 'findById', async () => ({
    _id: tripId,
    userId: ownerId,
    destination: 'Goa',
    status: 'completed',
  }));

  // Ownership check blocks wrong user
  const forbiddenReq = createMockReq({ params: { tripId: tripId.toString() }, user: { _id: otherId } });
  const forbiddenRes = createMockRes();
  await getTripById(forbiddenReq, forbiddenRes);
  assert.equal(forbiddenRes.statusCode, 403);

  // updateTrip strips disallowed fields like userId / _id
  let capturedUpdateSet: Record<string, any> = {};
  let capturedRawUpdate: Record<string, any> = {};
  t.mock.method(TripModel, 'findByIdAndUpdate', async (_id: any, update: any) => {
    capturedRawUpdate = update || {};
    capturedUpdateSet = update.$set || {};
    return { _id: tripId, userId: ownerId, status: update?.status || 'booked', ...capturedUpdateSet };
  });

  const updReq = createMockReq({
    params: { tripId: tripId.toString() },
    user: { _id: ownerId },
    body: { notes: 'Pack sunscreen', baseCurrency: 'USD', userId: otherId.toString(), _id: 'evil-override' },
  });
  const updRes = createMockRes();
  await updateTrip(updReq, updRes);
  assert.equal(updRes.statusCode, 200);
  assert.equal(capturedUpdateSet.notes, 'Pack sunscreen');
  assert.equal(capturedUpdateSet.baseCurrency, 'USD');
  assert.equal(capturedUpdateSet.userId, undefined);
  assert.equal(capturedUpdateSet._id, undefined);

  // confirmTrip sets status to 'booked' and confirms pending bookings
  let bookingsUpdatedFilter: any = null;
  t.mock.method(BookingModel, 'updateMany', async (filter: any) => {
    bookingsUpdatedFilter = filter;
    return { modifiedCount: 1 };
  });
  t.mock.method(GoogleCalendarService, 'createTripEvents', async () => ['evt-1']);
  const confirmReq = createMockReq({ params: { tripId: tripId.toString() }, user: { _id: ownerId } });
  const confirmRes = createMockRes();
  await confirmTrip(confirmReq, confirmRes);
  assert.equal(confirmRes.statusCode, 200);
  assert.equal(capturedRawUpdate.status, 'booked');
  assert.equal(confirmRes.body.trip.status, 'booked');
  assert.deepEqual(bookingsUpdatedFilter, { tripId: tripId.toString(), userId: ownerId.toString(), status: 'pending' });

  // deleteTrip cascades across Trip, Itinerary, Booking, Conversation
  const deletedTargets: string[] = [];
  t.mock.method(TripModel, 'findByIdAndDelete', async () => {
    deletedTargets.push('trip');
    return { _id: tripId };
  });
  t.mock.method(ItineraryModel, 'deleteMany', async () => {
    deletedTargets.push('itinerary');
    return { deletedCount: 3 };
  });
  t.mock.method(BookingModel, 'deleteMany', async () => {
    deletedTargets.push('booking');
    return { deletedCount: 2 };
  });
  t.mock.method(ConversationModel, 'updateMany', async () => {
    deletedTargets.push('conversation');
    return { modifiedCount: 1 };
  });

  const delReq = createMockReq({ params: { tripId: tripId.toString() }, user: { _id: ownerId } });
  const delRes = createMockRes();
  await deleteTrip(delReq, delRes);
  assert.equal(delRes.statusCode, 200);
  assert.deepEqual(deletedTargets.sort(), ['booking', 'conversation', 'itinerary', 'trip']);
});

test('Trip share / public fetch / unshare and SSE ownership + immediate completion', async (t) => {
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const tripId = new mongoose.Types.ObjectId();
  const tripDoc: any = {
    _id: tripId,
    userId: ownerId,
    destination: 'Manali',
    status: 'completed',
    isShared: false,
    shareToken: undefined as string | undefined,
    async save() {
      return this;
    },
  };

  t.mock.method(TripModel, 'findById', (id?: string) => {
    if (id && id !== tripId.toString()) {
      return {
        lean: async () => null,
      } as any;
    }
    return Object.assign(Promise.resolve(tripDoc), {
      lean: async () => tripDoc,
    });
  });

  const shareReq = createMockReq({ params: { tripId: tripId.toString() }, user: { _id: ownerId } });
  const shareRes = createMockRes();
  await shareTrip(shareReq, shareRes);
  assert.equal(shareRes.statusCode, 200);
  assert.equal(tripDoc.isShared, true);
  assert.ok(typeof shareRes.body.shareToken === 'string' && shareRes.body.shareToken.length > 8);

  t.mock.method(TripModel, 'findOne', (q: any) => ({
    select: async () => (q.shareToken === tripDoc.shareToken && tripDoc.isShared ? tripDoc : null),
  }));
  t.mock.method(ItineraryModel, 'find', () => ({
    sort: () => ({
      select: async () => [{ dayNumber: 1, activities: [] }],
    }),
  }));

  const pubReq = createMockReq({ params: { shareToken: tripDoc.shareToken } });
  const pubRes = createMockRes();
  await getSharedTrip(pubReq, pubRes);
  assert.equal(pubRes.statusCode, 200);
  assert.equal(pubRes.body.trip.destination, 'Manali');

  const unshareReq = createMockReq({ params: { tripId: tripId.toString() }, user: { _id: ownerId } });
  const unshareRes = createMockRes();
  await unshareTrip(unshareReq, unshareRes);
  assert.equal(unshareRes.statusCode, 200);
  assert.equal(tripDoc.isShared, false);

  const afterUnshareRes = createMockRes();
  await getSharedTrip(pubReq, afterUnshareRes);
  assert.equal(afterUnshareRes.statusCode, 404);

  // SSE streamTripProgress rejects non-owner and immediately sends complete for finished trips
  const sseForbiddenReq = createMockReq({ params: { tripId: tripId.toString() }, user: { _id: otherId } });
  const sseForbiddenRes = createMockRes();
  await streamTripProgress(sseForbiddenReq, sseForbiddenRes);
  assert.equal(sseForbiddenRes.statusCode, 403);

  let emittedEvent = '';
  t.mock.method(SseService, 'addClient', (_id: string, _req: any, _res: any) => {});
  t.mock.method(SseService, 'sendEvent', (_id: string, event: string) => {
    emittedEvent = event;
  });
  const sseOkReq = createMockReq({ params: { tripId: tripId.toString() }, user: { _id: ownerId } });
  const sseOkRes = createMockRes();
  await streamTripProgress(sseOkReq, sseOkRes);
  assert.equal(emittedEvent, 'complete');
});

test('Itinerary ownership, addActivity, patchActivity, replaceActivity, and alternatives', async (t) => {
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const tripId = new mongoose.Types.ObjectId();
  const dayId = new mongoose.Types.ObjectId();

  t.mock.method(TripModel, 'findById', async () => ({
    _id: tripId,
    userId: ownerId,
    destination: 'Jaipur',
  }));

  // Non-owner blocked on getTripItinerary
  const badGetReq = createMockReq({ params: { tripId: tripId.toString() }, user: { _id: otherId } });
  const badGetRes = createMockRes();
  await getTripItinerary(badGetReq, badGetRes);
  assert.equal(badGetRes.statusCode, 403);

  const dayDoc: any = {
    _id: dayId,
    tripId,
    dayNumber: 1,
    dailyBudget: 1000,
    activities: [
      {
        time: '10:00 AM',
        title: 'Amber Fort',
        description: 'Historic fort',
        location: 'Jaipur',
        category: 'attraction',
        estimatedCost: 1000,
        aiGenerated: true,
        completed: false,
        notes: '',
      },
    ],
    markModified() {},
    async save() {
      return this;
    },
  };
  t.mock.method(ItineraryModel, 'findById', async () => dayDoc);

  // addActivity appends and recalculates dailyBudget
  const addReq = createMockReq({
    params: { dayId: dayId.toString() },
    user: { _id: ownerId },
    body: {
      time: '02:00 PM',
      title: 'Hawa Mahal',
      category: 'attraction',
      estimatedCost: 500,
    },
  });
  const addRes = createMockRes();
  await addActivity(addReq, addRes);
  assert.equal(addRes.statusCode, 201);
  assert.equal(dayDoc.activities.length, 2);
  assert.equal(dayDoc.dailyBudget, 1500);

  // patchActivity toggles completed & updates cost
  const patchReq = createMockReq({
    params: { dayId: dayId.toString(), activityIndex: '1' },
    user: { _id: ownerId },
    body: { completed: true, notes: 'Visited early', estimatedCost: 600 },
  });
  const patchRes = createMockRes();
  await patchActivity(patchReq, patchRes);
  assert.equal(patchRes.statusCode, 200);
  assert.equal(dayDoc.activities[1].completed, true);
  assert.equal(dayDoc.activities[1].notes, 'Visited early');
  assert.equal(dayDoc.dailyBudget, 1600);

  // replaceActivity updates slot and marks aiGenerated = false
  const repReq = createMockReq({
    params: { dayId: dayId.toString(), activityIndex: '0' },
    user: { _id: ownerId },
    body: { title: 'Nahargarh Fort', estimatedCost: 800, category: 'attraction' },
  });
  const repRes = createMockRes();
  await replaceActivity(repReq, repRes);
  assert.equal(repRes.statusCode, 200);
  assert.equal(dayDoc.activities[0].title, 'Nahargarh Fort');
  assert.equal(dayDoc.activities[0].aiGenerated, false);

  // getAlternativeActivities returns recommendations
  t.mock.method(RecommendationService, 'getRecommendations', async () => ({
    hotels: [],
    flights: [],
    activities: [
      { name: 'Jal Mahal', category: 'attraction', price: 200, description: 'Water palace' },
    ],
  }));
  const altReq = createMockReq({
    params: { dayId: dayId.toString(), activityIndex: '0' },
    user: { _id: ownerId },
  });
  const altRes = createMockRes();
  await getAlternativeActivities(altReq, altRes);
  assert.equal(altRes.statusCode, 200);
  assert.equal(altRes.body.alternatives.length, 1);
  assert.equal(altRes.body.alternatives[0].title, 'Jal Mahal');
});

test('Bookings CRUD & stats + applyRecommendations persistence', async (t) => {
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const tripId = new mongoose.Types.ObjectId();
  const bookingId = new mongoose.Types.ObjectId();

  t.mock.method(TripModel, 'findById', async () => ({
    _id: tripId,
    userId: ownerId,
    destination: 'Goa',
    baseCurrency: 'INR',
    selectedHotel: null,
    async save() {
      return this;
    },
  }));

  t.mock.method(BookingModel, 'create', async (doc: any) => ({ _id: bookingId, ...doc }));
  const createReq = createMockReq({
    user: { _id: ownerId },
    body: {
      tripId: tripId.toString(),
      type: 'hotel',
      title: 'Sea Breeze Resort',
      price: 4500,
      currency: 'INR',
      status: 'pending',
    },
  });
  const createRes = createMockRes();
  await createBooking(createReq, createRes);
  assert.equal(createRes.statusCode, 201);
  assert.equal(createRes.body.booking.title, 'Sea Breeze Resort');

  // getUserBookings pagination + stats
  t.mock.method(BookingModel, 'find', (filter: any) => {
    if (filter.userId && !filter.tripId && !filter.type && !filter.status) {
      return {
        populate: () => ({
          sort: () => ({
            skip: () => ({
              limit: () => ({
                lean: async () => [{ _id: bookingId, price: 4500, status: 'confirmed' }],
              }),
            }),
          }),
        }),
        select: () => ({
          lean: async () => [
            { price: 4500, status: 'confirmed' },
            { price: 1500, status: 'pending' },
            { price: 900, status: 'cancelled' },
          ],
        }),
      } as any;
    }
    return {
      populate: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              lean: async () => [{ _id: bookingId, price: 4500, status: 'confirmed' }],
            }),
          }),
        }),
      }),
    } as any;
  });
  t.mock.method(BookingModel, 'countDocuments', async () => 3);

  const listReq = createMockReq({ user: { _id: ownerId }, query: { page: '1', limit: '10' } });
  const listRes = createMockRes();
  await getUserBookings(listReq, listRes);
  assert.equal(listRes.statusCode, 200);
  assert.equal(listRes.body.stats.totalBookings, 3);
  assert.equal(listRes.body.stats.totalSpent, 6000);
  assert.equal(listRes.body.stats.confirmedCount, 1);

  // updateBooking & deleteBooking ownership enforcement
  const bookingDoc: any = {
    _id: bookingId,
    userId: ownerId,
    status: 'pending',
    async save() {
      return this;
    },
    async deleteOne() {
      return { deletedCount: 1 };
    },
  };
  t.mock.method(BookingModel, 'findById', async () => bookingDoc);
  t.mock.method(BookingModel, 'findByIdAndDelete', async () => bookingDoc);

  const otherUpdRes = createMockRes();
  await updateBooking(
    createMockReq({ params: { bookingId: bookingId.toString() }, user: { _id: otherId }, body: { status: 'confirmed' } }),
    otherUpdRes
  );
  assert.equal(otherUpdRes.statusCode, 403);

  const ownUpdRes = createMockRes();
  await updateBooking(
    createMockReq({ params: { bookingId: bookingId.toString() }, user: { _id: ownerId }, body: { status: 'confirmed' } }),
    ownUpdRes
  );
  assert.equal(ownUpdRes.statusCode, 200);
  assert.equal(bookingDoc.status, 'confirmed');

  const delBookingRes = createMockRes();
  await deleteBooking(createMockReq({ params: { bookingId: bookingId.toString() }, user: { _id: ownerId } }), delBookingRes);
  assert.equal(delBookingRes.statusCode, 200);

  // applyRecommendations saves selectedHotel & deduplicates existing bookings
  t.mock.method(BookingModel, 'findOne', async () => null);
  t.mock.method(ItineraryModel, 'find', () => ({
    sort: async () => [],
  }));
  const applyReq = createMockReq({
    params: { tripId: tripId.toString() },
    user: { _id: ownerId },
    body: {
      selectedHotel: { name: 'Taj Fort Aguada', price: 9500, rating: 4.8, location: 'Goa' },
      selectedActivities: [{ name: 'Dudhsagar Falls', price: 1200, category: 'attraction' }],
    },
  });
  const applyRes = createMockRes();
  await applyRecommendations(applyReq, applyRes);
  assert.equal(applyRes.statusCode, 200);
  assert.equal(applyRes.body.trip.selectedHotel.name, 'Taj Fort Aguada');
  assert.equal(applyRes.body.bookingsCreatedCount, 2);
});

test('onboardingNode merges non-null updates and chat date parser handles invalid dates', async (t) => {
  // onboardingNode preserves prior destination/start_date when LLM omits them
  t.mock.method(personalizationAgent, 'invoke', async () => ({
    intent: 'trip_planning',
    extractedData: {
      destination: null,
      start_date: null,
      endDate: null,
      travelerCount: 3,
      totalBudget: null,
      travelStyle: 'relaxed',
    },
    nextQuestion: 'Sounds fun! Ready to plan?',
    isComplete: true,
  }));

  const stateUpdate = await onboardingNode({
    messages: [],
    tripContext: {
      source: 'Mumbai',
      destination: 'Udaipur',
      destinations: ['Udaipur'],
      start_date: '2026-12-20',
      endDate: '2026-12-24',
      travelerCount: 2,
      totalBudget: 35000,
    },
    weatherData: null,
    distanceData: null,
    eventsData: null,
    budgetAnalysis: null,
    easyGuide: '',
    itinerary: [],
    status: 'gathering_info',
    error: null,
  } as any);

  assert.equal(stateUpdate.tripContext.destination, 'Udaipur');
  assert.equal(stateUpdate.tripContext.start_date, '2026-12-20');
  assert.equal(stateUpdate.tripContext.totalBudget, 35000);
  assert.equal(stateUpdate.tripContext.travelerCount, 3);
  assert.equal(stateUpdate.isComplete, true);

  // handleChat handles malformed date strings from LLM gracefully without throwing RangeError
  const uid = new mongoose.Types.ObjectId();
  const tripId = new mongoose.Types.ObjectId();
  t.mock.method(ConversationRepository, 'findByChatId', async () => null);
  t.mock.method(ConversationRepository, 'findOrCreate', async () => ({
    chatId: 'chat-invalid-date',
    userId: uid,
    messages: [],
  }));
  t.mock.method(ConversationRepository, 'addMessage', async () => ({}));
  t.mock.method(ConversationRepository, 'updateStatus', async () => ({}));
  t.mock.method(ConversationRepository, 'updateExtractedData', async () => ({}));
  t.mock.method(chatGraph, 'invoke', async () => ({
    aiResponse: 'Creating your itinerary now!',
    isComplete: true,
    tripContext: {
      source: 'Delhi',
      destination: 'Rishikesh',
      destinations: ['Rishikesh'],
      start_date: 'next weekend',
      endDate: 'sometime next week',
      travelerCount: 2,
      budget: 20000,
    },
  }));
  let savedTripDates: { startDate?: Date; endDate?: Date } = {};
  t.mock.method(TripModel.prototype, 'save', async function (this: any) {
    savedTripDates = { startDate: this.start_date, endDate: this.endDate };
    this._id = tripId;
    return this;
  });
  t.mock.method(TripService, 'generateAITrip', async () => {});

  const chatReq = createMockReq({
    params: { chatId: 'chat-invalid-date' },
    user: { _id: uid },
    body: { messages: [{ role: 'user', content: 'Plan Rishikesh trip next weekend' }] },
  });
  const chatRes = createMockRes();
  await handleChat(chatReq, chatRes);

  assert.equal(chatRes.statusCode, 202);
  assert.equal(chatRes.body.status, 'planning_initiated');
  assert.ok(savedTripDates.startDate instanceof Date && !Number.isNaN(savedTripDates.startDate.getTime()));
  assert.ok(
    savedTripDates.endDate instanceof Date &&
      !Number.isNaN(savedTripDates.endDate.getTime()) &&
      savedTripDates.endDate.getTime() >= savedTripDates.startDate.getTime()
  );
});
