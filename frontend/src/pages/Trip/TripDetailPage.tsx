import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, MapPin, Calendar, Users, Wallet, Sun, CloudRain, Cloud, Snowflake,
  Clock, Plane, Hotel, Utensils, Camera, Car, TreePalm, ShoppingBag, Mountain,
  ArrowRightLeft, Pencil, Trash2, Check, X, Loader2, Sparkles, ChevronRight,
  Plus, Share2, Download, Printer, CheckCircle2, Circle, Copy, AlertTriangle,
  BookmarkCheck, RefreshCw, Ticket, BookOpen, Navigation, Fuel, Train
} from 'lucide-react';
import { tripApi } from '../../apis/tripApi';
import type { TripDetail, ItineraryDayDetail, ActivityDetail } from '../../apis/tripApi';
import ActivitySwapModal from '../../components/trip/ActivitySwapModal';
import { useToast } from '../../context/toast-context';
import { formatMoney, getCurrencySymbol } from '../../utils/currency';
import { getErrorMessage } from '../../utils/error';

const CATEGORY_CONFIG: Record<string, { icon: React.ElementType; gradient: string; label: string }> = {
  flight: { icon: Plane, gradient: 'from-blue-500 to-blue-600', label: 'Flight' },
  hotel: { icon: Hotel, gradient: 'from-violet-500 to-purple-600', label: 'Stay' },
  food: { icon: Utensils, gradient: 'from-amber-500 to-orange-600', label: 'Dining' },
  attraction: { icon: Camera, gradient: 'from-pink-500 to-rose-600', label: 'Sightseeing' },
  transport: { icon: Car, gradient: 'from-cyan-500 to-sky-600', label: 'Transport' },
  leisure: { icon: TreePalm, gradient: 'from-emerald-500 to-green-600', label: 'Relax' },
  shopping: { icon: ShoppingBag, gradient: 'from-orange-500 to-amber-600', label: 'Shopping' },
  other: { icon: Mountain, gradient: 'from-slate-500 to-slate-600', label: 'Activity' },
};

const getWeatherIcon = (condition?: string) => {
  if (!condition) return Sun;
  const c = condition.toLowerCase();
  if (c.includes('rain') || c.includes('shower')) return CloudRain;
  if (c.includes('snow')) return Snowflake;
  if (c.includes('cloud') || c.includes('overcast')) return Cloud;
  return Sun;
};

const TripDetailPage: React.FC = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [itinerary, setItinerary] = useState<ItineraryDayDetail[]>([]);
  const [activeDay, setActiveDay] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [planningMessage, setPlanningMessage] = useState('Researching flights, stays, and activities...');

  // Swap modal state
  const [swapModal, setSwapModal] = useState<{
    isOpen: boolean;
    dayId: string;
    activityIndex: number;
    activity: ActivityDetail;
  }>({ isOpen: false, dayId: '', activityIndex: 0, activity: {} as ActivityDetail });

  // Inline edit state
  const [editingActivity, setEditingActivity] = useState<{ dayId: string; idx: number } | null>(null);
  const [editForm, setEditForm] = useState<Partial<ActivityDetail>>({});

  // Add custom activity modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newActivity, setNewActivity] = useState({
    time: '03:00 PM',
    title: '',
    location: '',
    category: 'attraction',
    estimatedCost: 0,
    description: '',
    notes: '',
  });

  // Share modal
  const [showShareModal, setShowShareModal] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  // Confirm trip state
  const [isConfirming, setIsConfirming] = useState(false);

  // Easy-Read Guide toggle & insights refresh/optimization state
  const [viewStyle, setViewStyle] = useState<'timeline' | 'easy-guide'>('timeline');
  const [isRefreshingInsights, setIsRefreshingInsights] = useState(false);
  const [applyingOptId, setApplyingOptId] = useState<string | null>(null);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadTripData = useCallback(async (silent = false) => {
    if (!tripId) return;
    if (!silent) {
      setIsLoading(true);
      setError(null);
    }
    try {
      const [tripData, itineraryData] = await Promise.all([
        tripApi.getTripById(tripId),
        tripApi.getItinerary(tripId),
      ]);
      setTrip(tripData);
      setItinerary(itineraryData);
      if (itineraryData.length > 0) {
        setActiveDay((prev) =>
          itineraryData.some((d) => d.dayNumber === prev) ? prev : itineraryData[0].dayNumber
        );
      }
    } catch (err: unknown) {
      if (!silent) setError(getErrorMessage(err, 'Failed to load trip'));
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadTripData();
  }, [loadTripData]);

  // Listen to SSE + fallback polling when trip is actively planning
  useEffect(() => {
    if (!tripId || trip?.status !== 'planning') {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      return;
    }

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource(tripApi.getStreamUrl(tripId), { withCredentials: true });
      eventSource.addEventListener('progress', (ev: MessageEvent) => {
        try {
          const payload = JSON.parse(ev.data) as { message?: string };
          if (payload.message) setPlanningMessage(payload.message);
        } catch {
          // ignore malformed SSE progress chunk
        }
      });
      eventSource.addEventListener('complete', () => {
        loadTripData(true);
        toast.success('Your AI itinerary is ready!');
        eventSource?.close();
      });
      eventSource.addEventListener('error', () => {
        // SSE may fail or close; polling below handles completion
      });
    } catch {
      // fallback to polling
    }

    pollTimerRef.current = setInterval(async () => {
      try {
        const latestTrip = await tripApi.getTripById(tripId);
        if (latestTrip.status !== 'planning') {
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
          await loadTripData(true);
          if (latestTrip.status === 'completed') {
            toast.success('Your AI itinerary is ready!');
          }
        }
      } catch {
        // transient polling error
      }
    }, 4500);

    return () => {
      eventSource?.close();
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [tripId, trip?.status, loadTripData, toast]);

  const currentDay = itinerary.find((d) => d.dayNumber === activeDay);
  const totalSpent = itinerary.reduce((s, d) => s + (d.dailyBudget || 0), 0);
  const totalActivities = itinerary.reduce((s, d) => s + d.activities.length, 0);
  const completedActivities = itinerary.reduce(
    (s, d) => s + d.activities.filter((a) => a.completed).length,
    0
  );
  const completionPct = totalActivities > 0 ? Math.round((completedActivities / totalActivities) * 100) : 0;

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const formatDateLong = (d: string) =>
    new Date(d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const handleSwapComplete = (updatedDay: ItineraryDayDetail) => {
    setItinerary((prev) => prev.map((d) => (d._id === updatedDay._id ? updatedDay : d)));
    toast.success('Activity swapped');
  };

  const handleToggleCompleted = async (dayId: string, idx: number, currentCompleted?: boolean) => {
    try {
      const updated = await tripApi.patchActivity(dayId, idx, { completed: !currentCompleted });
      setItinerary((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update activity status'));
    }
  };

  const handleDeleteActivity = async (dayId: string, idx: number, activities: ActivityDetail[]) => {
    try {
      const updated = await tripApi.deleteActivity(dayId, idx, activities);
      setItinerary((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
      toast.info('Activity removed');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Delete failed'));
    }
  };

  const handleOptimizeDay = async (dayId: string) => {
    const day = itinerary.find((d) => d._id === dayId);
    if (!day) return;
    try {
      const parseTime = (timeStr: string) => {
        const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
        if (!match) return 0;
        let hours = parseInt(match[1], 10);
        const minutes = parseInt(match[2], 10);
        const ampm = match[3]?.toUpperCase();
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
        return hours * 60 + minutes;
      };

      const sortedActivities = [...day.activities].sort((a, b) => parseTime(a.time) - parseTime(b.time));
      const updated = await tripApi.updateItineraryDay(dayId, { activities: sortedActivities });
      setItinerary((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
      toast.success('Day timeline sorted chronologically');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Optimization failed'));
    }
  };

  const startEdit = (dayId: string, idx: number, activity: ActivityDetail) => {
    setEditingActivity({ dayId, idx });
    setEditForm({ ...activity });
  };

  const saveEdit = async () => {
    if (!editingActivity) return;
    const day = itinerary.find((d) => d._id === editingActivity.dayId);
    if (!day) return;
    try {
      const updated = await tripApi.patchActivity(editingActivity.dayId, editingActivity.idx, {
        title: editForm.title,
        time: editForm.time,
        location: editForm.location,
        description: editForm.description,
        estimatedCost: Number(editForm.estimatedCost) || 0,
        notes: editForm.notes || '',
      });
      setItinerary((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
      setEditingActivity(null);
      toast.success('Activity updated');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Save failed'));
    }
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDay || !newActivity.title.trim()) {
      toast.error('Activity title is required');
      return;
    }
    setIsAdding(true);
    try {
      const updated = await tripApi.addActivity(currentDay._id, {
        ...newActivity,
        title: newActivity.title.trim(),
        estimatedCost: Number(newActivity.estimatedCost) || 0,
      });
      setItinerary((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
      setShowAddModal(false);
      setNewActivity({
        time: '03:00 PM',
        title: '',
        location: trip?.destination || '',
        category: 'attraction',
        estimatedCost: 0,
        description: '',
        notes: '',
      });
      toast.success('Activity added to Day ' + currentDay.dayNumber);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to add activity'));
    } finally {
      setIsAdding(false);
    }
  };

  const handleConfirmTrip = async () => {
    if (!tripId) return;
    setIsConfirming(true);
    try {
      const res = await tripApi.confirmTrip(tripId);
      setTrip(res.trip);
      toast.success(res.message || 'Trip confirmed & booked!');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to confirm trip'));
    } finally {
      setIsConfirming(false);
    }
  };

  const handleRefreshInsights = async () => {
    if (!tripId) return;
    setIsRefreshingInsights(true);
    try {
      const res = await tripApi.refreshInsights(tripId);
      setTrip(res.trip);
      toast.success('Weather, Route, Events & Budget insights refreshed!');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to refresh insights'));
    } finally {
      setIsRefreshingInsights(false);
    }
  };

  const handleApplyOptimization = async (optimizationId: string) => {
    if (!tripId) return;
    setApplyingOptId(optimizationId);
    try {
      const res = await tripApi.applyOptimization(tripId, optimizationId);
      setTrip(res.trip);
      toast.success(res.message);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to apply optimization'));
    } finally {
      setApplyingOptId(null);
    }
  };

  const handleAddEventToDay = async (ev: {
    title: string;
    venue: string;
    description: string;
    estimatedPrice: number;
  }) => {
    if (!currentDay) return;
    try {
      const updated = await tripApi.addActivity(currentDay._id, {
        time: '07:00 PM',
        title: ev.title,
        location: ev.venue,
        category: 'leisure',
        estimatedCost: ev.estimatedPrice || 0,
        description: ev.description,
        notes: 'Added from local event recommendations',
      });
      setItinerary((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
      toast.success(`Added "${ev.title}" to Day ${currentDay.dayNumber}`);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to add event'));
    }
  };

  const handleOpenShare = async () => {
    if (!tripId) return;
    setShowShareModal(true);
    if (!trip?.isShared || !trip?.shareToken) {
      setIsSharing(true);
      try {
        const res = await tripApi.shareTrip(tripId);
        setTrip((prev) => (prev ? { ...prev, shareToken: res.shareToken, isShared: res.isShared } : prev));
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, 'Failed to generate share link'));
      } finally {
        setIsSharing(false);
      }
    }
  };

  const handleRevokeShare = async () => {
    if (!tripId) return;
    setIsSharing(true);
    try {
      await tripApi.unshareTrip(tripId);
      setTrip((prev) => (prev ? { ...prev, isShared: false } : prev));
      setShowShareModal(false);
      toast.info('Share link disabled');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to disable share link'));
    } finally {
      setIsSharing(false);
    }
  };

  const handleExportItinerary = () => {
    if (!trip) return;
    const lines = [
      `# ${trip.destination} Itinerary`,
      `Dates: ${formatDate(trip.start_date)} - ${formatDate(trip.endDate)}`,
      `Budget: ${formatMoney(trip.budget, trip.baseCurrency)} | Travelers: ${trip.travelers} | Style: ${trip.travelStyle}`,
      '',
      ...itinerary.flatMap((day) => [
        `## Day ${day.dayNumber} (${formatDateLong(day.date)}) — Budget: ${formatMoney(day.dailyBudget, trip.baseCurrency)}`,
        ...day.activities.map(
          (a) =>
            `- [${a.completed ? 'x' : ' '}] ${a.time} | **${a.title}** (${a.category}) — ${formatMoney(a.estimatedCost, trip.baseCurrency)}${a.location ? ` @ ${a.location}` : ''}${a.description ? `\n  ${a.description}` : ''}`
        ),
        '',
      ]),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${trip.destination.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.md`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Itinerary exported as Markdown');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <Loader2 size={40} className="text-[#4A5D4B] animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Loading your trip...</p>
        </div>
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center border border-red-100">
          <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <p className="text-red-600 mb-4 font-medium">{error || 'Trip not found'}</p>
          <button onClick={() => navigate('/trips')} className="px-6 py-3 bg-slate-800 text-white rounded-xl font-medium">
            Back to My Trips
          </button>
        </div>
      </div>
    );
  }

  const WeatherIcon = currentDay?.weather ? getWeatherIcon(currentDay.weather.condition) : Sun;
  const shareUrl = trip.shareToken ? `${window.location.origin}/shared/${trip.shareToken}` : '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      {/* Hero Header */}
      <div className="bg-gradient-to-r from-[#2E3B2F] via-[#3F5140] to-[#4A5D4B] text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print:hidden">
            <button onClick={() => navigate('/trips')} className="flex items-center gap-2 text-white/70 hover:text-white text-sm transition-colors group">
              <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> All Trips
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportItinerary}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <Download size={14} /> Export
              </button>
              <a
                href={tripApi.getCalendarIcsUrl(trip._id)}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors"
                title="Download .ics calendar file with automatic travel reminders"
              >
                <Calendar size={14} /> .ICS Reminders
              </a>
              <button
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <Printer size={14} /> Print
              </button>
              <button
                onClick={handleOpenShare}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <Share2 size={14} /> Share
              </button>
              {trip.status !== 'booked' && trip.status !== 'planning' && (
                <button
                  onClick={handleConfirmTrip}
                  disabled={isConfirming}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg transition-all disabled:opacity-60"
                >
                  {isConfirming ? <Loader2 size={14} className="animate-spin" /> : <BookmarkCheck size={14} />}
                  Confirm &amp; Book Trip
                </button>
              )}
              {trip.status === 'booked' && (
                <span className="px-4 py-2 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Booked
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold font-serif mb-3">{trip.destination}</h1>
              <div className="flex flex-wrap gap-2.5 text-sm">
                {trip.source && (
                  <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-full"><MapPin size={14} /> From {trip.source}</span>
                )}
                <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-full"><Calendar size={14} /> {formatDate(trip.start_date)} — {formatDate(trip.endDate)}</span>
                <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-full"><Users size={14} /> {trip.travelers} traveler{trip.travelers > 1 ? 's' : ''}</span>
                <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-full"><Wallet size={14} /> {formatMoney(trip.budget, trip.baseCurrency)} budget</span>
              </div>
            </div>

            <div className="flex gap-3">
              {/* Progress Summary */}
              {totalActivities > 0 && (
                <div className="bg-white/10 backdrop-blur rounded-2xl px-5 py-4 min-w-[170px]">
                  <p className="text-white/60 text-xs font-medium mb-1">PROGRESS</p>
                  <p className="text-2xl font-bold">{completedActivities}/{totalActivities}</p>
                  <div className="mt-2 h-1.5 bg-white/15 rounded-full overflow-hidden">
                    <div className="h-full bg-sky-400 rounded-full transition-all" style={{ width: `${completionPct}%` }} />
                  </div>
                  <p className="text-xs text-white/50 mt-1">{completionPct}% completed</p>
                </div>
              )}

              {/* Budget summary */}
              <div className="bg-white/10 backdrop-blur rounded-2xl px-5 py-4 min-w-[190px]">
                <p className="text-white/60 text-xs font-medium mb-1">ESTIMATED SPEND</p>
                <p className="text-2xl font-bold">{formatMoney(totalSpent, trip.baseCurrency)}</p>
                <div className="mt-2 h-1.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${totalSpent > trip.budget ? 'bg-amber-400' : 'bg-emerald-400'}`}
                    style={{ width: `${Math.min(100, trip.budget > 0 ? (totalSpent / trip.budget) * 100 : 0)}%` }}
                  />
                </div>
                <p className="text-xs text-white/50 mt-1">
                  {trip.budget > 0 ? Math.round((totalSpent / trip.budget) * 100) : 0}% of budget
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Trip Summary Card (Weather + Route + Events + Easy Guide Switch) */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 md:p-6 shadow-sm mb-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Sparkles size={17} className="text-[#4A5D4B]" /> Trip Summary Card
              </h2>
              <p className="text-xs text-slate-500">Live MCP Weather, Route Details &amp; Local Events</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <div className="flex bg-slate-100 rounded-xl p-1">
                <button
                  onClick={() => setViewStyle('timeline')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    viewStyle === 'timeline' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Detailed Timeline
                </button>
                <button
                  onClick={() => setViewStyle('easy-guide')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${
                    viewStyle === 'easy-guide' ? 'bg-white text-[#4A5D4B] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <BookOpen size={12} /> Easy Step-by-Step Guide
                </button>
              </div>
              <button
                onClick={handleRefreshInsights}
                disabled={isRefreshingInsights}
                className="px-3.5 py-2 bg-[#8BA889]/15 hover:bg-[#8BA889]/25 text-[#4A5D4B] rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw size={13} className={isRefreshingInsights ? 'animate-spin' : ''} />
                {trip.weatherSummary || trip.routeSummary ? 'Refresh Insights' : 'Load Weather & Route'}
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {/* Weather Summary */}
            <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100">
              <p className="text-xs font-bold text-sky-800 uppercase mb-1 flex items-center gap-1.5">
                <Sun size={14} /> Weather Forecast
              </p>
              {trip.weatherSummary ? (
                <>
                  <p className="font-bold text-slate-800">
                    {trip.weatherSummary.overallCondition} · {trip.weatherSummary.avgTempLow}°–{trip.weatherSummary.avgTempHigh}°C
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    {trip.weatherSummary.packingTips?.[0] || 'Check daily forecast below.'}
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-500">Click &quot;Load Weather &amp; Route&quot; to fetch forecast.</p>
              )}
            </div>

            {/* Route Summary */}
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100">
              <p className="text-xs font-bold text-amber-800 uppercase mb-1 flex items-center gap-1.5">
                <Navigation size={14} /> Travel Route
              </p>
              {trip.routeSummary ? (
                <>
                  <p className="font-bold text-slate-800">
                    {trip.routeSummary.source} → {trip.routeSummary.destination} ({trip.routeSummary.distanceKm} km)
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Drive: {trip.routeSummary.drivingDuration} · Train: {trip.routeSummary.trainDurationEstimate} · Flight: {trip.routeSummary.flightDurationEstimate}
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-500">Click &quot;Load Weather &amp; Route&quot; to compute route details.</p>
              )}
            </div>

            {/* Events Summary */}
            <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100">
              <p className="text-xs font-bold text-purple-800 uppercase mb-1 flex items-center gap-1.5">
                <Ticket size={14} /> Events During Trip
              </p>
              {trip.eventsSummary && trip.eventsSummary.length > 0 ? (
                <>
                  <p className="font-bold text-slate-800">{trip.eventsSummary.length} local events found</p>
                  <p className="text-xs text-slate-600 mt-1 truncate">
                    Top: {trip.eventsSummary[0]?.title}
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-500">Click &quot;Load Weather &amp; Route&quot; to discover local concerts &amp; festivals.</p>
              )}
            </div>
          </div>

          {/* Easy Step-by-Step Guidance Panel */}
          {viewStyle === 'easy-guide' && itinerary.length > 0 && (
            <div className="mt-5 pt-5 border-t border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 mb-3">Easy Step-by-Step Guidance</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {(trip.easyGuideSummary && trip.easyGuideSummary.length > 0
                  ? trip.easyGuideSummary
                  : itinerary.map((d, idx) => {
                      const phase = idx === 0 ? 'Travel & Arrival' : idx === itinerary.length - 1 ? 'Wrap-up & Departure' : 'Explore & Sightseeing';
                      return `Day ${d.dayNumber}: ${phase} — ${d.activities.slice(0, 3).map((a) => a.title).join(', then ') || 'Free exploration'}.`;
                    })
                ).map((line, i) => (
                  <div key={i} className="p-3.5 rounded-2xl bg-[#FDFCFB] border border-[#D6C7B1]/35 text-sm text-slate-700 leading-relaxed">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Day Tabs */}
        {itinerary.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-hide print:hidden">
            {itinerary.map((day) => {
              const doneInDay = day.activities.filter((a) => a.completed).length;
              return (
                <button
                  key={day.dayNumber}
                  onClick={() => setActiveDay(day.dayNumber)}
                  className={`flex flex-col items-center min-w-[90px] px-4 py-3 rounded-2xl transition-all duration-200 shrink-0 ${
                    activeDay === day.dayNumber
                      ? 'bg-[#4A5D4B] text-white shadow-lg'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  <span className="text-xs font-bold">Day {day.dayNumber}</span>
                  <span className="text-[10px] opacity-75 mt-0.5">{formatDate(day.date)}</span>
                  <span className="text-[10px] opacity-60 mt-0.5">{doneInDay}/{day.activities.length} done</span>
                </button>
              );
            })}
          </div>
        )}

        {itinerary.length === 0 && trip.status === 'planning' && (
          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-slate-200 shadow-sm px-6 text-center">
            <Loader2 size={48} className="text-[#4A5D4B] animate-spin mb-4" />
            <h3 className="text-2xl font-bold text-slate-800 mb-2">Your AI is crafting this trip!</h3>
            <p className="text-slate-600 font-medium mb-2">{planningMessage}</p>
            <p className="text-slate-400 text-sm max-w-md">
              We&apos;re researching flights, stays, weather, and activities for {trip.destination}. This page updates automatically when ready.
            </p>
          </div>
        )}

        {itinerary.length === 0 && trip.status !== 'planning' && (
          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-slate-200 shadow-sm px-6 text-center">
            <AlertTriangle size={40} className="text-amber-500 mb-3" />
            <h3 className="text-2xl font-bold text-slate-800 mb-2">
              {trip.status === 'failed' ? 'AI Generation Failed' : 'No Itinerary Found'}
            </h3>
            <p className="text-slate-500 mb-6">
              {trip.status === 'failed'
                ? 'Something interrupted the itinerary pipeline. Please create a new trip from the Planner.'
                : 'No itinerary days have been saved for this trip yet.'}
            </p>
            <button onClick={() => navigate('/planner')} className="px-6 py-3 bg-[#4A5D4B] text-white rounded-xl font-semibold">
              Plan Another Trip
            </button>
          </div>
        )}

        {currentDay && (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Main timeline */}
            <div className="lg:col-span-2 space-y-4">
              {/* Weather + Day Header */}
              <motion.div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">Day {currentDay.dayNumber}</h2>
                    <p className="text-sm text-slate-500">{formatDateLong(currentDay.date)}</p>
                  </div>
                  {currentDay.weather && (
                    <div className="flex items-center gap-3 bg-sky-50 px-4 py-2 rounded-xl">
                      <WeatherIcon size={22} className="text-sky-500" />
                      <div>
                        <p className="font-semibold text-slate-800 text-sm">{currentDay.weather.condition}</p>
                        <p className="text-xs text-slate-500">{currentDay.weather.tempHigh}° / {currentDay.weather.tempLow}°C</p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2 ml-auto print:hidden">
                    <button
                      onClick={() => handleOptimizeDay(currentDay._id)}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5"
                    >
                      <Sparkles size={14} className="text-blue-500" /> Sort by Time
                    </button>
                    <button
                      onClick={() => {
                        setNewActivity((p) => ({ ...p, location: trip.destination }));
                        setShowAddModal(true);
                      }}
                      className="px-3.5 py-2 bg-[#4A5D4B] hover:bg-[#3b4b3c] text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5"
                    >
                      <Plus size={14} /> Add Activity
                    </button>
                  </div>
                </div>
              </motion.div>

              {/* Activities Timeline */}
              {currentDay.activities.map((activity, idx) => {
                const catInfo = CATEGORY_CONFIG[activity.category || 'other'] || CATEGORY_CONFIG.other;
                const IconComponent = catInfo.icon;
                const isEditing = editingActivity?.dayId === currentDay._id && editingActivity?.idx === idx;

                return (
                  <motion.div
                    key={idx}
                    className="relative"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                  >
                    <div className="flex gap-4">
                      <div className="flex flex-col items-center w-10 shrink-0">
                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${catInfo.gradient} flex items-center justify-center shadow-md`}>
                          <IconComponent size={18} className="text-white" />
                        </div>
                        {idx < currentDay.activities.length - 1 && (
                          <div className="w-[2px] flex-1 bg-slate-200 my-1" />
                        )}
                      </div>

                      <div className={`flex-1 bg-white rounded-2xl border p-4 shadow-sm hover:shadow-md transition-all mb-2 group ${
                        activity.completed ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200'
                      }`}>
                        {isEditing ? (
                          <div className="space-y-3">
                            <input
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#8BA889]"
                              value={editForm.title || ''}
                              onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                              placeholder="Title"
                            />
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#8BA889]"
                                value={editForm.time || ''}
                                onChange={(e) => setEditForm((f) => ({ ...f, time: e.target.value }))}
                                placeholder="Time"
                              />
                              <input
                                className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#8BA889]"
                                value={editForm.location || ''}
                                onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
                                placeholder="Location"
                              />
                              <input
                                className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#8BA889]"
                                type="number"
                                value={editForm.estimatedCost || 0}
                                onChange={(e) => setEditForm((f) => ({ ...f, estimatedCost: Number(e.target.value) }))}
                                placeholder="Cost"
                              />
                            </div>
                            <textarea
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#8BA889] resize-none"
                              rows={2}
                              value={editForm.description || ''}
                              onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                              placeholder="Description"
                            />
                            <input
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#8BA889]"
                              value={editForm.notes || ''}
                              onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                              placeholder="Personal note (confirmation code, reminder, etc.)"
                            />
                            <div className="flex gap-2 justify-end">
                              <button onClick={() => setEditingActivity(null)} className="px-3 py-1.5 bg-slate-100 rounded-xl text-xs font-medium flex items-center gap-1 hover:bg-slate-200">
                                <X size={13} /> Cancel
                              </button>
                              <button onClick={saveEdit} className="px-3 py-1.5 bg-[#4A5D4B] text-white rounded-xl text-xs font-medium flex items-center gap-1">
                                <Check size={13} /> Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2.5 flex-1">
                                <button
                                  onClick={() => handleToggleCompleted(currentDay._id, idx, activity.completed)}
                                  className="mt-1 text-slate-400 hover:text-emerald-600 transition-colors shrink-0 print:hidden"
                                  title={activity.completed ? 'Mark as pending' : 'Mark as completed'}
                                >
                                  {activity.completed ? (
                                    <CheckCircle2 size={18} className="text-emerald-600" />
                                  ) : (
                                    <Circle size={18} />
                                  )}
                                </button>
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-lg">
                                      <Clock size={11} /> {activity.time}
                                    </span>
                                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-500">{catInfo.label}</span>
                                    {!activity.aiGenerated && (
                                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-600">Customized</span>
                                    )}
                                  </div>
                                  <h4 className={`font-bold mt-1.5 ${activity.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                                    {activity.title}
                                  </h4>
                                </div>
                              </div>

                              {/* Action buttons */}
                              <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0 print:hidden">
                                <button
                                  onClick={() => setSwapModal({ isOpen: true, dayId: currentDay._id, activityIndex: idx, activity })}
                                  className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors"
                                  title="Swap with alternative"
                                >
                                  <ArrowRightLeft size={14} />
                                </button>
                                <button
                                  onClick={() => startEdit(currentDay._id, idx, activity)}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                                  title="Edit"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  onClick={() => handleDeleteActivity(currentDay._id, idx, currentDay.activities)}
                                  className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                                  title="Delete"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>

                            {activity.description && (
                              <p className="text-sm text-slate-500 mt-1.5 leading-relaxed pl-7">{activity.description}</p>
                            )}
                            {activity.notes && (
                              <p className="text-xs text-[#4A5D4B] bg-[#8BA889]/10 px-3 py-1.5 rounded-lg mt-2 ml-7">
                                <strong>Note:</strong> {activity.notes}
                              </p>
                            )}

                            <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100 pl-7">
                              {activity.location ? (
                                <span className="flex items-center gap-1 text-xs text-slate-400">
                                  <MapPin size={11} /> {activity.location}
                                </span>
                              ) : (
                                <span />
                              )}
                              {activity.estimatedCost > 0 && (
                                <span className="text-xs font-semibold text-slate-600">
                                  {formatMoney(activity.estimatedCost, trip.baseCurrency)}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Right Sidebar */}
            <div className="space-y-4">
              {trip.selectedHotel && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <Hotel size={16} className="text-[#4A5D4B]" /> Selected Stay
                  </h3>
                  <p className="font-bold text-slate-800">{trip.selectedHotel.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{trip.selectedHotel.location}</p>
                  <p className="text-sm font-semibold text-[#4A5D4B] mt-2">
                    {formatMoney(trip.selectedHotel.price, trip.baseCurrency)} / night
                  </p>
                </div>
              )}

              <motion.div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                  <Wallet size={16} /> Day {currentDay.dayNumber} Budget
                </h3>
                <p className="text-3xl font-bold text-slate-800">{formatMoney(currentDay.dailyBudget || 0, trip.baseCurrency)}</p>
                <div className="mt-3 space-y-2">
                  {currentDay.activities.filter((a) => a.estimatedCost > 0).map((a, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="text-slate-500 truncate mr-2">{a.title}</span>
                      <span className="font-medium text-slate-700 shrink-0">{formatMoney(a.estimatedCost, trip.baseCurrency)}</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
                <h3 className="text-sm font-bold text-slate-800 mb-3">Budget by Day</h3>
                <div className="space-y-2">
                  {itinerary.map((day) => {
                    const avgDaily = itinerary.length > 0 ? trip.budget / itinerary.length : 1;
                    const pct = avgDaily > 0 ? Math.min(100, ((day.dailyBudget || 0) / avgDaily) * 100) : 0;
                    return (
                      <div key={day.dayNumber} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-slate-50 rounded-lg px-1 py-0.5 transition-colors" onClick={() => setActiveDay(day.dayNumber)}>
                        <span className={`w-12 shrink-0 font-medium ${activeDay === day.dayNumber ? 'text-[#4A5D4B]' : 'text-slate-500'}`}>Day {day.dayNumber}</span>
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${activeDay === day.dayNumber ? 'bg-[#4A5D4B]' : 'bg-slate-300'}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-slate-400 shrink-0 w-20 text-right">{formatMoney(day.dailyBudget || 0, trip.baseCurrency)}</span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}>
                <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                  <Sparkles size={16} /> Trip Info
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-slate-500">Destination</span><span className="font-medium text-slate-700">{trip.destination}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Duration</span><span className="font-medium text-slate-700">{itinerary.length} days</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Travelers</span><span className="font-medium text-slate-700">{trip.travelers}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Style</span><span className="font-medium text-slate-700 capitalize">{trip.travelStyle}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Status</span><span className="font-medium text-emerald-600 capitalize">{trip.status}</span></div>
                </div>
              </motion.div>

              {/* Budget Estimator (Fuel / Public Transport / Flight) + AI Optimizer */}
              {trip.budgetBreakdown && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <Wallet size={16} className="text-[#4A5D4B]" /> Travel Cost Estimator
                  </h3>
                  <div className="space-y-2 text-xs mb-3">
                    <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                      <span className="flex items-center gap-1.5 text-slate-600"><Fuel size={13} /> Fuel / Road</span>
                      <strong>{formatMoney(trip.budgetBreakdown.travelOptions?.fuel, trip.baseCurrency)}</strong>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                      <span className="flex items-center gap-1.5 text-slate-600"><Train size={13} /> Public (Train/Bus)</span>
                      <strong>{formatMoney(trip.budgetBreakdown.travelOptions?.publicTransport, trip.baseCurrency)}</strong>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                      <span className="flex items-center gap-1.5 text-slate-600"><Plane size={13} /> Flights</span>
                      <strong>{formatMoney(trip.budgetBreakdown.travelOptions?.flight, trip.baseCurrency)}</strong>
                    </div>
                  </div>
                  <div className="border-t border-slate-100 pt-2.5 text-xs space-y-1 text-slate-600">
                    <div className="flex justify-between"><span>Stays</span><span>{formatMoney(trip.budgetBreakdown.stayEstimate, trip.baseCurrency)}</span></div>
                    <div className="flex justify-between"><span>Food</span><span>{formatMoney(trip.budgetBreakdown.foodEstimate, trip.baseCurrency)}</span></div>
                    <div className="flex justify-between"><span>Activities</span><span>{formatMoney(trip.budgetBreakdown.activitiesEstimate, trip.baseCurrency)}</span></div>
                    <div className="flex justify-between font-bold text-slate-800 pt-1">
                      <span>Estimated Total</span>
                      <span className="text-[#4A5D4B]">{formatMoney(trip.budgetBreakdown.totalEstimatedCost, trip.baseCurrency)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* AI Budget Optimizer */}
              {trip.budgetOptimizations && trip.budgetOptimizations.length > 0 && (
                <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-5 shadow-sm print:hidden">
                  <h3 className="text-sm font-bold text-emerald-900 mb-3 flex items-center gap-2">
                    <Sparkles size={15} className="text-emerald-600" /> AI Budget Optimizer
                  </h3>
                  <div className="space-y-3">
                    {trip.budgetOptimizations.map((opt) => (
                      <div key={opt.id} className="bg-white rounded-xl p-3 border border-emerald-100">
                        <p className="text-xs font-bold text-slate-800">{opt.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{opt.description}</p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs font-bold text-emerald-700">
                            Save {formatMoney(opt.savings, trip.baseCurrency)}
                          </span>
                          <button
                            onClick={() => handleApplyOptimization(opt.id)}
                            disabled={applyingOptId === opt.id}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold disabled:opacity-60"
                          >
                            {applyingOptId === opt.id ? 'Applying...' : 'Apply Deal'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Local Events During Trip */}
              {trip.eventsSummary && trip.eventsSummary.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm print:hidden">
                  <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <Ticket size={16} className="text-purple-600" /> Local Events &amp; Festivals
                  </h3>
                  <div className="space-y-2.5">
                    {trip.eventsSummary.slice(0, 3).map((ev, i) => (
                      <div key={ev.id || i} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                            {ev.category}
                          </span>
                          <span className="text-[11px] text-slate-400">{ev.date}</span>
                        </div>
                        <p className="text-xs font-bold text-slate-800 mt-1">{ev.title}</p>
                        <button
                          onClick={() => handleAddEventToDay(ev)}
                          className="mt-2 text-[11px] font-semibold text-[#4A5D4B] hover:underline flex items-center gap-1"
                        >
                          <Plus size={11} /> Add to Day {currentDay.dayNumber}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={() => navigate(`/recommendations/${tripId}`)}
                className="w-full bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-2xl p-4 flex items-center justify-between hover:shadow-lg transition-all group print:hidden"
              >
                <div className="flex items-center gap-3">
                  <Sparkles size={20} />
                  <span className="font-semibold text-sm">Customize Stays &amp; Activities</span>
                </div>
                <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Swap Modal */}
      <ActivitySwapModal
        isOpen={swapModal.isOpen}
        onClose={() => setSwapModal((s) => ({ ...s, isOpen: false }))}
        dayId={swapModal.dayId}
        activityIndex={swapModal.activityIndex}
        currentActivity={swapModal.activity}
        onSwapComplete={handleSwapComplete}
      />

      {/* Add Custom Activity Modal */}
      <AnimatePresence>
        {showAddModal && currentDay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowAddModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-slate-800">Add Activity to Day {currentDay.dayNumber}</h3>
                <button onClick={() => setShowAddModal(false)} className="p-2 rounded-xl hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleAddActivity} className="space-y-3">
                <input
                  required
                  value={newActivity.title}
                  onChange={(e) => setNewActivity({ ...newActivity, title: e.target.value })}
                  placeholder="Activity title (e.g., Sunset Kayaking)"
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:border-[#8BA889] outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={newActivity.time}
                    onChange={(e) => setNewActivity({ ...newActivity, time: e.target.value })}
                    placeholder="03:00 PM"
                    className="px-4 py-3 border border-slate-200 rounded-xl text-sm focus:border-[#8BA889] outline-none"
                  />
                  <select
                    value={newActivity.category}
                    onChange={(e) => setNewActivity({ ...newActivity, category: e.target.value })}
                    className="px-4 py-3 border border-slate-200 rounded-xl text-sm focus:border-[#8BA889] outline-none"
                  >
                    {Object.entries(CATEGORY_CONFIG).map(([key, val]) => (
                      <option key={key} value={key}>{val.label}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={newActivity.location}
                    onChange={(e) => setNewActivity({ ...newActivity, location: e.target.value })}
                    placeholder="Location"
                    className="px-4 py-3 border border-slate-200 rounded-xl text-sm focus:border-[#8BA889] outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newActivity.estimatedCost}
                    onChange={(e) => setNewActivity({ ...newActivity, estimatedCost: Number(e.target.value) })}
                    placeholder={`Cost (${getCurrencySymbol(trip.baseCurrency)})`}
                    className="px-4 py-3 border border-slate-200 rounded-xl text-sm focus:border-[#8BA889] outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  value={newActivity.description}
                  onChange={(e) => setNewActivity({ ...newActivity, description: e.target.value })}
                  placeholder="Description or plans"
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:border-[#8BA889] outline-none resize-none"
                />
                <input
                  value={newActivity.notes}
                  onChange={(e) => setNewActivity({ ...newActivity, notes: e.target.value })}
                  placeholder="Personal note (optional)"
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:border-[#8BA889] outline-none"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAddModal(false)} className="px-5 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold">
                    Cancel
                  </button>
                  <button type="submit" disabled={isAdding} className="px-6 py-2.5 bg-[#4A5D4B] text-white rounded-xl text-sm font-semibold flex items-center gap-2 disabled:opacity-60">
                    {isAdding ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                    Add Activity
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Modal */}
      <AnimatePresence>
        {showShareModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowShareModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xl font-bold text-slate-800">Share Itinerary</h3>
                <button onClick={() => setShowShareModal(false)} className="p-2 rounded-xl hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>
              <p className="text-sm text-slate-500 mb-4">
                Anyone with this read-only link can view your {trip.destination} itinerary.
              </p>
              {isSharing ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="w-6 h-6 animate-spin text-[#4A5D4B]" />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      value={shareUrl}
                      className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(shareUrl);
                        toast.success('Share link copied to clipboard!');
                      }}
                      className="px-4 py-2.5 bg-[#4A5D4B] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Copy size={14} /> Copy
                    </button>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                    <button onClick={handleRevokeShare} className="text-xs text-red-600 hover:underline font-medium">
                      Disable Public Link
                    </button>
                    <button onClick={() => setShowShareModal(false)} className="px-4 py-2 bg-slate-100 rounded-xl text-xs font-semibold">
                      Done
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TripDetailPage;
