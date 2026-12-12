import { FlightMCPClient } from '../client/flight.client.js';
import { HotelMCPClient } from '../client/hotel.client.js';
import { WeatherMCPClient } from '../client/weather.client.js';
import { CurrencyMCPClient } from '../client/currency.client.js';
import { ActivityMCPClient } from '../client/activity.client.js';
import { DistanceTimeMCPClient } from '../client/distance-time.client.js';
import { EventMCPClient } from '../client/events.client.js';

class ServerRegistry {
  public flights: FlightMCPClient;
  public hotels: HotelMCPClient;
  public weather: WeatherMCPClient;
  public currency: CurrencyMCPClient;
  public activities: ActivityMCPClient;
  public distanceTime: DistanceTimeMCPClient;
  public events: EventMCPClient;

  constructor() {
    this.flights = new FlightMCPClient();
    this.hotels = new HotelMCPClient();
    this.weather = new WeatherMCPClient();
    this.currency = new CurrencyMCPClient();
    this.activities = new ActivityMCPClient();
    this.distanceTime = new DistanceTimeMCPClient();
    this.events = new EventMCPClient();
  }

  public async initializeAll(): Promise<void> {
    console.log('[MCP] Booting up BhramanAI tool servers...');

    const servers = [
      { name: 'flights', client: this.flights },
      { name: 'hotels', client: this.hotels },
      { name: 'weather', client: this.weather },
      { name: 'currency', client: this.currency },
      { name: 'activities', client: this.activities },
      { name: 'distanceTime', client: this.distanceTime },
      { name: 'events', client: this.events },
    ];

    const results = await Promise.allSettled(servers.map((s) => s.client.connect()));

    let connectedCount = 0;
    results.forEach((result, idx) => {
      const serverName = servers[idx]?.name || 'unknown';
      if (result.status === 'fulfilled') {
        connectedCount += 1;
      } else {
        console.warn(
          `⚠️ [MCP] ${serverName} MCP failed to connect (degraded fallback mode):`,
          result.reason?.message || result.reason
        );
      }
    });

    console.log(`[MCP] Connected ${connectedCount}/${servers.length} tool servers.`);
  }
}

export const serverRegistry = new ServerRegistry();
