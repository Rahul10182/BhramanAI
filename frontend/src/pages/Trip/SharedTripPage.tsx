import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin, Calendar, Users, Wallet, Sun, CloudRain, Cloud, Snowflake,
  Clock, Compass, AlertCircle, Loader2, CheckCircle2
} from 'lucide-react';
import { tripApi } from '../../apis/tripApi';
import type { TripDetail, ItineraryDayDetail } from '../../apis/tripApi';
import { formatMoney } from '../../utils/currency';
import { getErrorMessage } from '../../utils/error';

const getWeatherIcon = (condition?: string) => {
  if (!condition) return Sun;
  const c = condition.toLowerCase();
  if (c.includes('rain') || c.includes('shower')) return CloudRain;
  if (c.includes('snow')) return Snowflake;
  if (c.includes('cloud') || c.includes('overcast')) return Cloud;
  return Sun;
};

const SharedTripPage: React.FC = () => {
  const { shareToken } = useParams<{ shareToken: string }>();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [itinerary, setItinerary] = useState<ItineraryDayDetail[]>([]);
  const [activeDay, setActiveDay] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!shareToken) return;
    const load = async () => {
      setLoading(true);
      try {
        const res = await tripApi.getSharedTrip(shareToken);
        setTrip(res.trip);
        setItinerary(res.itinerary || []);
        if (res.itinerary?.length) setActiveDay(res.itinerary[0].dayNumber);
      } catch (err: unknown) {
        setError(getErrorMessage(err, 'Shared trip not found'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [shareToken]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFCFB]">
        <Loader2 className="w-10 h-10 text-[#8BA889] animate-spin" />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFCFB] p-4">
        <div className="bg-white rounded-3xl shadow-xl p-8 max-w-md w-full text-center border border-[#D6C7B1]/30">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#2D2D2D] mb-2">Link Unavailable</h2>
          <p className="text-[#2D2D2D]/60 mb-6">{error || 'This shared itinerary is no longer public.'}</p>
          <Link to="/" className="inline-block px-6 py-3 bg-[#4A5D4B] text-white rounded-xl font-semibold">
            Explore BhramanAI
          </Link>
        </div>
      </div>
    );
  }

  const currentDay = itinerary.find((d) => d.dayNumber === activeDay);
  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <div className="min-h-screen bg-[#FDFCFB] py-10 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-3xl p-8 mb-8 shadow-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full text-xs font-semibold mb-4">
            <Compass size={14} /> Shared Itinerary
          </div>
          <h1 className="text-3xl md:text-5xl font-serif font-bold mb-4">{trip.destination}</h1>
          <div className="flex flex-wrap gap-4 text-sm text-white/90">
            <span className="flex items-center gap-1.5"><Calendar size={15} /> {formatDate(trip.start_date)} — {formatDate(trip.endDate)}</span>
            <span className="flex items-center gap-1.5"><Users size={15} /> {trip.travelers} Traveler(s)</span>
            <span className="flex items-center gap-1.5"><Wallet size={15} /> Budget: {formatMoney(trip.budget, trip.baseCurrency)}</span>
          </div>
        </div>

        <div className="flex overflow-x-auto gap-2 mb-6 pb-2">
          {itinerary.map((day) => (
            <button
              key={day.dayNumber}
              onClick={() => setActiveDay(day.dayNumber)}
              className={`px-5 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap transition-all ${
                activeDay === day.dayNumber
                  ? 'bg-[#4A5D4B] text-white shadow-md'
                  : 'bg-white border border-[#D6C7B1]/30 text-[#2D2D2D]/70 hover:bg-[#8BA889]/10'
              }`}
            >
              Day {day.dayNumber} · {formatDate(day.date)}
            </button>
          ))}
        </div>

        {currentDay && (
          <div className="bg-white rounded-3xl border border-[#D6C7B1]/30 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-2xl font-bold text-[#2D2D2D]">Day {currentDay.dayNumber}</h2>
                <p className="text-sm text-[#2D2D2D]/50">{formatDate(currentDay.date)}</p>
              </div>
              {currentDay.weather && (() => {
                const WIcon = getWeatherIcon(currentDay.weather.condition);
                return (
                  <div className="flex items-center gap-2 px-4 py-2 bg-[#8BA889]/10 rounded-xl text-sm text-[#4A5D4B] font-medium">
                    <WIcon size={16} />
                    <span>{currentDay.weather.condition}</span>
                    <span>{currentDay.weather.tempHigh}° / {currentDay.weather.tempLow}°</span>
                  </div>
                );
              })()}
            </div>

            <div className="space-y-4">
              {currentDay.activities.map((act, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/25 flex gap-4 items-start">
                  <div className="px-3 py-1.5 rounded-lg bg-[#8BA889]/15 text-[#4A5D4B] font-semibold text-xs shrink-0 flex items-center gap-1">
                    <Clock size={12} /> {act.time}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-[#2D2D2D]">{act.title}</h3>
                      {act.completed && (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 size={11} /> Done
                        </span>
                      )}
                    </div>
                    {act.location && (
                      <p className="text-xs text-[#2D2D2D]/50 flex items-center gap-1 mt-0.5">
                        <MapPin size={11} /> {act.location}
                      </p>
                    )}
                    {act.description && <p className="text-sm text-[#2D2D2D]/70 mt-2">{act.description}</p>}
                  </div>
                  {act.estimatedCost > 0 && (
                    <span className="text-sm font-semibold text-[#4A5D4B] shrink-0">
                      {formatMoney(act.estimatedCost, trip.baseCurrency)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SharedTripPage;
