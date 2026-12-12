import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar, Clock, Users, Share2, ChevronRight, CheckCircle,
  TrendingUp, Award, Compass, MapPin, Trash2, Search, Sparkles, X, AlertTriangle
} from 'lucide-react';
import { tripApi } from '../../apis/tripApi';
import type { TripDetail } from '../../apis/tripApi';
import { useAuth } from '../../context/auth-context';
import { useToast } from '../../context/toast-context';
import { formatMoney } from '../../utils/currency';
import { getErrorMessage } from '../../utils/error';

const TripPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [selectedTrip, setSelectedTrip] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [trips, setTrips] = useState<TripDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TripDetail | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchTrips = useCallback(async () => {
    if (!user?.id) return;
    setIsLoading(true);
    try {
      const fetchedTrips = await tripApi.getUserTrips(user.id);
      setTrips(fetchedTrips);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Failed to load trips'));
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    fetchTrips();
  }, [fetchTrips]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'booked':
        return 'bg-emerald-500';
      case 'completed':
        return 'bg-blue-500';
      case 'planning':
        return 'bg-amber-500';
      case 'failed':
        return 'bg-red-500';
      default:
        return 'bg-slate-500';
    }
  };

  const handleShareTrip = async (e: React.MouseEvent, tripId: string) => {
    e.stopPropagation();
    try {
      const res = await tripApi.shareTrip(tripId);
      const url = `${window.location.origin}/shared/${res.shareToken}`;
      await navigator.clipboard.writeText(url);
      toast.success('Public itinerary link copied to clipboard!');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to generate share link'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await tripApi.deleteTrip(deleteTarget._id);
      setTrips((prev) => prev.filter((t) => t._id !== deleteTarget._id));
      toast.success(`Deleted "${deleteTarget.destination}" trip`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to delete trip'));
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredTrips = trips.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        t.destination.toLowerCase().includes(q) ||
        (t.source || '').toLowerCase().includes(q) ||
        t.travelStyle.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Real calculated stats from DB trips
  const uniqueDestinations = new Set(trips.map((t) => t.destination.trim().toLowerCase())).size;
  const totalDaysPlanned = trips.reduce((sum, t) => {
    const diff = Math.max(
      1,
      Math.round((new Date(t.endDate).getTime() - new Date(t.start_date).getTime()) / (1000 * 3600 * 24)) + 1
    );
    return sum + diff;
  }, 0);
  const bookedOrDoneCount = trips.filter((t) => t.status === 'booked' || t.status === 'completed').length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FDFCFB] via-white to-[#D6C7B1]/10 py-12">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-40 left-10 w-64 h-64 bg-[#8BA889]/5 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-20 w-80 h-80 bg-[#D6C7B1]/10 rounded-full blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 relative z-10">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#8BA889]/10 rounded-full mb-4">
                <Compass className="w-4 h-4 text-[#8BA889]" />
                <span className="text-sm font-medium text-[#4A5D4B]">Your Journey Collection</span>
              </div>
              <h1 className="text-4xl md:text-6xl font-serif mb-2 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] bg-clip-text text-transparent">
                My Adventures
              </h1>
              <p className="text-lg text-[#2D2D2D]/60">
                {trips.length} journey{trips.length === 1 ? '' : 's'} in your portfolio
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/planner')}
                className="px-5 py-3 bg-white border-2 border-[#8BA889] text-[#4A5D4B] rounded-xl font-medium hover:bg-[#8BA889]/10 transition-all flex items-center gap-2 text-sm"
              >
                <Sparkles className="w-4 h-4" />
                Trip Wizard
              </button>
              <button
                onClick={() => navigate('/chat')}
                className="px-6 py-3 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-xl font-medium shadow-lg hover:shadow-xl transition-all flex items-center gap-2 text-sm"
              >
                <TrendingUp className="w-4 h-4" />
                Plan via AI Chat
              </button>
              <div className="flex gap-1 bg-white rounded-xl p-1 shadow-sm border border-[#D6C7B1]/20">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${
                    viewMode === 'grid' ? 'bg-[#8BA889] text-white' : 'text-[#2D2D2D]/60'
                  }`}
                >
                  Grid
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${
                    viewMode === 'list' ? 'bg-[#8BA889] text-white' : 'text-[#2D2D2D]/60'
                  }`}
                >
                  List
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Trips', value: trips.length, icon: Compass, color: 'from-[#4A5D4B] to-[#8BA889]' },
            { label: 'Destinations', value: uniqueDestinations, icon: MapPin, color: 'from-blue-500 to-cyan-500' },
            { label: 'Days Planned', value: totalDaysPlanned, icon: Calendar, color: 'from-amber-500 to-orange-500' },
            { label: 'Booked / Ready', value: bookedOrDoneCount, icon: CheckCircle, color: 'from-emerald-500 to-teal-500' },
          ].map((stat, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-5 shadow-sm border border-[#D6C7B1]/20 text-center">
              <div className={`w-11 h-11 bg-gradient-to-br ${stat.color} rounded-xl flex items-center justify-center mx-auto mb-2.5`}>
                <stat.icon className="w-5 h-5 text-white" />
              </div>
              <p className="text-2xl font-bold text-[#2D2D2D]">{stat.value}</p>
              <p className="text-xs text-[#2D2D2D]/60">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Filters & Search */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#D6C7B1]/20 mb-8 flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
          <div className="flex flex-wrap gap-2">
            {['all', 'planning', 'completed', 'booked', 'failed'].map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all ${
                  statusFilter === status
                    ? 'bg-[#4A5D4B] text-white shadow'
                    : 'bg-gray-100 text-[#2D2D2D]/70 hover:bg-gray-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2D2D2D]/40" />
            <input
              type="text"
              placeholder="Search destinations..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:border-[#8BA889] focus:outline-none w-full md:w-64 text-sm"
            />
          </div>
        </div>

        {/* Loading Skeletons */}
        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm animate-pulse">
                <div className="h-48 bg-slate-200" />
                <div className="p-6 space-y-3">
                  <div className="h-5 bg-slate-200 rounded w-2/3" />
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                  <div className="h-10 bg-slate-100 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={viewMode === 'grid' ? 'grid md:grid-cols-2 lg:grid-cols-3 gap-6' : 'space-y-4'}>
            {filteredTrips.map((trip) => {
              const tripId = trip._id;
              const days = Math.max(
                1,
                Math.round((new Date(trip.endDate).getTime() - new Date(trip.start_date).getTime()) / (1000 * 3600 * 24)) + 1
              );
              const startDateFormatted = new Date(trip.start_date).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });
              const image = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80';

              return (
                <motion.div
                  key={tripId}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group cursor-pointer"
                  onClick={() => setSelectedTrip(selectedTrip === tripId ? null : tripId)}
                >
                  <div
                    className={`bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 border border-[#D6C7B1]/20 ${
                      viewMode === 'list' ? 'flex flex-col sm:flex-row' : ''
                    }`}
                  >
                    <div className={`relative overflow-hidden ${viewMode === 'list' ? 'sm:w-52 h-48 sm:h-auto flex-shrink-0' : 'h-48'}`}>
                      <img
                        src={image}
                        alt={trip.destination}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                      <div className={`absolute top-4 right-4 px-3 py-1 rounded-full text-xs font-semibold text-white capitalize ${getStatusColor(trip.status)}`}>
                        {trip.status}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(trip);
                        }}
                        className="absolute top-4 left-4 w-8 h-8 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center hover:bg-red-50 text-slate-600 hover:text-red-600 transition-all"
                        title="Delete trip"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="text-xl font-bold text-[#2D2D2D] mb-1">{trip.destination}</h3>
                        <div className="flex items-center gap-2 text-xs text-[#2D2D2D]/60 mb-3">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{startDateFormatted}</span>
                          <span>•</span>
                          <Clock className="w-3.5 h-3.5" />
                          <span>{days} days</span>
                        </div>

                        <div className="flex flex-wrap gap-2 mb-4">
                          <span className="text-xs px-2.5 py-1 bg-[#8BA889]/10 rounded-full text-[#4A5D4B] capitalize">
                            {trip.travelStyle}
                          </span>
                          {trip.source && (
                            <span className="text-xs px-2.5 py-1 bg-[#8BA889]/10 rounded-full text-[#4A5D4B]">
                              From {trip.source}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 mb-4">
                          <div className="flex items-center gap-2 text-sm">
                            <Users className="w-4 h-4 text-[#8BA889]" />
                            <span>{trip.travelers} Traveler(s)</span>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <Award className="w-4 h-4 text-[#8BA889]" />
                            <span>{formatMoney(trip.budget, trip.baseCurrency)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/recommendations/${tripId}`);
                          }}
                          className="text-xs font-semibold text-[#4A5D4B] hover:underline"
                        >
                          Recommendations
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/trip/${tripId}`);
                          }}
                          className="text-[#4A5D4B] hover:text-[#2D2D2D] transition-colors flex items-center gap-1 text-sm font-semibold"
                        >
                          Open Itinerary
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Details */}
                  <AnimatePresence>
                    {selectedTrip === tripId && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 bg-white rounded-2xl p-5 border border-[#D6C7B1]/30 shadow-sm overflow-hidden"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="text-sm text-[#2D2D2D]/70">
                            <p className="font-semibold text-[#2D2D2D] mb-1">Quick Actions for {trip.destination}</p>
                            <p className="text-xs">Manage itinerary items, swap activities, or share with travel companions.</p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => navigate(`/trip/${tripId}`)}
                              className="px-4 py-2 bg-[#4A5D4B] text-white rounded-xl text-xs font-semibold hover:bg-[#3a4a3b]"
                            >
                              Manage Itinerary
                            </button>
                            <button
                              onClick={(e) => handleShareTrip(e, tripId)}
                              className="px-4 py-2 border border-[#8BA889] text-[#4A5D4B] rounded-xl text-xs font-semibold hover:bg-[#8BA889]/10 flex items-center gap-1.5"
                            >
                              <Share2 className="w-3.5 h-3.5" /> Copy Share Link
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredTrips.length === 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-20 bg-white rounded-3xl border border-[#D6C7B1]/20">
            <div className="w-24 h-24 bg-gradient-to-br from-[#8BA889]/15 to-[#D6C7B1]/15 rounded-full flex items-center justify-center mx-auto mb-5">
              <Compass className="w-10 h-10 text-[#8BA889]" />
            </div>
            <h3 className="text-2xl font-serif mb-2">
              {trips.length === 0 ? 'No trips yet' : 'No matching trips'}
            </h3>
            <p className="text-[#2D2D2D]/60 mb-6">
              {trips.length === 0
                ? 'Start planning your first adventure with BhramanAI'
                : 'Try adjusting your search or status filter'}
            </p>
            {trips.length === 0 && (
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => navigate('/chat')}
                  className="px-6 py-3 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-xl font-semibold shadow"
                >
                  Plan via AI Chat
                </button>
                <button
                  onClick={() => navigate('/planner')}
                  className="px-6 py-3 border-2 border-[#8BA889] text-[#4A5D4B] rounded-xl font-semibold"
                >
                  Use Trip Wizard
                </button>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !isDeleting && setDeleteTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-red-600">
                  <AlertTriangle size={20} />
                  <h3 className="text-lg font-bold">Delete Trip?</h3>
                </div>
                <button onClick={() => setDeleteTarget(null)} className="p-1.5 rounded-lg hover:bg-gray-100">
                  <X size={18} />
                </button>
              </div>
              <p className="text-sm text-[#2D2D2D]/70 mb-6">
                Are you sure you want to delete your trip to <strong>{deleteTarget.destination}</strong>? This will permanently remove its itinerary and linked bookings.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setDeleteTarget(null)}
                  disabled={isDeleting}
                  className="px-5 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="px-5 py-2.5 bg-red-600 text-white rounded-xl text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
                >
                  {isDeleting ? 'Deleting...' : 'Delete Trip'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TripPage;
