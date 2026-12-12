import test from 'node:test';
import assert from 'node:assert/strict';
import { AgentsService } from '../src/services/agents.service.js';
import { GoogleCalendarService } from '../src/services/google-calendar.service.js';
import { TripService } from '../src/services/trip.service.js';
import {
  weatherAgentSchema,
  mapsAgentSchema,
  eventsAgentSchema,
  compareDestinationsSchema,
} from '../src/api/validators/agent.validator.js';

test('AgentsService.runWeatherAgent returns valid MCP envelope with forecast and packing tips', async () => {
  const env = await AgentsService.runWeatherAgent({
    destination: 'Goa',
    startDate: '2026-12-20',
    days: 3,
  });

  assert.equal(env.protocol, 'mcp-agent-v1');
  assert.equal(env.agent, 'weather');
  assert.equal(env.mcpServer, 'weather-mcp');
  assert.equal(env.data.daily.length, 3);
  assert.ok(env.data.packingTips.length > 0);
});

test('AgentsService.runMapsAgent returns distance, drive/train/flight times, and route steps', async () => {
  const env = await AgentsService.runMapsAgent({
    source: 'Mumbai',
    destination: 'Goa',
  });

  assert.equal(env.protocol, 'mcp-agent-v1');
  assert.equal(env.agent, 'maps');
  assert.ok(env.data.distanceKm > 0);
  assert.ok(env.data.drivingDuration.includes('h'));
  assert.ok(env.data.trainDurationEstimate.includes('h'));
  assert.ok(env.data.flightDurationEstimate.includes('h'));
  assert.ok(env.data.routeSteps.length >= 2);
});

test('AgentsService.runEventsAgent returns local events matching category filter', async () => {
  const env = await AgentsService.runEventsAgent({
    destination: 'Goa',
    startDate: '2026-12-20',
    endDate: '2026-12-24',
    category: 'concert',
  });

  assert.equal(env.protocol, 'mcp-agent-v1');
  assert.equal(env.agent, 'events');
  assert.ok(env.data.events.length > 0);
  assert.ok(env.data.events.every((e) => e.category === 'concert'));
});

test('AgentsService.runBudgetEstimatorAndOptimizer calculates fuel/public/flight & savings', () => {
  const env = AgentsService.runBudgetEstimatorAndOptimizer({
    source: 'Delhi',
    destination: 'Goa',
    distanceKm: 1850,
    totalDays: 5,
    travelers: 2,
    travelStyle: 'balanced',
    budget: 50000,
    currency: 'INR',
  });

  assert.equal(env.agent, 'budget');
  assert.ok(env.data.breakdown.travelOptions.fuel > 0);
  assert.ok(env.data.breakdown.travelOptions.publicTransport > 0);
  assert.ok(env.data.breakdown.travelOptions.flight > 0);
  assert.ok(env.data.optimizations.length > 0);
  assert.ok(env.data.totalPotentialSavings > 0);
});

test('AgentsService.runComparisonMode compares destinations and selects a winner', async () => {
  const result = await AgentsService.runComparisonMode({
    source: 'Bengaluru',
    destinations: ['Goa', 'Pondicherry'],
    startDate: '2026-12-20',
    endDate: '2026-12-24',
    travelers: 2,
    budget: 40000,
    currency: 'INR',
  });

  assert.equal(result.items.length, 2);
  assert.ok(result.winner === 'Goa' || result.winner === 'Pondicherry');
  assert.ok(result.winnerReason.length > 10);
  assert.ok(result.envelopes.length >= 8);
});

test('GoogleCalendarService.generateIcsCalendar outputs valid VCALENDAR with VALARM travel reminders', () => {
  const trip = {
    _id: 'trip123',
    destination: 'Goa',
    start_date: new Date('2026-12-20T00:00:00Z'),
  };
  const days = [
    {
      dayNumber: 1,
      date: new Date('2026-12-20T00:00:00Z'),
      activities: [{ time: '10:00 AM', title: 'Arrive in Goa', location: 'GOI Airport' }],
    },
  ];

  const ics = GoogleCalendarService.generateIcsCalendar(trip, days);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VALARM'));
  assert.ok(ics.includes('TRIGGER:-PT12H'));
  assert.ok(ics.includes('Day 1: Goa'));
  assert.ok(ics.includes('END:VCALENDAR'));
});

test('TripService.buildEasyGuide produces plain-language step-by-step summaries', () => {
  const guide = TripService.buildEasyGuide('Goa', [
    { dayNumber: 1, activities: [{ title: 'Flight Arrival' }, { title: 'Hotel Check-in' }] },
    { dayNumber: 2, activities: [{ title: 'Baga Beach' }, { title: 'Fort Aguada' }] },
  ]);

  assert.equal(guide.length, 2);
  assert.ok(guide[0]!.startsWith('Day 1: Travel & Arrival'));
  assert.ok(guide[1]!.startsWith('Day 2: Wrap-up & Departure'));
});

test('Agent validators accept valid inputs and reject invalid ones', () => {
  assert.equal(weatherAgentSchema.safeParse({ destination: 'Goa', days: 4 }).success, true);
  assert.equal(mapsAgentSchema.safeParse({ source: 'Delhi', destination: 'Jaipur' }).success, true);
  assert.equal(eventsAgentSchema.safeParse({ destination: 'Goa', category: 'festival' }).success, true);
  assert.equal(
    compareDestinationsSchema.safeParse({
      source: 'Delhi',
      destinations: ['Goa'],
      start_date: '2026-12-20',
      endDate: '2026-12-24',
      budget: 30000,
    }).success,
    false
  );
});
