// components/chat/ChatSidebar.tsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plus, Navigation, MapPin, Calendar, Users, DollarSign,
  MessageCircle, Target, CheckCircle2, Compass, Clock, Trash2
} from 'lucide-react';
import type { ChatSidebarProps } from '../../types/chat.types';

const ChatSidebar: React.FC<ChatSidebarProps> = ({ onNewChat, onDeleteChat, extractedData, chatStatus, conversations, activeChatId }) => {
  const navigate = useNavigate();

  const getExtractedFields = () => [
    { label: 'From', value: extractedData.source, icon: Navigation, placeholder: 'Anywhere' },
    { label: 'Destination', value: extractedData.destination || extractedData.destinations?.join(', '), icon: MapPin, placeholder: 'Not set' },
    { label: 'Start Date', value: extractedData.start_date, icon: Calendar, placeholder: 'Pick a date' },
    { label: 'Travelers', value: extractedData.travelerCount, icon: Users, placeholder: '1' },
    {
      label: 'Budget',
      value: extractedData.totalBudget ? `${extractedData.baseCurrency || '₹'}${extractedData.totalBudget.toLocaleString()}` : null,
      icon: DollarSign,
      placeholder: 'Flexible',
    },
  ];

  const statusConfig = {
    idle: { color: '#8BA889', text: 'Ready to plan', icon: MessageCircle },
    chatting: { color: '#8BA889', text: 'Gathering details', icon: MessageCircle },
    planning: { color: '#D6C7B1', text: 'AI Planning', icon: Target },
    complete: { color: '#4A5D4B', text: 'Itinerary ready!', icon: CheckCircle2 },
  };

  const config = statusConfig[chatStatus];

  const formatTimeAgo = (dateStr: string) => {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'complete':
        return { bg: 'bg-[#4A5D4B]/20', text: 'text-[#8BA889]', label: '✓' };
      case 'planning':
        return { bg: 'bg-[#D6C7B1]/20', text: 'text-[#D6C7B1]', label: '⟳' };
      default:
        return { bg: 'bg-white/10', text: 'text-white/40', label: '…' };
    }
  };

  return (
    <aside className="w-[280px] lg:w-[320px] bg-gradient-to-br from-[#2D2D2D] via-[#3a3a3a] to-[#2D2D2D] flex flex-col z-10 shrink-0 hidden md:flex overflow-y-auto">
      {/* Header */}
      <div className="p-4 border-b border-white/10">
        <button
          className="w-full py-3 px-4 bg-[#8BA889]/20 hover:bg-[#8BA889]/30 backdrop-blur-sm border border-[#8BA889]/30 rounded-2xl text-white text-sm font-semibold cursor-pointer flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] group"
          onClick={onNewChat}
        >
          <Plus size={18} className="group-hover:rotate-90 transition-transform duration-300" />
          New Conversation
        </button>
      </div>

      {/* Past Conversations List */}
      {conversations.length > 0 && (
        <div className="px-4 pt-4 pb-2">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1 h-4 bg-gradient-to-b from-[#D6C7B1] to-[#8BA889] rounded-full" />
            <span className="text-white/50 text-[11px] font-bold uppercase tracking-wider">Recent Chats</span>
          </div>

          <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1 custom-scrollbar">
            {conversations.map((conv, i) => {
              const isActive = conv.chatId === activeChatId;
              const badge = getStatusBadge(conv.status);
              return (
                <motion.div
                  key={conv.chatId}
                  className={`w-full flex items-center gap-1 px-2 py-2 rounded-xl transition-all duration-200 group ${
                    isActive
                      ? 'bg-[#8BA889]/20 border border-[#8BA889]/30'
                      : 'bg-transparent hover:bg-white/5 border border-transparent'
                  }`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <button
                    type="button"
                    className="flex-1 text-left flex items-start gap-2.5 min-w-0"
                    onClick={() => navigate(`/chat/${conv.chatId}`)}
                  >
                    <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 text-[10px] ${badge.bg} ${badge.text}`}>
                      {badge.label}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm font-medium truncate ${isActive ? 'text-white' : 'text-white/70 group-hover:text-white/90'}`}>
                        {conv.title}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <Clock size={10} className="text-white/30" />
                        <span className="text-[10px] text-white/30">{formatTimeAgo(conv.updatedAt)}</span>
                      </div>
                    </div>
                  </button>
                  {onDeleteChat && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteChat(conv.chatId);
                      }}
                      className="p-1.5 rounded-lg text-white/30 hover:text-red-400 hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all shrink-0"
                      title="Delete conversation"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Trip Details Section */}
      <div className="flex-1 p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-1 h-4 bg-gradient-to-b from-[#8BA889] to-[#D6C7B1] rounded-full" />
          <span className="text-white/50 text-[11px] font-bold uppercase tracking-wider">Trip Snapshot</span>
        </div>

        <div className="space-y-3">
          {getExtractedFields().map((field, i) => (
            <motion.div
              className="group relative overflow-hidden rounded-xl bg-white/5 border border-white/10 hover:border-[#8BA889]/30 transition-all duration-300"
              key={i}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#8BA889]/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              <div className="flex items-start gap-3 p-3">
                <div className="w-8 h-8 rounded-lg bg-[#8BA889]/15 flex items-center justify-center shrink-0 text-[#8BA889]">
                  <field.icon size={15} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-medium text-white/40 mb-0.5 uppercase tracking-wider">{field.label}</div>
                  <div className={`text-sm font-medium text-white truncate ${!field.value ? 'text-white/30 italic' : ''}`}>
                    {field.value ?? field.placeholder}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Status indicator */}
        {chatStatus !== 'idle' && (
          <motion.div
            className="mt-6 p-3 rounded-xl bg-[#8BA889]/10 border border-[#8BA889]/20"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-2 text-[#8BA889]">
              <config.icon size={14} className={`${chatStatus === 'planning' ? 'animate-spin' : ''}`} />
              <span className="text-xs font-medium">{config.text}</span>
              {chatStatus === 'planning' && (
                <div className="flex gap-1 ml-auto">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#D6C7B1] animate-pulse" />
                  <div className="w-1.5 h-1.5 rounded-full bg-[#D6C7B1] animate-pulse delay-150" />
                  <div className="w-1.5 h-1.5 rounded-full bg-[#D6C7B1] animate-pulse delay-300" />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Footer */}
      <div className="p-5 border-t border-white/10">
        <div className="flex items-center gap-2 text-white/20 text-[10px]">
          <Compass size={12} />
          <span>AI-powered travel planning</span>
        </div>
      </div>
    </aside>
  );
};

export default ChatSidebar;