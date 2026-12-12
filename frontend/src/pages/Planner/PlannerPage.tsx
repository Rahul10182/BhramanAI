import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar, DollarSign, MapPin, Loader2, Sparkles, Heart,
  CheckCircle, Plane, Hotel, Train, ArrowRight, Coffee,
  Mountain, Building, Utensils, Camera, Music, Navigation
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { tripApi } from '../../apis/tripApi';
import { useToast } from '../../context/toast-context';
import { getCurrencySymbol } from '../../utils/currency';
import { getErrorMessage } from '../../utils/error';

const getInitialDates = () => {
  const now = new Date();
  const end = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);
  return {
    today: now.toISOString().split('T')[0],
    defaultEnd: end.toISOString().split('T')[0],
  };
};

const PlannerPage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [{ today, defaultEnd }] = useState(getInitialDates);

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    source: 'Delhi',
    destination: '',
    startDate: today,
    endDate: defaultEnd,
    budget: 50000,
    baseCurrency: 'INR',
    travelers: 2,
    interests: [] as string[],
  });

  const interestsList = [
    { name: 'Adventure', icon: Mountain },
    { name: 'Culture', icon: Building },
    { name: 'Food', icon: Utensils },
    { name: 'Nature', icon: Coffee },
    { name: 'Romantic', icon: Heart },
    { name: 'Nightlife', icon: Music },
    { name: 'Photography', icon: Camera },
  ];

  const popularDestinations = [
    { name: 'Goa, India', image: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=600', vibe: 'Coastal' },
    { name: 'Bali, Indonesia', image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600', vibe: 'Tropical' },
    { name: 'Paris, France', image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600', vibe: 'Romantic' },
    { name: 'Tokyo, Japan', image: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600', vibe: 'Futuristic' },
  ];

  const steps = [
    { number: 1, title: 'Route', icon: MapPin, desc: 'Where to?' },
    { number: 2, title: 'Dates', icon: Calendar, desc: 'When?' },
    { number: 3, title: 'Budget', icon: DollarSign, desc: 'Plan spend' },
    { number: 4, title: 'Style', icon: Heart, desc: 'Your vibe' },
  ];

  const handleNext = () => {
    if (step === 1) {
      if (!formData.destination.trim()) {
        toast.error('Please enter or select a destination');
        return;
      }
      if (!formData.source.trim()) {
        toast.error('Please enter your departure city');
        return;
      }
    }
    if (step === 2) {
      if (!formData.startDate || !formData.endDate) {
        toast.error('Please select both start and end dates');
        return;
      }
      if (new Date(formData.endDate) < new Date(formData.startDate)) {
        toast.error('End date must be on or after start date');
        return;
      }
    }
    setStep((s) => s + 1);
  };

  const handleGenerate = async () => {
    if (!formData.destination.trim()) {
      toast.error('Destination is required');
      return;
    }

    setLoading(true);
    try {
      const travelStyle =
        formData.interests.length > 0 ? formData.interests.join(', ').toLowerCase() : 'balanced';

      const response = await tripApi.planTrip({
        destination: formData.destination.trim(),
        source: formData.source.trim() || 'DEL',
        start_date: formData.startDate,
        endDate: formData.endDate,
        budget: Number(formData.budget),
        travelers: Number(formData.travelers),
        travelStyle,
        baseCurrency: formData.baseCurrency,
      });

      toast.success('AI trip planning started! Tracking live progress...');
      navigate(`/trip/${response.tripId}`);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to start trip planning'));
      setLoading(false);
    }
  };

  const sym = getCurrencySymbol(formData.baseCurrency);
  const minBudget = formData.baseCurrency === 'INR' ? 5000 : 200;
  const maxBudget = formData.baseCurrency === 'INR' ? 500000 : 15000;
  const budgetStep = formData.baseCurrency === 'INR' ? 2500 : 100;

  return (
    <div className="min-h-screen bg-[#FDFCFB] py-12">
      <div className="max-w-6xl mx-auto px-4">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#8BA889]/10 rounded-full mb-6">
            <Sparkles className="w-4 h-4 text-[#8BA889]" />
            <span className="text-sm font-medium text-[#4A5D4B]">AI-Powered Planning</span>
          </div>
          <h1 className="text-4xl md:text-6xl font-serif mb-4">
            Design Your <span className="text-[#8BA889]">Journey</span>
          </h1>
          <p className="text-lg text-[#2D2D2D]/60">Configure your trip parameters and let our multi-agent AI build your itinerary</p>
        </motion.div>

        {/* Steps Indicator */}
        <div className="flex justify-between max-w-3xl mx-auto mb-12">
          {steps.map((s, idx) => (
            <div key={idx} className="flex-1 text-center">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto transition-all ${
                  step > s.number
                    ? 'bg-[#8BA889] text-white'
                    : step === s.number
                    ? 'bg-[#4A5D4B] text-white shadow-lg'
                    : 'bg-gray-200 text-gray-400'
                }`}
              >
                {step > s.number ? <CheckCircle className="w-5 h-5" /> : s.number}
              </div>
              <p className="text-xs text-[#2D2D2D]/50 mt-2">{s.desc}</p>
              <p className="text-sm font-semibold text-[#4A5D4B]">{s.title}</p>
            </div>
          ))}
        </div>

        {/* Form Card */}
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-3xl shadow-xl border border-[#D6C7B1]/20 overflow-hidden">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="step1" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} className="p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 bg-[#8BA889] rounded-xl flex items-center justify-center">
                    <MapPin className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">Where&apos;s your next adventure?</h2>
                    <p className="text-[#2D2D2D]/60">Enter your departure city and destination</p>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-[#2D2D2D]/70 mb-2 flex items-center gap-1.5">
                      <Navigation size={14} className="text-[#8BA889]" /> Departure City
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Delhi, Mumbai, New York"
                      value={formData.source}
                      onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                      className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-[#8BA889] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#2D2D2D]/70 mb-2 flex items-center gap-1.5">
                      <MapPin size={14} className="text-[#8BA889]" /> Destination
                    </label>
                    <input
                      type="text"
                      placeholder="Search for a city, country..."
                      value={formData.destination}
                      onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                      className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-[#8BA889] outline-none"
                    />
                  </div>
                </div>

                <p className="text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]/40 mb-3">Popular Destinations</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                  {popularDestinations.map((dest, idx) => (
                    <div
                      key={idx}
                      onClick={() => setFormData({ ...formData, destination: dest.name })}
                      className={`relative rounded-xl overflow-hidden h-28 cursor-pointer group border-2 transition-all ${
                        formData.destination === dest.name ? 'border-[#4A5D4B] ring-2 ring-[#8BA889]/40' : 'border-transparent'
                      }`}
                    >
                      <img src={dest.image} alt={dest.name} className="w-full h-full object-cover group-hover:scale-110 transition" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                      <div className="absolute bottom-2 left-2 text-white">
                        <p className="text-sm font-semibold">{dest.name}</p>
                        <p className="text-xs text-white/80">{dest.vibe}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={handleNext}
                  className="w-full py-4 bg-[#8BA889] text-white rounded-xl font-semibold hover:bg-[#4A5D4B] transition flex items-center justify-center gap-2"
                >
                  Continue <ArrowRight size={18} />
                </button>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="step2" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} className="p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 bg-[#8BA889] rounded-xl flex items-center justify-center">
                    <Calendar className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">When are you traveling?</h2>
                    <p className="text-[#2D2D2D]/60">Select your departure and return dates</p>
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4 mb-8">
                  <div>
                    <label className="block text-sm font-medium text-[#2D2D2D]/70 mb-2">Start Date</label>
                    <input
                      type="date"
                      value={formData.startDate}
                      min={today}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-[#8BA889] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#2D2D2D]/70 mb-2">End Date</label>
                    <input
                      type="date"
                      value={formData.endDate}
                      min={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-[#8BA889] outline-none"
                    />
                  </div>
                </div>
                <div className="flex gap-4">
                  <button onClick={() => setStep(1)} className="flex-1 py-4 border-2 border-[#8BA889] text-[#4A5D4B] rounded-xl font-semibold hover:bg-[#8BA889]/10 transition">
                    Back
                  </button>
                  <button onClick={handleNext} className="flex-1 py-4 bg-[#8BA889] text-white rounded-xl font-semibold hover:bg-[#4A5D4B] transition">
                    Continue
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="step3" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} className="p-8">
                <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-[#8BA889] rounded-xl flex items-center justify-center">
                      <DollarSign className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold">Plan Your Budget</h2>
                      <p className="text-[#2D2D2D]/60">Set your currency, budget, and group size</p>
                    </div>
                  </div>

                  <select
                    value={formData.baseCurrency}
                    onChange={(e) => {
                      const nextCurr = e.target.value;
                      setFormData({
                        ...formData,
                        baseCurrency: nextCurr,
                        budget: nextCurr === 'INR' ? 50000 : 2000,
                      });
                    }}
                    className="px-4 py-2 border-2 border-gray-200 rounded-xl font-semibold text-sm focus:border-[#8BA889] outline-none"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>

                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <label>Total Budget</label>
                    <span className="font-bold text-xl text-[#4A5D4B]">{sym}{formData.budget.toLocaleString()}</span>
                  </div>
                  <input
                    type="range"
                    min={minBudget}
                    max={maxBudget}
                    step={budgetStep}
                    value={formData.budget}
                    onChange={(e) => setFormData({ ...formData, budget: parseInt(e.target.value, 10) })}
                    className="w-full"
                  />
                  <div className="flex justify-between text-sm text-[#2D2D2D]/50 mt-2">
                    <span>{sym}{minBudget.toLocaleString()}</span>
                    <span>{sym}{maxBudget.toLocaleString()}+</span>
                  </div>
                </div>

                <div className="mb-8">
                  <label className="block mb-3 font-medium">Travelers</label>
                  <div className="flex flex-wrap gap-3">
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setFormData({ ...formData, travelers: num })}
                        className={`w-12 h-12 rounded-xl border-2 font-semibold transition ${
                          formData.travelers === num
                            ? 'border-[#8BA889] bg-[#8BA889]/10 text-[#4A5D4B]'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-4">
                  <button onClick={() => setStep(2)} className="flex-1 py-4 border-2 border-[#8BA889] text-[#4A5D4B] rounded-xl font-semibold">
                    Back
                  </button>
                  <button onClick={handleNext} className="flex-1 py-4 bg-[#8BA889] text-white rounded-xl font-semibold hover:bg-[#4A5D4B] transition">
                    Continue
                  </button>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="step4" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} className="p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 bg-[#8BA889] rounded-xl flex items-center justify-center">
                    <Heart className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">What do you love?</h2>
                    <p className="text-[#2D2D2D]/60">Select interests to personalize your itinerary</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
                  {interestsList.map((interest) => {
                    const selected = formData.interests.includes(interest.name);
                    return (
                      <button
                        key={interest.name}
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            interests: selected
                              ? formData.interests.filter((i) => i !== interest.name)
                              : [...formData.interests, interest.name],
                          })
                        }
                        className={`p-4 rounded-xl border-2 transition flex flex-col items-center gap-2 ${
                          selected
                            ? 'border-[#8BA889] bg-[#8BA889]/10 text-[#4A5D4B] font-semibold'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <interest.icon className="w-6 h-6" />
                        <span className="text-sm">{interest.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Trip Summary Preview */}
                <div className="bg-[#FDFCFB] border border-[#D6C7B1]/30 rounded-2xl p-4 mb-6 text-sm text-[#2D2D2D]/80 flex flex-wrap gap-4 justify-between">
                  <span><strong>Route:</strong> {formData.source} → {formData.destination}</span>
                  <span><strong>Dates:</strong> {formData.startDate} to {formData.endDate}</span>
                  <span><strong>Budget:</strong> {sym}{formData.budget.toLocaleString()} ({formData.travelers} travelers)</span>
                </div>

                <div className="flex gap-4">
                  <button onClick={() => setStep(3)} disabled={loading} className="flex-1 py-4 border-2 border-[#8BA889] text-[#4A5D4B] rounded-xl font-semibold disabled:opacity-50">
                    Back
                  </button>
                  <button
                    onClick={handleGenerate}
                    disabled={loading}
                    className="flex-1 py-4 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-xl font-semibold flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all disabled:opacity-60"
                  >
                    {loading ? <><Loader2 className="animate-spin" /> Starting AI Planner...</> : <><Sparkles size={18} /> Generate Itinerary</>}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6 mt-12">
          {[
            { icon: Plane, title: 'Smart Flight Research', desc: 'Nearest hubs & route analysis' },
            { icon: Hotel, title: 'Curated Stays', desc: 'Tailored to your style & budget' },
            { icon: Train, title: 'Local Logistics', desc: 'Weather & travel-time aware' },
          ].map((item, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 text-center border border-[#D6C7B1]/20 shadow-sm">
              <item.icon className="w-10 h-10 text-[#8BA889] mx-auto mb-3" />
              <h3 className="font-semibold">{item.title}</h3>
              <p className="text-sm text-[#2D2D2D]/50">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        input[type="range"] { -webkit-appearance: none; background: #E5E7EB; height: 6px; border-radius: 5px; }
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; background: #8BA889; border-radius: 50%; cursor: pointer; }
      `}</style>
    </div>
  );
};

export default PlannerPage;
