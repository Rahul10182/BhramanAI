import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CloudSun, Map, Ticket, Calculator, Sparkles, Loader2,
  Navigation, Fuel, Train, Plane, CheckCircle2, ArrowRight, Calendar
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  agentsApi,
  type MCPAgentEnvelope,
  type WeatherAgentResult,
  type MapsAgentResult,
  type EventsAgentResult,
  type BudgetOptimizerResult,
} from '../../apis/agentsApi';
import { useToast } from '../../context/toast-context';
import { formatMoney } from '../../utils/currency';

type StudioTab = 'weather' | 'maps' | 'events' | 'budget';

const getInitialDates = () => {
  const now = new Date();
  const end = new Date(now.getTime() + 4 * 86400000);
  return {
    start: now.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0],
  };
};

const AgentsStudioPage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [{ start: defaultStart, end: defaultEnd }] = useState(getInitialDates);

  const [activeTab, setActiveTab] = useState<StudioTab>('weather');
  const [loading, setLoading] = useState(false);

  // Weather state
  const [weatherForm, setWeatherForm] = useState({ destination: 'Goa', start_date: defaultStart, days: 4 });
  const [weatherRes, setWeatherRes] = useState<MCPAgentEnvelope<WeatherAgentResult> | null>(null);

  // Maps state
  const [mapsForm, setMapsForm] = useState({ source: 'Mumbai', destination: 'Goa' });
  const [mapsRes, setMapsRes] = useState<MCPAgentEnvelope<MapsAgentResult> | null>(null);

  // Events state
  const [eventsForm, setEventsForm] = useState({
    destination: 'Goa',
    start_date: defaultStart,
    end_date: defaultEnd,
    category: 'all' as 'all' | 'concert' | 'festival' | 'sports' | 'cultural',
  });
  const [eventsRes, setEventsRes] = useState<MCPAgentEnvelope<EventsAgentResult> | null>(null);

  // Budget state
  const [budgetForm, setBudgetForm] = useState({
    source: 'Delhi',
    destination: 'Goa',
    start_date: defaultStart,
    endDate: defaultEnd,
    travelers: 2,
    travelStyle: 'balanced',
    budget: 50000,
    baseCurrency: 'INR',
  });
  const [budgetRes, setBudgetRes] = useState<MCPAgentEnvelope<BudgetOptimizerResult> | null>(null);

  const runWeather = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await agentsApi.getWeather(weatherForm);
      setWeatherRes(res.envelope);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Weather lookup failed');
    } finally {
      setLoading(false);
    }
  };

  const runMaps = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await agentsApi.getRoute(mapsForm);
      setMapsRes(res.envelope);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Route lookup failed');
    } finally {
      setLoading(false);
    }
  };

  const runEvents = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await agentsApi.getEvents(eventsForm);
      setEventsRes(res.envelope);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Events lookup failed');
    } finally {
      setLoading(false);
    }
  };

  const runBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await agentsApi.estimateBudget(budgetForm);
      setBudgetRes(res.envelope);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Budget estimation failed');
    } finally {
      setLoading(false);
    }
  };

  const tabs: { id: StudioTab; label: string; icon: React.ElementType; desc: string }[] = [
    { id: 'weather', label: 'Weather Agent', icon: CloudSun, desc: 'Travel date forecast' },
    { id: 'maps', label: 'Maps & Route Agent', icon: Map, desc: 'Distance & transit times' },
    { id: 'events', label: 'Events Agent', icon: Ticket, desc: 'Concerts, festivals & sports' },
    { id: 'budget', label: 'Budget Estimator & Optimizer', icon: Calculator, desc: 'Fuel, train, flight & deals' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FDFCFB] via-white to-[#D6C7B1]/15 py-10 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#8BA889]/15 rounded-full text-xs font-semibold text-[#4A5D4B] mb-3">
            <Sparkles size={14} /> Single-Agent &amp; MCP Tools Studio
          </div>
          <h1 className="text-4xl md:text-5xl font-serif text-[#2D2D2D] mb-2">
            AI Travel <span className="text-[#4A5D4B]">Agents</span>
          </h1>
          <p className="text-[#2D2D2D]/60 max-w-2xl">
            Run individual MCP agents on demand — check travel-date weather, compute routes, discover concerts &amp; festivals, or optimize your travel budget.
          </p>
        </motion.div>

        {/* Agent Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`p-4 rounded-2xl border-2 text-left transition-all ${
                  active
                    ? 'bg-[#4A5D4B] text-white border-[#4A5D4B] shadow-lg'
                    : 'bg-white text-[#2D2D2D] border-[#D6C7B1]/30 hover:border-[#8BA889]'
                }`}
              >
                <tab.icon className={`w-6 h-6 mb-2 ${active ? 'text-white' : 'text-[#4A5D4B]'}`} />
                <p className="font-bold text-sm">{tab.label}</p>
                <p className={`text-xs mt-0.5 ${active ? 'text-white/75' : 'text-[#2D2D2D]/50'}`}>{tab.desc}</p>
              </button>
            );
          })}
        </div>

        {/* WEATHER AGENT */}
        {activeTab === 'weather' && (
          <div className="bg-white rounded-3xl border border-[#D6C7B1]/30 p-6 md:p-8 shadow-sm">
            <form onSubmit={runWeather} className="grid md:grid-cols-4 gap-4 mb-6">
              <input
                required
                value={weatherForm.destination}
                onChange={(e) => setWeatherForm({ ...weatherForm, destination: e.target.value })}
                placeholder="Destination (e.g., Goa)"
                className="md:col-span-2 px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <input
                type="date"
                value={weatherForm.start_date}
                onChange={(e) => setWeatherForm({ ...weatherForm, start_date: e.target.value })}
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 bg-[#4A5D4B] text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <CloudSun size={16} />}
                Fetch Forecast
              </button>
            </form>

            {weatherRes && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#8BA889]/10 p-4 rounded-2xl">
                  <div>
                    <span className="text-xs font-mono uppercase text-[#4A5D4B] bg-white px-2.5 py-0.5 rounded-full">
                      MCP: {weatherRes.mcpServer} · {weatherRes.status}
                    </span>
                    <h3 className="text-xl font-bold text-[#2D2D2D] mt-2">{weatherRes.summary}</h3>
                  </div>
                  <button
                    onClick={() => navigate('/planner')}
                    className="px-4 py-2 bg-[#4A5D4B] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                  >
                    Plan Trip Here <ArrowRight size={14} />
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {weatherRes.data.daily.map((d, i) => (
                    <div key={i} className="p-4 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30">
                      <p className="text-xs font-semibold text-[#4A5D4B]">{d.date}</p>
                      <p className="text-lg font-bold text-[#2D2D2D] mt-1">{d.tempHigh}° / {d.tempLow}°C</p>
                      <p className="text-sm text-[#2D2D2D]/70 mt-1">{d.condition}</p>
                      <p className="text-xs text-[#2D2D2D]/50 mt-1">Rain: {d.precipitationMm} mm</p>
                    </div>
                  ))}
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[#2D2D2D] mb-2">Smart Packing Recommendations</h4>
                  <ul className="grid sm:grid-cols-2 gap-2">
                    {weatherRes.data.packingTips.map((tip, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-sm text-[#2D2D2D]/75 bg-slate-50 px-3 py-2 rounded-xl">
                        <CheckCircle2 size={15} className="text-emerald-600 shrink-0" /> {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MAPS & ROUTE AGENT */}
        {activeTab === 'maps' && (
          <div className="bg-white rounded-3xl border border-[#D6C7B1]/30 p-6 md:p-8 shadow-sm">
            <form onSubmit={runMaps} className="grid md:grid-cols-3 gap-4 mb-6">
              <input
                required
                value={mapsForm.source}
                onChange={(e) => setMapsForm({ ...mapsForm, source: e.target.value })}
                placeholder="Origin city (e.g., Mumbai)"
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <input
                required
                value={mapsForm.destination}
                onChange={(e) => setMapsForm({ ...mapsForm, destination: e.target.value })}
                placeholder="Destination city (e.g., Goa)"
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 bg-[#4A5D4B] text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Navigation size={16} />}
                Calculate Route
              </button>
            </form>

            {mapsRes && (
              <div className="space-y-6">
                <div className="bg-[#8BA889]/10 p-4 rounded-2xl flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <span className="text-xs font-mono uppercase text-[#4A5D4B] bg-white px-2.5 py-0.5 rounded-full">
                      MCP: {mapsRes.mcpServer} · Timezone: {mapsRes.data.timezone}
                    </span>
                    <h3 className="text-xl font-bold text-[#2D2D2D] mt-2">{mapsRes.summary}</h3>
                  </div>
                  <span className="px-4 py-1.5 bg-[#4A5D4B] text-white rounded-full text-xs font-bold uppercase">
                    Recommended: {mapsRes.data.recommendedMode}
                  </span>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30">
                    <div className="flex items-center gap-2 text-[#4A5D4B] font-semibold text-sm mb-1">
                      <Fuel size={16} /> Road / Drive
                    </div>
                    <p className="text-2xl font-bold text-[#2D2D2D]">{mapsRes.data.drivingDuration}</p>
                    <p className="text-xs text-[#2D2D2D]/60 mt-1">{mapsRes.data.distanceKm} km distance</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30">
                    <div className="flex items-center gap-2 text-[#4A5D4B] font-semibold text-sm mb-1">
                      <Train size={16} /> Express Train
                    </div>
                    <p className="text-2xl font-bold text-[#2D2D2D]">{mapsRes.data.trainDurationEstimate}</p>
                    <p className="text-xs text-[#2D2D2D]/60 mt-1">Estimated rail transit</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30">
                    <div className="flex items-center gap-2 text-[#4A5D4B] font-semibold text-sm mb-1">
                      <Plane size={16} /> Air Travel
                    </div>
                    <p className="text-2xl font-bold text-[#2D2D2D]">{mapsRes.data.flightDurationEstimate}</p>
                    <p className="text-xs text-[#2D2D2D]/60 mt-1">Includes airport check-in buffer</p>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[#2D2D2D] mb-2">Suggested Route Steps</h4>
                  <ol className="space-y-2">
                    {mapsRes.data.routeSteps.map((step, idx) => (
                      <li key={idx} className="flex items-center gap-3 text-sm bg-slate-50 p-3 rounded-xl">
                        <span className="w-6 h-6 rounded-full bg-[#4A5D4B] text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}
          </div>
        )}

        {/* EVENTS AGENT */}
        {activeTab === 'events' && (
          <div className="bg-white rounded-3xl border border-[#D6C7B1]/30 p-6 md:p-8 shadow-sm">
            <form onSubmit={runEvents} className="grid md:grid-cols-5 gap-3 mb-6">
              <input
                required
                value={eventsForm.destination}
                onChange={(e) => setEventsForm({ ...eventsForm, destination: e.target.value })}
                placeholder="Destination"
                className="md:col-span-2 px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <input
                type="date"
                value={eventsForm.start_date}
                onChange={(e) => setEventsForm({ ...eventsForm, start_date: e.target.value })}
                className="px-3 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <select
                value={eventsForm.category}
                onChange={(e) =>
                  setEventsForm({
                    ...eventsForm,
                    category: e.target.value as typeof eventsForm.category,
                  })
                }
                className="px-3 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              >
                <option value="all">All Events</option>
                <option value="concert">Concerts</option>
                <option value="festival">Festivals</option>
                <option value="sports">Sports</option>
                <option value="cultural">Cultural</option>
              </select>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-3 bg-[#4A5D4B] text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Ticket size={16} />}
                Find Events
              </button>
            </form>

            {eventsRes && (
              <div className="space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-2 bg-[#8BA889]/10 p-4 rounded-2xl">
                  <div>
                    <span className="text-xs font-mono uppercase text-[#4A5D4B] bg-white px-2.5 py-0.5 rounded-full">
                      MCP: {eventsRes.mcpServer}
                    </span>
                    <h3 className="text-lg font-bold text-[#2D2D2D] mt-1">{eventsRes.summary}</h3>
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  {eventsRes.data.events.map((ev) => (
                    <div key={ev.id} className="p-5 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#4A5D4B]/10 text-[#4A5D4B] text-xs font-bold capitalize">
                            {ev.category}
                          </span>
                          <span className="text-xs text-[#2D2D2D]/50 flex items-center gap-1">
                            <Calendar size={12} /> {ev.date}
                          </span>
                        </div>
                        <h4 className="font-bold text-lg text-[#2D2D2D]">{ev.title}</h4>
                        <p className="text-xs text-[#2D2D2D]/55 mt-0.5">{ev.venue}</p>
                        <p className="text-sm text-[#2D2D2D]/70 mt-2">{ev.description}</p>
                      </div>
                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100">
                        <span className="font-bold text-[#4A5D4B]">~₹{ev.estimatedPrice.toLocaleString()}</span>
                        <button
                          onClick={() => navigate('/planner')}
                          className="text-xs font-semibold text-[#4A5D4B] hover:underline flex items-center gap-1"
                        >
                          Plan Trip Around Event <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* BUDGET ESTIMATOR & OPTIMIZER */}
        {activeTab === 'budget' && (
          <div className="bg-white rounded-3xl border border-[#D6C7B1]/30 p-6 md:p-8 shadow-sm">
            <form onSubmit={runBudget} className="grid md:grid-cols-4 gap-3 mb-6">
              <input
                required
                value={budgetForm.source}
                onChange={(e) => setBudgetForm({ ...budgetForm, source: e.target.value })}
                placeholder="From"
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <input
                required
                value={budgetForm.destination}
                onChange={(e) => setBudgetForm({ ...budgetForm, destination: e.target.value })}
                placeholder="To Destination"
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <input
                type="number"
                min={1}
                value={budgetForm.travelers}
                onChange={(e) => setBudgetForm({ ...budgetForm, travelers: Number(e.target.value) })}
                placeholder="Travelers"
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <select
                value={budgetForm.travelStyle}
                onChange={(e) => setBudgetForm({ ...budgetForm, travelStyle: e.target.value })}
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              >
                <option value="budget">Budget Style</option>
                <option value="balanced">Balanced Style</option>
                <option value="luxury">Luxury Style</option>
              </select>
              <input
                type="date"
                value={budgetForm.start_date}
                onChange={(e) => setBudgetForm({ ...budgetForm, start_date: e.target.value })}
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <input
                type="date"
                value={budgetForm.endDate}
                onChange={(e) => setBudgetForm({ ...budgetForm, endDate: e.target.value })}
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <input
                type="number"
                min={100}
                value={budgetForm.budget}
                onChange={(e) => setBudgetForm({ ...budgetForm, budget: Number(e.target.value) })}
                placeholder="Target Budget"
                className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-3 bg-[#4A5D4B] text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Calculator size={16} />}
                Estimate &amp; Optimize
              </button>
            </form>

            {budgetRes && (
              <div className="space-y-6">
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30">
                    <p className="text-xs font-semibold text-[#2D2D2D]/50 flex items-center gap-1.5">
                      <Fuel size={14} className="text-[#4A5D4B]" /> Fuel / Road Round-Trip
                    </p>
                    <p className="text-2xl font-bold text-[#2D2D2D] mt-1">
                      {formatMoney(budgetRes.data.breakdown.travelOptions.fuel, budgetRes.data.breakdown.currency)}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30">
                    <p className="text-xs font-semibold text-[#2D2D2D]/50 flex items-center gap-1.5">
                      <Train size={14} className="text-[#4A5D4B]" /> Public Transport (Train/Bus)
                    </p>
                    <p className="text-2xl font-bold text-[#2D2D2D] mt-1">
                      {formatMoney(budgetRes.data.breakdown.travelOptions.publicTransport, budgetRes.data.breakdown.currency)}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30">
                    <p className="text-xs font-semibold text-[#2D2D2D]/50 flex items-center gap-1.5">
                      <Plane size={14} className="text-[#4A5D4B]" /> Flights Round-Trip
                    </p>
                    <p className="text-2xl font-bold text-[#2D2D2D] mt-1">
                      {formatMoney(budgetRes.data.breakdown.travelOptions.flight, budgetRes.data.breakdown.currency)}
                    </p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl text-sm">
                  <div>
                    <span className="text-xs text-slate-500 block">Stays</span>
                    <strong className="text-base">{formatMoney(budgetRes.data.breakdown.stayEstimate, budgetRes.data.breakdown.currency)}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Dining</span>
                    <strong className="text-base">{formatMoney(budgetRes.data.breakdown.foodEstimate, budgetRes.data.breakdown.currency)}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Activities</span>
                    <strong className="text-base">{formatMoney(budgetRes.data.breakdown.activitiesEstimate, budgetRes.data.breakdown.currency)}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Estimated Total</span>
                    <strong className="text-base text-[#4A5D4B]">{formatMoney(budgetRes.data.breakdown.totalEstimatedCost, budgetRes.data.breakdown.currency)}</strong>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-bold text-lg text-[#2D2D2D] flex items-center gap-2">
                      <Sparkles size={18} className="text-[#4A5D4B]" /> AI Budget Optimizer Suggestions
                    </h4>
                    <span className="text-xs font-bold px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full">
                      Potential Savings: {formatMoney(budgetRes.data.totalPotentialSavings, budgetRes.data.breakdown.currency)}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {budgetRes.data.optimizations.map((opt) => (
                      <div key={opt.id} className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h5 className="font-bold text-[#2D2D2D]">{opt.title}</h5>
                          <p className="text-sm text-[#2D2D2D]/70 mt-0.5">{opt.description}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-block px-3 py-1 bg-emerald-600 text-white rounded-xl text-xs font-bold">
                            Save {formatMoney(opt.savings, budgetRes.data.breakdown.currency)}
                          </span>
                          <p className="text-xs text-[#2D2D2D]/50 mt-1">
                            {formatMoney(opt.currentCost, budgetRes.data.breakdown.currency)} → {formatMoney(opt.optimizedCost, budgetRes.data.breakdown.currency)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AgentsStudioPage;
