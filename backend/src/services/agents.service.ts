import { serverRegistry } from '../mcp/registry/server.registry.js';
import { createMCPEnvelope, MCPAgentEnvelope } from '../mcp/protocol/mcp-envelope.js';

export interface DailyForecast {
  date: string;
  tempHigh: number;
  tempLow: number;
  precipitationMm: number;
  condition: string;
}

export interface WeatherAgentResult {
  destination: string;
  startDate: string;
  days: number;
  avgTempHigh: number;
  avgTempLow: number;
  rainyDays: number;
  overallCondition: string;
  packingTips: string[];
  daily: DailyForecast[];
}

export interface MapsAgentResult {
  source: string;
  destination: string;
  distanceKm: number;
  drivingDuration: string;
  trainDurationEstimate: string;
  flightDurationEstimate: string;
  recommendedMode: 'flight' | 'train' | 'drive';
  timezone: string;
  routeSteps: string[];
}

export interface LocalEventItem {
  id: string;
  title: string;
  category: 'concert' | 'festival' | 'sports' | 'cultural';
  date: string;
  venue: string;
  description: string;
  estimatedPrice: number;
  url?: string;
  source?: string;
}

export interface EventsAgentResult {
  destination: string;
  startDate: string;
  endDate: string;
  events: LocalEventItem[];
}

export interface BudgetBreakdown {
  currency: string;
  travelOptions: {
    fuel: number;
    publicTransport: number;
    flight: number;
  };
  recommendedTransportMode: 'flight' | 'publicTransport' | 'fuel';
  recommendedTransportCost: number;
  stayEstimate: number;
  foodEstimate: number;
  activitiesEstimate: number;
  totalEstimatedCost: number;
  perPersonCost: number;
}

export interface BudgetOptimizationTip {
  id: string;
  category: 'transport' | 'accommodation' | 'activities';
  title: string;
  description: string;
  currentCost: number;
  optimizedCost: number;
  savings: number;
  applyMode?: 'train' | 'fuel' | 'budget_stay';
}

export interface BudgetOptimizerResult {
  breakdown: BudgetBreakdown;
  optimizations: BudgetOptimizationTip[];
  totalPotentialSavings: number;
  withinBudget: boolean;
  budgetGap: number;
}

export interface DestinationComparisonItem {
  destination: string;
  weather: WeatherAgentResult;
  route: MapsAgentResult;
  events: LocalEventItem[];
  budget: BudgetBreakdown;
  score: number;
  pros: string[];
  cons: string[];
}

export interface ComparisonResult {
  source: string;
  startDate: string;
  endDate: string;
  travelers: number;
  budget: number;
  currency: string;
  winner: string;
  winnerReason: string;
  items: DestinationComparisonItem[];
  envelopes: MCPAgentEnvelope<unknown>[];
}

const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  delhi: { lat: 28.6139, lon: 77.209 },
  'new delhi': { lat: 28.6139, lon: 77.209 },
  mumbai: { lat: 19.076, lon: 72.8777 },
  goa: { lat: 15.2993, lon: 74.124 },
  panaji: { lat: 15.4909, lon: 73.8278 },
  pondicherry: { lat: 11.9416, lon: 79.8083 },
  puducherry: { lat: 11.9416, lon: 79.8083 },
  bengaluru: { lat: 12.9716, lon: 77.5946 },
  bangalore: { lat: 12.9716, lon: 77.5946 },
  jaipur: { lat: 26.9124, lon: 75.7873 },
  udaipur: { lat: 24.5854, lon: 73.7125 },
  kolkata: { lat: 22.5726, lon: 88.3639 },
  chennai: { lat: 13.0827, lon: 80.2707 },
  hyderabad: { lat: 17.385, lon: 78.4867 },
  kochi: { lat: 9.9312, lon: 76.2673 },
  manali: { lat: 32.2432, lon: 77.1892 },
  shimla: { lat: 31.1048, lon: 77.1734 },
  varanasi: { lat: 25.3176, lon: 82.9739 },
  paris: { lat: 48.8566, lon: 2.3522 },
  london: { lat: 51.5072, lon: -0.1276 },
  tokyo: { lat: 35.6762, lon: 139.6503 },
  bali: { lat: -8.3405, lon: 115.092 },
  dubai: { lat: 25.2048, lon: 55.2708 },
  singapore: { lat: 1.3521, lon: 103.8198 },
  'new york': { lat: 40.7128, lon: -74.006 },
  kanpur: { lat: 26.4499, lon: 80.3319 },
  lucknow: { lat: 26.8467, lon: 80.9462 },
  prayagraj: { lat: 25.4358, lon: 81.8463 },
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatHoursMinutes(totalMinutes: number): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = Math.round(totalMinutes % 60);
  return `${hrs}h ${mins}m`;
}

function classifyWeatherCondition(tempHigh: number, precip: number): string {
  if (precip >= 5) return 'Rainy';
  if (precip > 0.5) return 'Light Showers';
  if (tempHigh >= 34) return 'Hot & Sunny';
  if (tempHigh <= 14) return 'Cool & Crisp';
  return 'Sunny & Pleasant';
}

function buildPackingTips(avgHigh: number, avgLow: number, rainyDays: number): string[] {
  const tips: string[] = [];
  if (rainyDays > 0) tips.push('Pack a compact umbrella or waterproof jacket');
  if (avgHigh >= 30) tips.push('Carry breathable cottons, sunglasses, and SPF 50 sunscreen');
  if (avgLow <= 15) tips.push('Bring warm layers or a light jacket for evenings');
  if (tips.length === 0) tips.push('Comfortable walking shoes and light daywear');
  tips.push('Keep a reusable water bottle and portable power bank');
  return tips;
}

function extractMcpText(res: any): string {
  const content = res?.content;
  if (!Array.isArray(content)) return '';
  return content.map((c: any) => c.text || '').join('\n');
}

function parseForecastText(text: string): DailyForecast[] {
  const lines = text.split('\n').filter((l) => l.includes('Date:'));
  const days: DailyForecast[] = [];
  for (const line of lines) {
    const dateMatch = line.match(/Date:\s*([^|]+)/);
    const maxMatch = line.match(/Max Temp:\s*([-\d.]+)/);
    const minMatch = line.match(/Min Temp:\s*([-\d.]+)/);
    const precipMatch = line.match(/Precip:\s*([-\d.]+)/);
    if (dateMatch && maxMatch && minMatch) {
      const tempHigh = Number(maxMatch[1]);
      const tempLow = Number(minMatch[1]);
      const precipitationMm = precipMatch ? Number(precipMatch[1]) : 0;
      days.push({
        date: dateMatch[1]!.trim(),
        tempHigh,
        tempLow,
        precipitationMm,
        condition: classifyWeatherCondition(tempHigh, precipitationMm),
      });
    }
  }
  return days;
}

async function resolveCityCoords(place: string): Promise<{ lat: number; lon: number } | null> {
  const key = place.split(',')[0]!.trim().toLowerCase();
  if (CITY_COORDS[key]) return CITY_COORDS[key]!;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data: any = await res.json();
      if (data?.results?.[0]) {
        return { lat: data.results[0].latitude, lon: data.results[0].longitude };
      }
    }
  } catch {
    // offline or geocoding timeout
  }
  return null;
}

export class AgentsService {
  /**
   * 1. Weather Agent (weather-mcp + Open-Meteo fallback)
   */
  public static async runWeatherAgent(params: {
    destination: string;
    startDate?: string | undefined;
    days?: number | undefined;
  }): Promise<MCPAgentEnvelope<WeatherAgentResult>> {
    const destination = params.destination.trim();
    const startDate = params.startDate
      ? new Date(params.startDate).toISOString().split('T')[0]!
      : new Date().toISOString().split('T')[0]!;
    const days = Math.min(14, Math.max(1, Number(params.days) || 4));

    let daily: DailyForecast[] = [];
    let status: 'ok' | 'fallback' = 'ok';

    try {
      const mcpResult = await serverRegistry.weather.getForecast(destination, startDate, days);
      const text = extractMcpText(mcpResult);
      daily = parseForecastText(text);
    } catch {
      // MCP failed; try direct Open-Meteo HTTP fallback
    }

    if (daily.length === 0) {
      status = 'fallback';
      try {
        const coords = await resolveCityCoords(destination);
        if (coords) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 4000);
          const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=${days}`;
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          if (res.ok) {
            const data: any = await res.json();
            if (data?.daily?.time) {
              daily = data.daily.time.map((t: string, i: number) => {
                const tempHigh = Math.round(data.daily.temperature_2m_max[i]);
                const tempLow = Math.round(data.daily.temperature_2m_min[i]);
                const precipitationMm = Number(data.daily.precipitation_sum[i] || 0);
                return {
                  date: t,
                  tempHigh,
                  tempLow,
                  precipitationMm,
                  condition: classifyWeatherCondition(tempHigh, precipitationMm),
                };
              });
              status = 'ok';
            }
          }
        }
      } catch {
        // Offline deterministic seasonal fallback below
      }
    }

    if (daily.length === 0) {
      status = 'fallback';
      const baseDate = new Date(startDate);
      const isHill = /manali|shimla|leh|darjeeling|munnar|ooty|swiss|switzerland/i.test(destination);
      const baseHigh = isHill ? 18 : 29;
      const baseLow = isHill ? 8 : 21;
      daily = Array.from({ length: days }, (_, idx) => {
        const d = new Date(baseDate.getTime() + idx * 86400000);
        const tempHigh = baseHigh + (idx % 2);
        const tempLow = baseLow + (idx % 2);
        return {
          date: d.toISOString().split('T')[0]!,
          tempHigh,
          tempLow,
          precipitationMm: idx % 4 === 2 ? 2.1 : 0,
          condition: classifyWeatherCondition(tempHigh, idx % 4 === 2 ? 2.1 : 0),
        };
      });
    }

    const avgTempHigh = Math.round(daily.reduce((s, d) => s + d.tempHigh, 0) / daily.length);
    const avgTempLow = Math.round(daily.reduce((s, d) => s + d.tempLow, 0) / daily.length);
    const rainyDays = daily.filter((d) => d.precipitationMm >= 1).length;
    const overallCondition =
      rainyDays > daily.length / 2
        ? 'Showers Expected'
        : daily[0]?.condition || 'Pleasant';
    const packingTips = buildPackingTips(avgTempHigh, avgTempLow, rainyDays);

    return createMCPEnvelope({
      agent: 'weather',
      mcpServer: 'weather-mcp',
      toolName: 'get_weather_forecast',
      status,
      summary: `${destination}: ${overallCondition}, ${avgTempLow}°C–${avgTempHigh}°C across ${daily.length} day(s).`,
      data: {
        destination,
        startDate,
        days: daily.length,
        avgTempHigh,
        avgTempLow,
        rainyDays,
        overallCondition,
        packingTips,
        daily,
      },
    });
  }

  /**
   * 2. Maps & Routing Agent (distance-time-mcp + geocoding/haversine fallback)
   */
  public static async runMapsAgent(params: {
    source: string;
    destination: string;
  }): Promise<MCPAgentEnvelope<MapsAgentResult>> {
    const source = (params.source || 'Delhi').trim();
    const destination = params.destination.trim();

    let distanceKm = 0;
    let drivingDuration = '';
    let timezone = 'Asia/Kolkata';
    let status: 'ok' | 'fallback' = 'ok';

    try {
      const [routeRes, tzRes] = await Promise.allSettled([
        serverRegistry.distanceTime.getRoutingDistanceAndTime(source, destination),
        serverRegistry.distanceTime.getTimeAndTimezone(destination.split(',')[0]!.trim()),
      ]);

      if (routeRes.status === 'fulfilled') {
        const text = extractMcpText(routeRes.value);
        const parsed = JSON.parse(text);
        if (parsed?.drivingDistanceKm) {
          distanceKm = Number(parsed.drivingDistanceKm);
          drivingDuration = String(parsed.estimatedDrivingTime || '');
        }
      }
      if (tzRes.status === 'fulfilled') {
        const tzText = extractMcpText(tzRes.value);
        const tzMatch = tzText.match(/Timezone:\s*([^\n|]+)/i);
        if (tzMatch) timezone = tzMatch[1]!.trim();
      }
    } catch {
      // Fallback below
    }

    if (!distanceKm) {
      status = 'fallback';
      const [c1, c2] = await Promise.all([
        resolveCityCoords(source),
        resolveCityCoords(destination),
      ]);
      if (c1 && c2) {
        const airKm = haversineKm(c1.lat, c1.lon, c2.lat, c2.lon);
        distanceKm = Math.max(25, Math.round(airKm * 1.22));
      } else {
        // Deterministic distance fallback based on city pair hash
        const hash = (source + destination)
          .split('')
          .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        distanceKm = 320 + (hash % 1400);
      }
      drivingDuration = formatHoursMinutes((distanceKm / 58) * 60);
    }

    const trainDurationEstimate = formatHoursMinutes((distanceKm / 72) * 60);
    const flightMinutes = Math.round((distanceKm / 720) * 60 + 95); // includes airport buffer
    const flightDurationEstimate = formatHoursMinutes(flightMinutes);

    const recommendedMode: 'flight' | 'train' | 'drive' =
      distanceKm > 750 ? 'flight' : distanceKm > 250 ? 'train' : 'drive';

    const routeSteps = [
      `Depart from ${source}`,
      recommendedMode === 'flight'
        ? `Fly from nearest major airport to ${destination} (${flightDurationEstimate} door-to-door)`
        : recommendedMode === 'train'
        ? `Take express rail / highway corridor (${trainDurationEstimate} by train, ${drivingDuration} by road)`
        : `Scenic road drive along national highway (${distanceKm} km, ~${drivingDuration})`,
      `Arrive in ${destination} (${timezone}) and check in`,
    ];

    return createMCPEnvelope({
      agent: 'maps',
      mcpServer: 'distance-time-mcp',
      toolName: 'calculate_routing_distance_and_time',
      status,
      summary: `${source} → ${destination}: ${distanceKm} km (${drivingDuration} drive · ${flightDurationEstimate} flight).`,
      data: {
        source,
        destination,
        distanceKm,
        drivingDuration,
        trainDurationEstimate,
        flightDurationEstimate,
        recommendedMode,
        timezone,
        routeSteps,
      },
    });
  }

  /**
   * 3. Events Agent (events-mcp)
   */
  public static async runEventsAgent(params: {
    destination: string;
    startDate?: string | undefined;
    endDate?: string | undefined;
    category?: 'all' | 'concert' | 'festival' | 'sports' | 'cultural' | undefined;
  }): Promise<MCPAgentEnvelope<EventsAgentResult>> {
    const destination = params.destination.trim();
    const startDate = params.startDate
      ? new Date(params.startDate).toISOString().split('T')[0]!
      : new Date().toISOString().split('T')[0]!;
    const endDate = params.endDate
      ? new Date(params.endDate).toISOString().split('T')[0]!
      : new Date(new Date(startDate).getTime() + 3 * 86400000).toISOString().split('T')[0]!;
    const category = params.category || 'all';

    let events: LocalEventItem[] = [];
    let status: 'ok' | 'fallback' = 'ok';

    try {
      const mcpResult = await serverRegistry.events.searchEvents(
        destination,
        startDate,
        endDate,
        category
      );
      const text = extractMcpText(mcpResult);
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed?.events)) {
        events = parsed.events;
      }
    } catch {
      status = 'fallback';
    }

    if (events.length === 0) {
      status = 'fallback';
      const fallbackAll: LocalEventItem[] = [
        {
          id: 'evt-fb-1',
          title: `${destination} Live Music & Cultural Night`,
          category: 'concert',
          date: startDate,
          venue: `Central Amphitheatre, ${destination}`,
          description: `Evening concerts, live acoustic sets, and local performers in ${destination}.`,
          estimatedPrice: 1200,
          source: 'curated',
        },
        {
          id: 'evt-fb-2',
          title: `${destination} Street Food & Crafts Festival`,
          category: 'festival',
          date: endDate,
          venue: `Heritage Market Square, ${destination}`,
          description: `Open-air festival featuring regional cuisine, music, and local artisans.`,
          estimatedPrice: 500,
          source: 'curated',
        },
        {
          id: 'evt-fb-3',
          title: `${destination} Regional Sports Match`,
          category: 'sports',
          date: startDate,
          venue: `${destination} City Stadium`,
          description: `Local league sporting event and lively stadium experience.`,
          estimatedPrice: 900,
          source: 'curated',
        },
      ];
      events = category === 'all' ? fallbackAll : fallbackAll.filter((e) => e.category === category);
    }

    return createMCPEnvelope({
      agent: 'events',
      mcpServer: 'events-mcp',
      toolName: 'search_local_events',
      status,
      summary: `Found ${events.length} local event(s) in ${destination} between ${startDate} and ${endDate}.`,
      data: {
        destination,
        startDate,
        endDate,
        events,
      },
    });
  }

  /**
   * 4. Basic Budget Estimator + AI Budget Optimizer
   */
  public static runBudgetEstimatorAndOptimizer(params: {
    source: string;
    destination: string;
    distanceKm: number;
    totalDays: number;
    travelers: number;
    travelStyle?: string | undefined;
    budget?: number | undefined;
    currency?: string | undefined;
    selectedHotelPricePerNight?: number | undefined;
  }): MCPAgentEnvelope<BudgetOptimizerResult> {
    const distanceKm = Math.max(40, params.distanceKm || 500);
    const totalDays = Math.max(1, params.totalDays || 4);
    const travelers = Math.max(1, params.travelers || 1);
    const currency = (params.currency || 'INR').toUpperCase();
    const style = (params.travelStyle || 'balanced').toLowerCase();

    // Currency multiplier relative to INR
    const fx = currency === 'USD' ? 1 / 84 : currency === 'EUR' ? 1 / 91 : currency === 'GBP' ? 1 / 106 : 1;
    const roundMoney = (inr: number) => Math.max(1, Math.round(inr * fx));

    // Rough round-trip travel estimates
    const carsNeeded = Math.ceil(travelers / 4);
    const fuelInr = Math.round(distanceKm * 2 * 9.5 * carsNeeded + distanceKm * 1.4 * carsNeeded); // fuel + tolls
    const publicTransportInr = Math.round((450 + distanceKm * 1.75) * 2 * travelers); // express train / AC bus
    const flightInr = Math.round((2800 + distanceKm * 3.8) * 2 * travelers); // round-trip airfare

    const styleMultiplier = style.includes('luxury') ? 2.1 : style.includes('budget') ? 0.65 : 1.0;
    const nights = Math.max(1, totalDays - 1);
    const rooms = Math.ceil(travelers / 2);
    const nightlyRateInr = params.selectedHotelPricePerNight
      ? params.selectedHotelPricePerNight / fx
      : 3800 * styleMultiplier;

    const stayInr = Math.round(nightlyRateInr * nights * rooms);
    const foodInr = Math.round(1200 * styleMultiplier * totalDays * travelers);
    const activitiesInr = Math.round(1100 * styleMultiplier * totalDays * travelers);

    const recommendedTransportMode: 'flight' | 'publicTransport' | 'fuel' =
      distanceKm > 750 ? 'flight' : distanceKm > 250 ? 'publicTransport' : 'fuel';

    const recommendedTransportInr =
      recommendedTransportMode === 'flight'
        ? flightInr
        : recommendedTransportMode === 'publicTransport'
        ? publicTransportInr
        : fuelInr;

    const totalInr = recommendedTransportInr + stayInr + foodInr + activitiesInr;

    const breakdown: BudgetBreakdown = {
      currency,
      travelOptions: {
        fuel: roundMoney(fuelInr),
        publicTransport: roundMoney(publicTransportInr),
        flight: roundMoney(flightInr),
      },
      recommendedTransportMode,
      recommendedTransportCost: roundMoney(recommendedTransportInr),
      stayEstimate: roundMoney(stayInr),
      foodEstimate: roundMoney(foodInr),
      activitiesEstimate: roundMoney(activitiesInr),
      totalEstimatedCost: roundMoney(totalInr),
      perPersonCost: roundMoney(totalInr / travelers),
    };

    const optimizations: BudgetOptimizationTip[] = [];

    if (flightInr > publicTransportInr) {
      const flightCost = roundMoney(flightInr);
      const trainCost = roundMoney(publicTransportInr);
      if (flightCost - trainCost > 0) {
        optimizations.push({
          id: 'opt-train',
          category: 'transport',
          title: 'Switch Flights to Overnight Express Train / AC Bus',
          description: `Taking public rail/bus instead of flying between ${params.source} and ${params.destination} cuts travel costs substantially while saving a hotel night if overnight.`,
          currentCost: flightCost,
          optimizedCost: trainCost,
          savings: flightCost - trainCost,
          applyMode: 'train',
        });
      }
    }

    if (fuelInr < publicTransportInr && travelers >= 3) {
      const pubCost = roundMoney(publicTransportInr);
      const driveCost = roundMoney(fuelInr);
      optimizations.push({
        id: 'opt-carpool',
        category: 'transport',
        title: 'Group Road Trip / Carpool Fuel Split',
        description: `For ${travelers} travelers, driving and splitting fuel & tolls is cheaper than individual tickets.`,
        currentCost: pubCost,
        optimizedCost: driveCost,
        savings: pubCost - driveCost,
        applyMode: 'fuel',
      });
    }

    const budgetStayInr = Math.round(stayInr * 0.62);
    if (stayInr - budgetStayInr > 0) {
      const currStay = roundMoney(stayInr);
      const optStay = roundMoney(budgetStayInr);
      optimizations.push({
        id: 'opt-hotel-deal',
        category: 'accommodation',
        title: 'Switch to Curated Boutique Guesthouses & Early-Bird Deals',
        description: `Selecting top-rated boutique stays or homestays instead of full-service resorts saves ~38% on ${nights} night(s).`,
        currentCost: currStay,
        optimizedCost: optStay,
        savings: currStay - optStay,
        applyMode: 'budget_stay',
      });
    }

    const optAct = roundMoney(Math.round(activitiesInr * 0.78));
    if (breakdown.activitiesEstimate - optAct > 0) {
      optimizations.push({
        id: 'opt-combo-pass',
        category: 'activities',
        title: 'Bundle City Explorer Pass & Free Walking Tours',
        description: 'Combine museum/attraction passes and free heritage walks in local neighborhoods.',
        currentCost: breakdown.activitiesEstimate,
        optimizedCost: optAct,
        savings: breakdown.activitiesEstimate - optAct,
      });
    }

    const totalPotentialSavings = optimizations.reduce((s, o) => s + o.savings, 0);
    const targetBudget = params.budget ? Number(params.budget) : breakdown.totalEstimatedCost;
    const withinBudget = breakdown.totalEstimatedCost <= targetBudget;
    const budgetGap = Math.max(0, breakdown.totalEstimatedCost - targetBudget);

    return createMCPEnvelope({
      agent: 'budget',
      mcpServer: 'currency-mcp',
      toolName: 'estimate_and_optimize_budget',
      status: 'ok',
      summary: `Estimated total ${currency} ${breakdown.totalEstimatedCost.toLocaleString()} (${optimizations.length} savings ideas up to ${currency} ${totalPotentialSavings.toLocaleString()}).`,
      data: {
        breakdown,
        optimizations,
        totalPotentialSavings,
        withinBudget,
        budgetGap,
      },
    });
  }

  /**
   * 5. Destination Comparison Mode (Weather + Maps + Events + Budget across 2-3 cities)
   */
  public static async runComparisonMode(params: {
    source: string;
    destinations: string[];
    startDate: string;
    endDate: string;
    travelers: number;
    budget: number;
    currency?: string;
  }): Promise<ComparisonResult> {
    const start = new Date(params.startDate);
    const end = new Date(params.endDate);
    const totalDays = Math.min(14, Math.max(1, Math.ceil(Math.abs(end.getTime() - start.getTime()) / 86400000) + 1));
    const currency = (params.currency || 'INR').toUpperCase();

    const envelopes: MCPAgentEnvelope<unknown>[] = [];

    const items: DestinationComparisonItem[] = await Promise.all(
      params.destinations.slice(0, 3).map(async (dest) => {
        const [weatherEnv, mapsEnv, eventsEnv] = await Promise.all([
          this.runWeatherAgent({ destination: dest, startDate: params.startDate, days: Math.min(5, totalDays) }),
          this.runMapsAgent({ source: params.source, destination: dest }),
          this.runEventsAgent({ destination: dest, startDate: params.startDate, endDate: params.endDate }),
        ]);

        const budgetEnv = this.runBudgetEstimatorAndOptimizer({
          source: params.source,
          destination: dest,
          distanceKm: mapsEnv.data.distanceKm,
          totalDays,
          travelers: params.travelers,
          budget: params.budget,
          currency,
        });

        envelopes.push(weatherEnv, mapsEnv, eventsEnv, budgetEnv);

        // Compute multi-factor score (0-100)
        const weatherScore =
          weatherEnv.data.rainyDays === 0 ? 30 : Math.max(10, 30 - weatherEnv.data.rainyDays * 6);
        const budgetRatio = params.budget > 0 ? budgetEnv.data.breakdown.totalEstimatedCost / params.budget : 1;
        const budgetScore = budgetRatio <= 1 ? 35 : Math.max(8, Math.round(35 / budgetRatio));
        const distanceScore =
          mapsEnv.data.distanceKm <= 600 ? 20 : mapsEnv.data.distanceKm <= 1500 ? 15 : 10;
        const eventScore = Math.min(15, eventsEnv.data.events.length * 4);
        const score = Math.min(100, weatherScore + budgetScore + distanceScore + eventScore);

        const pros: string[] = [];
        const cons: string[] = [];

        if (weatherEnv.data.rainyDays === 0) pros.push(`Dry, pleasant weather (${weatherEnv.data.avgTempLow}–${weatherEnv.data.avgTempHigh}°C)`);
        else cons.push(`${weatherEnv.data.rainyDays} rainy day(s) expected`);

        if (budgetRatio <= 1) pros.push(`Fits within your ${currency} ${params.budget.toLocaleString()} budget`);
        else cons.push(`Estimated cost exceeds target budget by ${currency} ${(budgetEnv.data.breakdown.totalEstimatedCost - params.budget).toLocaleString()}`);

        if (eventsEnv.data.events.length > 0) pros.push(`${eventsEnv.data.events.length} local events & festivals`);
        if (mapsEnv.data.distanceKm > 1200) cons.push(`Longer transit (${mapsEnv.data.distanceKm} km)`);
        else pros.push(`Accessible ${mapsEnv.data.distanceKm} km route`);

        return {
          destination: dest,
          weather: weatherEnv.data,
          route: mapsEnv.data,
          events: eventsEnv.data.events,
          budget: budgetEnv.data.breakdown,
          score,
          pros,
          cons,
        };
      })
    );

    const sorted = [...items].sort((a, b) => b.score - a.score);
    const best = sorted[0]!;
    const runnerUp = sorted[1];
    const winnerReason = runnerUp
      ? `${best.destination} scores highest (${best.score}/100 vs ${runnerUp.destination}'s ${runnerUp.score}/100) with ${best.weather.overallCondition.toLowerCase()} weather, ${best.events.length} local events, and an estimated cost of ${currency} ${best.budget.totalEstimatedCost.toLocaleString()}.`
      : `${best.destination} is the top match with a score of ${best.score}/100.`;

    return {
      source: params.source,
      startDate: params.startDate,
      endDate: params.endDate,
      travelers: params.travelers,
      budget: params.budget,
      currency,
      winner: best.destination,
      winnerReason,
      items,
      envelopes,
    };
  }
}
