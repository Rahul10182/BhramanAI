import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  GitCompare, Trophy, CloudSun, MapPin, Wallet, Ticket,
  CheckCircle2, AlertCircle, Loader2, Sparkles, ArrowRight, History
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { agentsApi, type ComparisonResult } from '../../apis/agentsApi';
import { tripApi } from '../../apis/tripApi';
import { useToast } from '../../context/toast-context';
import { formatMoney } from '../../utils/currency';

const getInitialDates = () => {
  const now = new Date();
  const end = new Date(now.getTime() + 4 * 86400000);
  return {
    start: now.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0],
  };
};

const ComparePage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [{ start: defaultStart, end: defaultEnd }] = useState(getInitialDates);

  const [source, setSource] = useState('Bengaluru');
  const [dest1, setDest1] = useState('Goa');
  const [dest2, setDest2] = useState('Pondicherry');
  const [dest3, setDest3] = useState('');
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [travelers, setTravelers] = useState(2);
  const [budget, setBudget] = useState(40000);
  const [currency, setCurrency] = useState('INR');

  const [isComparing, setIsComparing] = useState(false);
  const [isPlanningWinner, setIsPlanningWinner] = useState(false);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [history, setHistory] = useState<ComparisonResult[]>([]);

  useEffect(() => {
    agentsApi
      .getComparisons()
      .then((res) => setHistory(res.comparisons || []))
      .catch(() => {});
  }, []);

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    const destinations = [dest1, dest2, dest3].map((d) => d.trim()).filter(Boolean);
    if (destinations.length < 2) {
      toast.error('Please enter at least 2 destinations to compare');
      return;
    }

    setIsComparing(true);
    try {
      const res = await agentsApi.compareDestinations({
        source: source.trim(),
        destinations,
        start_date: startDate,
        endDate,
        travelers,
        budget,
        baseCurrency: currency,
      });
      setResult(res.comparison);
      toast.success(`Comparison ready — ${res.comparison.winner} came out on top!`);
      agentsApi.getComparisons().then((h) => setHistory(h.comparisons || [])).catch(() => {});
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setIsComparing(false);
    }
  };

  const handlePlanWinner = async (destination: string) => {
    setIsPlanningWinner(true);
    try {
      const res = await tripApi.planTrip({
        destination,
        source,
        start_date: startDate,
        endDate,
        budget,
        travelers,
        travelStyle: 'balanced',
        baseCurrency: currency,
      });
      toast.success(`AI is planning your trip to ${destination}!`);
      navigate(`/trip/${res.tripId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to initiate trip');
      setIsPlanningWinner(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FDFCFB] via-white to-[#D6C7B1]/15 py-10 px-4">
      <div className="max-w-7xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#8BA889]/15 rounded-full text-xs font-semibold text-[#4A5D4B] mb-3">
            <GitCompare size={14} /> Multi-Agent Comparison Mode
          </div>
          <h1 className="text-4xl md:text-5xl font-serif text-[#2D2D2D] mb-2">
            Compare <span className="text-[#4A5D4B]">Destinations</span>
          </h1>
          <p className="text-[#2D2D2D]/60 max-w-2xl">
            Evaluate 2–3 destinations side by side across Weather forecast, Travel &amp; Stay Cost, Route Distance, and Local Events.
          </p>
        </motion.div>

        {/* Form */}
        <form onSubmit={handleCompare} className="bg-white rounded-3xl border border-[#D6C7B1]/30 p-6 shadow-sm mb-8 space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#2D2D2D]/60 block mb-1">Departure City</label>
              <input required value={source} onChange={(e) => setSource(e.target.value)} className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#2D2D2D]/60 block mb-1">Destination A</label>
              <input required value={dest1} onChange={(e) => setDest1(e.target.value)} placeholder="e.g., Goa" className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#2D2D2D]/60 block mb-1">Destination B</label>
              <input required value={dest2} onChange={(e) => setDest2(e.target.value)} placeholder="e.g., Pondicherry" className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#2D2D2D]/60 block mb-1">Destination C (Optional)</label>
              <input value={dest3} onChange={(e) => setDest3(e.target.value)} placeholder="e.g., Coorg" className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="text-xs font-semibold text-[#2D2D2D]/60 block mb-1">Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#2D2D2D]/60 block mb-1">End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#2D2D2D]/60 block mb-1">Travelers</label>
              <input type="number" min={1} max={20} value={travelers} onChange={(e) => setTravelers(Number(e.target.value))} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#2D2D2D]/60 block mb-1">Target Budget ({currency})</label>
              <div className="flex gap-1.5">
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="px-2 py-2.5 border border-gray-200 rounded-xl text-sm">
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
                <input type="number" min={100} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="flex-1 min-w-0 px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]" />
              </div>
            </div>
            <button
              type="submit"
              disabled={isComparing}
              className="w-full px-6 py-3 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow hover:shadow-lg transition-all disabled:opacity-60"
            >
              {isComparing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              Compare Now
            </button>
          </div>
        </form>

        {/* Results */}
        {result && (
          <div className="space-y-6 mb-10">
            {/* Winner Banner */}
            <div className="bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-3xl p-6 md:p-8 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full text-xs font-bold mb-2">
                  <Trophy size={14} /> AI RECOMMENDED WINNER
                </div>
                <h2 className="text-3xl font-serif font-bold mb-2">{result.winner}</h2>
                <p className="text-white/90 text-sm max-w-2xl">{result.winnerReason}</p>
              </div>
              <button
                onClick={() => handlePlanWinner(result.winner)}
                disabled={isPlanningWinner}
                className="px-6 py-3.5 bg-white text-[#4A5D4B] rounded-xl font-bold text-sm shadow-lg hover:bg-slate-50 transition-all flex items-center gap-2 shrink-0 disabled:opacity-60"
              >
                {isPlanningWinner ? <Loader2 size={16} className="animate-spin" /> : null}
                Plan Trip to {result.winner} <ArrowRight size={16} />
              </button>
            </div>

            {/* Side-by-Side Cards */}
            <div className={`grid gap-6 ${result.items.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
              {result.items.map((item) => {
                const isWinner = item.destination === result.winner;
                return (
                  <div
                    key={item.destination}
                    className={`bg-white rounded-3xl p-6 border-2 shadow-sm flex flex-col justify-between ${
                      isWinner ? 'border-[#4A5D4B] shadow-lg' : 'border-[#D6C7B1]/30'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-2xl font-bold text-[#2D2D2D]">{item.destination}</h3>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${isWinner ? 'bg-[#4A5D4B] text-white' : 'bg-slate-100 text-slate-700'}`}>
                          Score: {item.score}/100
                        </span>
                      </div>

                      <div className="space-y-3 mb-5">
                        <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-100">
                          <div className="flex items-center gap-2 text-xs font-bold text-sky-800 mb-1">
                            <CloudSun size={14} /> WEATHER
                          </div>
                          <p className="text-sm font-semibold text-[#2D2D2D]">
                            {item.weather.overallCondition} · {item.weather.avgTempLow}°–{item.weather.avgTempHigh}°C
                          </p>
                          <p className="text-xs text-[#2D2D2D]/60">{item.weather.rainyDays} rainy day(s) expected</p>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100">
                          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 mb-1">
                            <MapPin size={14} /> ROUTE FROM {item.route.source.toUpperCase()}
                          </div>
                          <p className="text-sm font-semibold text-[#2D2D2D]">
                            {item.route.distanceKm} km · Drive {item.route.drivingDuration}
                          </p>
                          <p className="text-xs text-[#2D2D2D]/60">
                            Train ~{item.route.trainDurationEstimate} · Flight ~{item.route.flightDurationEstimate}
                          </p>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 mb-1">
                            <Wallet size={14} /> ESTIMATED COST
                          </div>
                          <p className="text-lg font-bold text-[#4A5D4B]">
                            {formatMoney(item.budget.totalEstimatedCost, item.budget.currency)} total
                          </p>
                          <p className="text-xs text-[#2D2D2D]/65">
                            Fuel: {formatMoney(item.budget.travelOptions.fuel, item.budget.currency)} · Public: {formatMoney(item.budget.travelOptions.publicTransport, item.budget.currency)} · Flight: {formatMoney(item.budget.travelOptions.flight, item.budget.currency)}
                          </p>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100">
                          <div className="flex items-center gap-2 text-xs font-bold text-purple-800 mb-1">
                            <Ticket size={14} /> LOCAL EVENTS ({item.events.length})
                          </div>
                          {item.events.slice(0, 2).map((ev) => (
                            <p key={ev.id} className="text-xs text-[#2D2D2D]/75 truncate">
                              • {ev.title} ({ev.category})
                            </p>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5 mb-5">
                        {item.pros.map((p, idx) => (
                          <p key={idx} className="text-xs text-emerald-700 flex items-center gap-1.5">
                            <CheckCircle2 size={13} className="shrink-0" /> {p}
                          </p>
                        ))}
                        {item.cons.map((c, idx) => (
                          <p key={idx} className="text-xs text-amber-700 flex items-center gap-1.5">
                            <AlertCircle size={13} className="shrink-0" /> {c}
                          </p>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={() => handlePlanWinner(item.destination)}
                      disabled={isPlanningWinner}
                      className="w-full py-3 rounded-xl border-2 border-[#4A5D4B] text-[#4A5D4B] font-bold text-sm hover:bg-[#4A5D4B] hover:text-white transition-all"
                    >
                      Plan Trip to {item.destination}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Saved Comparison History */}
        {history.length > 0 && (
          <div className="bg-white rounded-3xl border border-[#D6C7B1]/30 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-[#2D2D2D] mb-4 flex items-center gap-2">
              <History size={18} className="text-[#4A5D4B]" /> Recent Comparisons
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {history.map((h, i) => (
                <button
                  key={h._id || i}
                  onClick={() => setResult(h)}
                  className="text-left p-4 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/30 hover:border-[#8BA889] transition-all"
                >
                  <p className="font-bold text-sm text-[#2D2D2D]">
                    {h.items.map((x) => x.destination).join(' vs ')}
                  </p>
                  <p className="text-xs text-[#4A5D4B] font-semibold mt-1">Winner: {h.winner}</p>
                  <p className="text-[11px] text-[#2D2D2D]/50 mt-0.5">
                    From {h.source} · {h.startDate}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ComparePage;
