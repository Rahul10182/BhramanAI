import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles, ArrowRight, Globe, Calendar, Users, Zap,
  MessageSquare, CheckCircle, SlidersHorizontal, Compass, GitCompare, Cpu
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim()) {
      const chatId = crypto.randomUUID();
      navigate(`/chat/${chatId}`, { state: { initialMessage: prompt.trim() } });
    } else {
      navigate('/planner');
    }
  };

  const examplePrompts = [
    'Plan a 5-day romantic trip to Paris from Delhi with ₹150000 budget',
    'Plan a 7-day adventure in Bali for 2 travelers',
    '3-day cultural tour of Jaipur from Mumbai',
    'Weekend getaway to Goa for 4 friends',
  ];

  return (
    <div className="min-h-screen bg-[#FDFCFB]">
      {/* Hero Section */}
      <section className="relative min-h-[calc(100vh-5rem)] flex items-center justify-center px-6 py-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#FDFCFB] via-white to-[#D6C7B1]/20" />
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#8BA889]/10 rounded-full shadow-sm mb-6">
              <Sparkles className="w-4 h-4 text-[#8BA889]" />
              <span className="text-sm font-semibold text-[#4A5D4B]">AI-Powered Trip Concierge</span>
            </div>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-7xl font-serif mb-6 leading-tight text-[#2D2D2D]"
          >
            Describe Your Dream
            <span className="text-[#8BA889] block">Trip &amp; Manage Every Step</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg md:text-xl text-[#2D2D2D]/60 max-w-2xl mx-auto mb-10"
          >
            Tell BhramanAI where you want to go — get a personalized day-by-day itinerary, customize activities, track bookings, and share your plan.
          </motion.p>

          {/* AI Prompt Input */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-[#8BA889] to-[#D6C7B1] rounded-2xl blur-lg opacity-30 group-hover:opacity-50 transition duration-500" />
                <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center bg-white rounded-2xl shadow-2xl p-2 gap-2">
                  <div className="flex items-center flex-1">
                    <MessageSquare className="w-5 h-5 text-[#8BA889] ml-3 shrink-0" />
                    <input
                      type="text"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="E.g., Plan a 5-day trip to Goa from Mumbai for 2 people, budget ₹50,000..."
                      className="flex-1 px-4 py-3.5 outline-none text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 bg-transparent text-sm sm:text-base"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-7 py-3.5 bg-gradient-to-r from-[#4A5D4B] to-[#8BA889] text-white rounded-xl font-semibold hover:shadow-lg transition-all flex items-center justify-center gap-2 shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    Start Planning
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </form>

            <div className="flex flex-wrap justify-center gap-2.5 mt-6">
              {examplePrompts.map((example, i) => (
                <button
                  key={i}
                  onClick={() => {
                    const chatId = crypto.randomUUID();
                    navigate(`/chat/${chatId}`, { state: { initialMessage: example } });
                  }}
                  className="px-4 py-2 bg-white rounded-full text-xs sm:text-sm text-[#2D2D2D]/70 hover:bg-[#8BA889]/10 hover:text-[#4A5D4B] transition-all border border-[#D6C7B1]/40"
                >
                  {example}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap justify-center gap-3 mt-8">
              <button
                onClick={() => navigate('/planner')}
                className="px-5 py-3 bg-white border-2 border-[#8BA889]/40 text-[#4A5D4B] rounded-xl font-semibold hover:bg-[#8BA889]/10 transition-all flex items-center gap-2 text-sm"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Step-by-Step Trip Wizard
              </button>
              <button
                onClick={() => navigate('/compare')}
                className="px-5 py-3 bg-white border-2 border-[#8BA889]/40 text-[#4A5D4B] rounded-xl font-semibold hover:bg-[#8BA889]/10 transition-all flex items-center gap-2 text-sm"
              >
                <GitCompare className="w-4 h-4" />
                Compare Destinations
              </button>
              <button
                onClick={() => navigate('/agents')}
                className="px-5 py-3 bg-white border-2 border-[#8BA889]/40 text-[#4A5D4B] rounded-xl font-semibold hover:bg-[#8BA889]/10 transition-all flex items-center gap-2 text-sm"
              >
                <Cpu className="w-4 h-4" />
                Weather, Maps, Events &amp; Budget Tools
              </button>
              <button
                onClick={() => navigate('/trips')}
                className="px-5 py-3 bg-white border-2 border-[#D6C7B1]/40 text-[#2D2D2D]/70 rounded-xl font-semibold hover:border-[#8BA889] hover:text-[#4A5D4B] transition-all flex items-center gap-2 text-sm"
              >
                <Compass className="w-4 h-4" />
                My Trips
              </button>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="flex flex-wrap justify-center gap-8 mt-14">
            {[
              { value: 'End-to-End', label: 'Plan to Booking', icon: CheckCircle },
              { value: 'Multi-Agent', label: 'AI Orchestration', icon: Zap },
              { value: 'Real-Time', label: 'Weather & Routes', icon: Globe },
              { value: 'Live Sync', label: 'Calendar & Sharing', icon: Calendar },
            ].map((stat, i) => (
              <div key={i} className="text-center">
                <div className="text-xl font-bold text-[#4A5D4B]">{stat.value}</div>
                <div className="text-xs text-[#2D2D2D]/50 flex items-center gap-1 justify-center mt-0.5">
                  <stat.icon size={13} /> {stat.label}
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Workflow Steps Section */}
      <section className="py-20 px-6 bg-white border-t border-[#D6C7B1]/20">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-serif mb-3 text-[#2D2D2D]">Complete Travel Workflow</h2>
            <p className="text-[#2D2D2D]/60">From initial inspiration to a managed, bookable, shareable trip</p>
          </div>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              { step: '01', title: 'Chat or Configure', desc: 'Describe your trip in natural language or use the guided wizard', icon: MessageSquare },
              { step: '02', title: 'AI Crafts Itinerary', desc: 'Multi-agent pipeline researches flights, hotels, food & weather', icon: Sparkles },
              { step: '03', title: 'Customize & Book', desc: 'Swap activities, pick hotels, and turn recommendations into bookings', icon: Users },
              { step: '04', title: 'Track & Share', desc: 'Check off completed activities, manage budget & share your trip link', icon: Calendar },
            ].map((item, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -6 }}
                className="relative text-center p-7 bg-[#FDFCFB] rounded-2xl shadow-sm hover:shadow-xl transition-all border border-[#D6C7B1]/30"
              >
                <div className="w-16 h-16 bg-[#8BA889]/10 rounded-2xl flex items-center justify-center mx-auto mb-5">
                  <item.icon className="w-8 h-8 text-[#8BA889]" />
                </div>
                <span className="inline-block text-xs font-bold text-[#4A5D4B] bg-[#8BA889]/15 px-2.5 py-0.5 rounded-full mb-2">
                  Step {item.step}
                </span>
                <h3 className="text-lg font-bold mb-2 text-[#2D2D2D]">{item.title}</h3>
                <p className="text-sm text-[#2D2D2D]/60">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
