import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plane, Hotel, Ticket, Utensils, Car, MapPin, Calendar,
  Download, CheckCircle, XCircle, AlertCircle, CreditCard,
  Receipt, Filter, Search, Plus, Trash2, X, Loader2, Compass
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { bookingApi } from '../../apis/bookingApi';
import type { BookingDetail, BookingStats, BookingType, BookingStatus } from '../../apis/bookingApi';
import { tripApi } from '../../apis/tripApi';
import type { TripDetail } from '../../apis/tripApi';
import { useAuth } from '../../context/auth-context';
import { useToast } from '../../context/toast-context';
import { formatMoney } from '../../utils/currency';
import { getErrorMessage } from '../../utils/error';

const TYPE_ICONS: Record<BookingType, React.ElementType> = {
  flight: Plane,
  hotel: Hotel,
  activity: Ticket,
  food: Utensils,
  transport: Car,
};

const BookingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [bookings, setBookings] = useState<BookingDetail[]>([]);
  const [stats, setStats] = useState<BookingStats>({
    totalBookings: 0,
    totalSpent: 0,
    confirmedCount: 0,
    pendingCount: 0,
    completedCount: 0,
    cancelledCount: 0,
  });
  const [trips, setTrips] = useState<TripDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Add booking modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newBooking, setNewBooking] = useState({
    tripId: '',
    type: 'hotel' as BookingType,
    title: '',
    details: '',
    date: '',
    time: '',
    price: 0,
    currency: 'INR',
    status: 'pending' as BookingStatus,
    notes: '',
  });

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<BookingDetail | null>(null);

  const fetchBookings = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await bookingApi.getBookings({
        type: typeFilter,
        status: statusFilter,
        search: searchTerm.trim() || undefined,
      });
      setBookings(res.bookings);
      setStats(res.stats);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to load bookings'));
    } finally {
      setIsLoading(false);
    }
  }, [typeFilter, statusFilter, searchTerm, toast]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  useEffect(() => {
    if (!user?.id) return;
    tripApi
      .getUserTrips(user.id)
      .then((list) => setTrips(list))
      .catch(() => {});
  }, [user?.id]);

  const handleStatusChange = async (bookingId: string, nextStatus: BookingStatus) => {
    try {
      const res = await bookingApi.updateBooking(bookingId, { status: nextStatus });
      setBookings((prev) => prev.map((b) => (b._id === bookingId ? res.booking : b)));
      toast.success(`Booking marked as ${nextStatus}`);
      fetchBookings();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update booking'));
    }
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBooking.title.trim()) {
      toast.error('Booking title is required');
      return;
    }
    setIsCreating(true);
    try {
      await bookingApi.createBooking({
        ...newBooking,
        tripId: newBooking.tripId || undefined,
        title: newBooking.title.trim(),
        price: Number(newBooking.price) || 0,
      });
      toast.success('Booking added!');
      setShowAddModal(false);
      setNewBooking({
        tripId: '',
        type: 'hotel',
        title: '',
        details: '',
        date: '',
        time: '',
        price: 0,
        currency: 'INR',
        status: 'pending',
        notes: '',
      });
      fetchBookings();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to create booking'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteBooking = async () => {
    if (!deleteTarget) return;
    try {
      await bookingApi.deleteBooking(deleteTarget._id);
      toast.info('Booking removed');
      setDeleteTarget(null);
      fetchBookings();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to delete booking'));
    }
  };

  const handleExportCsv = () => {
    if (bookings.length === 0) {
      toast.info('No bookings to export');
      return;
    }
    const headers = ['Reference', 'Type', 'Title', 'Details', 'Date', 'Time', 'Status', 'Price', 'Currency'];
    const rows = bookings.map((b) =>
      [b.bookingRef, b.type, b.title, b.details, b.date, b.time, b.status, b.price, b.currency]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bhramanai_bookings.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Bookings exported to CSV');
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-emerald-500 text-white';
      case 'completed':
        return 'bg-blue-500 text-white';
      case 'pending':
        return 'bg-amber-500 text-white';
      case 'cancelled':
        return 'bg-red-500 text-white';
      default:
        return 'bg-gray-500 text-white';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'confirmed':
      case 'completed':
        return <CheckCircle className="w-3.5 h-3.5" />;
      case 'pending':
        return <AlertCircle className="w-3.5 h-3.5" />;
      case 'cancelled':
        return <XCircle className="w-3.5 h-3.5" />;
      default:
        return null;
    }
  };

  const statCards = [
    { label: 'Total Bookings', value: stats.totalBookings, icon: Receipt, color: 'from-[#4A5D4B] to-[#8BA889]' },
    { label: 'Active Spend', value: `₹${stats.totalSpent.toLocaleString()}`, icon: CreditCard, color: 'from-blue-500 to-cyan-500' },
    { label: 'Confirmed', value: stats.confirmedCount + stats.completedCount, icon: CheckCircle, color: 'from-emerald-500 to-green-500' },
    { label: 'Pending Action', value: stats.pendingCount, icon: AlertCircle, color: 'from-amber-500 to-orange-500' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FDFCFB] via-white to-[#D6C7B1]/10 py-12">
      <div className="max-w-7xl mx-auto px-4 relative z-10">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#8BA889]/10 rounded-full mb-4">
                <Receipt className="w-4 h-4 text-[#8BA889]" />
                <span className="text-sm font-medium text-[#4A5D4B]">Your Travel Portfolio</span>
              </div>
              <h1 className="text-4xl md:text-6xl font-serif mb-2 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] bg-clip-text text-transparent">
                My Bookings
              </h1>
              <p className="text-lg text-[#2D2D2D]/60">
                Track and confirm reservations saved from your trips and recommendations
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleExportCsv}
                className="px-5 py-3 bg-white border-2 border-[#8BA889] text-[#4A5D4B] rounded-xl font-medium hover:bg-[#8BA889]/10 transition-all flex items-center gap-2 text-sm"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-5 py-3 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-xl font-medium shadow-lg hover:shadow-xl transition-all flex items-center gap-2 text-sm"
              >
                <Plus className="w-4 h-4" />
                Add Booking
              </button>
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {statCards.map((stat, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 shadow-sm border border-[#D6C7B1]/20 text-center">
              <div className={`w-12 h-12 bg-gradient-to-br ${stat.color} rounded-xl flex items-center justify-center mx-auto mb-3`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
              <p className="text-2xl font-bold text-[#2D2D2D]">{stat.value}</p>
              <p className="text-sm text-[#2D2D2D]/60">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#D6C7B1]/20 mb-8 space-y-3">
          <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
            <div className="flex flex-wrap gap-2">
              {['all', 'flight', 'hotel', 'activity', 'food', 'transport'].map((filter) => (
                <button
                  key={filter}
                  onClick={() => setTypeFilter(filter)}
                  className={`px-4 py-2 rounded-xl text-sm capitalize transition-all flex items-center gap-1.5 ${
                    typeFilter === filter
                      ? 'bg-[#4A5D4B] text-white shadow'
                      : 'bg-gray-100 text-[#2D2D2D]/70 hover:bg-gray-200'
                  }`}
                >
                  {filter === 'all' && <Filter className="w-3.5 h-3.5" />}
                  {filter}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:border-[#8BA889] outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <div className="relative flex-1 md:flex-initial">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2D2D2D]/40" />
                <input
                  type="text"
                  placeholder="Search title or ref..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:border-[#8BA889] focus:outline-none w-full md:w-56 text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bookings List */}
        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-10 h-10 text-[#8BA889] animate-spin" />
          </div>
        ) : bookings.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-[#D6C7B1]/20">
            <div className="w-20 h-20 bg-[#8BA889]/10 rounded-full flex items-center justify-center mx-auto mb-5">
              <Compass className="w-9 h-9 text-[#8BA889]" />
            </div>
            <h3 className="text-2xl font-serif mb-2">No bookings yet</h3>
            <p className="text-[#2D2D2D]/60 max-w-md mx-auto mb-6">
              Select hotels and activities from a trip&apos;s Recommendations page or add a booking manually to track everything in one place.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => navigate('/trips')}
                className="px-6 py-3 border-2 border-[#8BA889] text-[#4A5D4B] rounded-xl font-semibold text-sm"
              >
                Browse My Trips
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-6 py-3 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-xl font-semibold text-sm shadow"
              >
                + Add Booking
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const Icon = TYPE_ICONS[booking.type] || Ticket;
              const linkedTrip = typeof booking.tripId === 'object' ? booking.tripId : null;

              return (
                <motion.div
                  key={booking._id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-2xl border border-[#D6C7B1]/25 p-5 shadow-sm hover:shadow-md transition-all"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-[#8BA889]/15 flex items-center justify-center shrink-0">
                        <Icon className="w-6 h-6 text-[#4A5D4B]" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h3 className="text-lg font-bold text-[#2D2D2D]">{booking.title}</h3>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${getStatusBadge(booking.status)}`}>
                            {getStatusIcon(booking.status)}
                            {booking.status}
                          </span>
                          <span className="text-xs font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                            {booking.bookingRef}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-[#2D2D2D]/60">
                          {booking.details && (
                            <span className="flex items-center gap-1">
                              <MapPin size={13} /> {booking.details}
                            </span>
                          )}
                          {booking.date && (
                            <span className="flex items-center gap-1">
                              <Calendar size={13} /> {booking.date} {booking.time ? `· ${booking.time}` : ''}
                            </span>
                          )}
                          {linkedTrip && (
                            <button
                              onClick={() => navigate(`/trip/${linkedTrip._id}`)}
                              className="text-xs font-semibold text-[#4A5D4B] hover:underline"
                            >
                              Trip: {linkedTrip.destination} →
                            </button>
                          )}
                        </div>
                        {booking.notes && (
                          <p className="text-xs text-[#2D2D2D]/70 mt-2 bg-[#FDFCFB] px-3 py-1.5 rounded-lg border border-gray-100">
                            {booking.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 md:justify-end">
                      <div className="text-right mr-2">
                        <p className="text-xl font-bold text-[#4A5D4B]">{formatMoney(booking.price, booking.currency)}</p>
                        <p className="text-xs text-[#2D2D2D]/40 capitalize">{booking.type}</p>
                      </div>

                      {booking.status === 'pending' && (
                        <button
                          onClick={() => handleStatusChange(booking._id, 'confirmed')}
                          className="px-3.5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700"
                        >
                          Confirm
                        </button>
                      )}
                      {booking.status === 'confirmed' && (
                        <button
                          onClick={() => handleStatusChange(booking._id, 'completed')}
                          className="px-3.5 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700"
                        >
                          Mark Used
                        </button>
                      )}
                      {booking.status !== 'cancelled' && booking.status !== 'completed' && (
                        <button
                          onClick={() => handleStatusChange(booking._id, 'cancelled')}
                          className="px-3.5 py-2 border border-red-200 text-red-600 rounded-xl text-xs font-semibold hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTarget(booking)}
                        className="p-2 text-slate-400 hover:text-red-600 rounded-xl hover:bg-red-50 transition-colors"
                        title="Delete booking"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Booking Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowAddModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-[#2D2D2D]">Add Booking</h3>
                <button onClick={() => setShowAddModal(false)} className="p-2 rounded-xl hover:bg-gray-100">
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateBooking} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={newBooking.type}
                    onChange={(e) => setNewBooking({ ...newBooking, type: e.target.value as BookingType })}
                    className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                  >
                    <option value="flight">Flight</option>
                    <option value="hotel">Hotel</option>
                    <option value="activity">Activity</option>
                    <option value="food">Dining</option>
                    <option value="transport">Transport</option>
                  </select>
                  <select
                    value={newBooking.tripId}
                    onChange={(e) => setNewBooking({ ...newBooking, tripId: e.target.value })}
                    className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                  >
                    <option value="">No linked trip</option>
                    {trips.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.destination}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  required
                  value={newBooking.title}
                  onChange={(e) => setNewBooking({ ...newBooking, title: e.target.value })}
                  placeholder="Title (e.g., Taj Resort Goa / IndiGo 6E-204)"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                />
                <input
                  value={newBooking.details}
                  onChange={(e) => setNewBooking({ ...newBooking, details: e.target.value })}
                  placeholder="Route or Location"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={newBooking.date}
                    onChange={(e) => setNewBooking({ ...newBooking, date: e.target.value })}
                    placeholder="Date (e.g., Dec 20, 2026)"
                    className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                  />
                  <input
                    value={newBooking.time}
                    onChange={(e) => setNewBooking({ ...newBooking, time: e.target.value })}
                    placeholder="Time (e.g., 10:30 AM)"
                    className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <input
                    type="number"
                    min={0}
                    value={newBooking.price}
                    onChange={(e) => setNewBooking({ ...newBooking, price: Number(e.target.value) })}
                    placeholder="Price"
                    className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                  />
                  <select
                    value={newBooking.currency}
                    onChange={(e) => setNewBooking({ ...newBooking, currency: e.target.value })}
                    className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                  <select
                    value={newBooking.status}
                    onChange={(e) => setNewBooking({ ...newBooking, status: e.target.value as BookingStatus })}
                    className="px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                  </select>
                </div>
                <input
                  value={newBooking.notes}
                  onChange={(e) => setNewBooking({ ...newBooking, notes: e.target.value })}
                  placeholder="Booking notes or PNR (optional)"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#8BA889]"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAddModal(false)} className="px-5 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold">
                    Cancel
                  </button>
                  <button type="submit" disabled={isCreating} className="px-6 py-2.5 bg-[#4A5D4B] text-white rounded-xl text-sm font-semibold disabled:opacity-60">
                    {isCreating ? 'Saving...' : 'Save Booking'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Booking Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setDeleteTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6"
            >
              <h3 className="text-lg font-bold text-[#2D2D2D] mb-2">Delete Booking?</h3>
              <p className="text-sm text-[#2D2D2D]/70 mb-6">
                Remove <strong>{deleteTarget.title}</strong> ({deleteTarget.bookingRef}) from your bookings?
              </p>
              <div className="flex justify-end gap-2">
                <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button onClick={handleDeleteBooking} className="px-4 py-2 bg-red-600 text-white rounded-xl text-sm font-semibold">
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default BookingPage;
