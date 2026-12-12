import { google } from 'googleapis';
import { UserModel } from '../database/models/user.model.js';
import { ItineraryModel } from '../database/models/itinerary.model.js';
import { TripModel } from '../database/models/trip.model.js';

export class GoogleCalendarService {
  /**
   * Syncs a trip's pre-trip travel reminder + daily itinerary events to Google Calendar with automatic reminders.
   */
  public static async createTripEvents(userId: string, tripId: string) {
    const user = await UserModel.findById(userId).select('+googleAccessToken +googleRefreshToken');

    if (!user || !user.googleAccessToken) {
      throw new Error('User not found or not connected to Google Calendar');
    }

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/api/auth/google/callback'
    );

    oauth2Client.setCredentials({
      access_token: user.googleAccessToken,
      refresh_token: user.googleRefreshToken || null,
    });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    const [trip, itineraryDays] = await Promise.all([
      TripModel.findById(tripId),
      ItineraryModel.find({ tripId }).sort({ dayNumber: 1 }),
    ]);

    if (!itineraryDays || itineraryDays.length === 0) {
      throw new Error('Itinerary not found for this trip');
    }

    const createdEventIds: string[] = [];
    const destination = trip?.destination || 'Trip';

    // 1. Pre-trip Travel & Packing Reminder (1 day before departure)
    if (trip?.start_date) {
      const reminderStart = new Date(trip.start_date.getTime() - 24 * 60 * 60 * 1000);
      reminderStart.setHours(9, 0, 0, 0);
      const reminderEnd = new Date(reminderStart.getTime() + 60 * 60 * 1000);

      try {
        const preRes = await calendar.events.insert({
          calendarId: 'primary',
          requestBody: {
            summary: `🧳 Travel Reminder: ${destination} departs tomorrow!`,
            description: `Check-in online, review tickets & packing list for your BhramanAI trip from ${trip.source || 'Home'} to ${destination}.`,
            start: { dateTime: reminderStart.toISOString() },
            end: { dateTime: reminderEnd.toISOString() },
            reminders: {
              useDefault: false,
              overrides: [
                { method: 'email', minutes: 120 },
                { method: 'popup', minutes: 30 },
              ],
            },
          } as any,
        });
        if (preRes.data?.id) createdEventIds.push(preRes.data.id);
      } catch (err: any) {
        console.warn('Failed to create pre-trip reminder:', err.message);
      }
    }

    // 2. Daily Itinerary Events with Automatic Travel Reminders
    for (const day of itineraryDays) {
      const descriptionLines = day.activities.map(
        (act) =>
          `🕒 ${act.time} - ${act.title}\n📍 ${act.location || 'N/A'}\n📝 ${act.description || ''}\n`
      );

      const event = {
        summary: `Day ${day.dayNumber}: ${destination} — BhramanAI`,
        description: descriptionLines.join('\n'),
        start: {
          date: day.date.toISOString().split('T')[0],
        },
        end: {
          date: new Date(day.date.getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        },
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'email', minutes: 720 }, // 12h before day starts
            { method: 'popup', minutes: 60 }, // 1h popup reminder
          ],
        },
      };

      try {
        const response = await calendar.events.insert({
          calendarId: 'primary',
          requestBody: event as any,
        });

        if (response.data?.id) {
          createdEventIds.push(response.data.id);
        }
      } catch (error: any) {
        console.error(`❌ Failed to create calendar event for day ${day.dayNumber}:`, error.message);
      }
    }

    return createdEventIds;
  }

  /**
   * Generates a universal RFC-5545 .ics calendar file with automatic VALARM reminders for any calendar app.
   */
  public static generateIcsCalendar(trip: any, itineraryDays: any[]): string {
    const escapeIcs = (str: string) =>
      String(str || '')
        .replace(/\\/g, '\\\\')
        .replace(/\n/g, '\\n')
        .replace(/,/g, '\\,')
        .replace(/;/g, '\\;');

    const formatYmd = (date: Date) =>
      date.toISOString().split('T')[0]!.replace(/-/g, '');

    const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//BhramanAI//Smart Travel Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
    ];

    // Pre-trip departure reminder
    if (trip?.start_date) {
      const start = new Date(trip.start_date);
      const reminderDay = new Date(start.getTime() - 24 * 60 * 60 * 1000);
      lines.push(
        'BEGIN:VEVENT',
        `UID:bhramanai-reminder-${trip._id}@bhramanai.app`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${formatYmd(reminderDay)}`,
        `DTEND;VALUE=DATE:${formatYmd(start)}`,
        `SUMMARY:${escapeIcs(`Travel Reminder: ${trip.destination} departs tomorrow`)}`,
        `DESCRIPTION:${escapeIcs(`Prepare bags, boarding passes, and hotel check-in details for ${trip.destination}.`)}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT12H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcs(`Your trip to ${trip.destination} starts tomorrow!`)}`,
        'END:VALARM',
        'END:VEVENT'
      );
    }

    for (const day of itineraryDays) {
      const start = new Date(day.date);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      const desc = (day.activities || [])
        .map((a: any) => `${a.time} - ${a.title}${a.location ? ` (${a.location})` : ''}`)
        .join('\n');

      lines.push(
        'BEGIN:VEVENT',
        `UID:bhramanai-day${day.dayNumber}-${trip._id}@bhramanai.app`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${formatYmd(start)}`,
        `DTEND;VALUE=DATE:${formatYmd(end)}`,
        `SUMMARY:${escapeIcs(`Day ${day.dayNumber}: ${trip.destination} — BhramanAI`)}`,
        `DESCRIPTION:${escapeIcs(desc)}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT1H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcs(`Upcoming Day ${day.dayNumber} activities in ${trip.destination}`)}`,
        'END:VALARM',
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
}
