import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import ChatSidebar from '../../components/chat/ChatSidebar';
import ChatWindow from '../../components/chat/ChatWindow';
import { chatApi, type TripContext, type ItineraryDay, type ConversationSummary } from '../../apis/chatApi';
import type { ChatMessage } from '../../types/chat.types';
import { useAuth } from '../../context/auth-context';
import { useToast } from '../../context/toast-context';
import { getErrorMessage } from '../../utils/error';

const POLL_INTERVAL_MS = 5000;
const MAX_POLL_ATTEMPTS = 60; // 5 min max

const ChatBot: React.FC = () => {
  const { chatId } = useParams<{ chatId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const toast = useToast();
  const initialMessageSentRef = useRef(false);
  const historyLoadedRef = useRef<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [extractedData, setExtractedData] = useState<TripContext>({});
  const [chatStatus, setChatStatus] = useState<'idle' | 'chatting' | 'planning' | 'complete'>('idle');
  const [tripId, setTripId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Itinerary state
  const [itinerary, setItinerary] = useState<ItineraryDay[]>([]);
  const [activeDay, setActiveDay] = useState(1);
  const [pollMessage, setPollMessage] = useState('');

  // Conversations list for the sidebar
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);

  const chatContainerRef = useRef<HTMLDivElement>(null!);
  const inputRef = useRef<HTMLTextAreaElement>(null!);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollCountRef = useRef(0);

  // Auto-scroll to latest message
  const scrollToBottom = useCallback(() => {
    chatContainerRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading, itinerary, scrollToBottom]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // ──── Load conversation list for sidebar ────
  const loadConversations = useCallback(async () => {
    try {
      const data = await chatApi.getConversations();
      setConversations(data);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // ──── Load conversation history when chatId changes ────
  useEffect(() => {
    if (!chatId) {
      navigate(`/chat/${crypto.randomUUID()}`, { replace: true });
      return;
    }

    // Avoid reloading if we already loaded this chat
    if (historyLoadedRef.current === chatId) return;

    const loadHistory = async () => {
      try {
        const conversation = await chatApi.getConversation(chatId);

        if (conversation && conversation.messages && conversation.messages.length > 0) {
          // Restore messages from DB
          const restoredMessages: ChatMessage[] = conversation.messages.map((msg) => ({
            id: crypto.randomUUID(),
            role: msg.role,
            content: msg.content,
            timestamp: new Date(msg.timestamp),
          }));
          setMessages(restoredMessages);

          // Restore extracted data
          if (conversation.extractedData && Object.keys(conversation.extractedData).length > 0) {
            setExtractedData(conversation.extractedData);
          }

          // Restore status
          if (conversation.status === 'complete') {
            setChatStatus('complete');
            if (conversation.tripId) {
              setTripId(conversation.tripId);
              // Load the itinerary for completed trips
              try {
                const days = await chatApi.getItinerary(conversation.tripId);
                if (days.length > 0) {
                  setItinerary(days);
                  setActiveDay(1);
                }
              } catch (err) {
                console.error('Failed to load itinerary:', err);
              }
            }
          } else if (conversation.status === 'planning') {
            setChatStatus('planning');
            if (conversation.tripId) {
              setTripId(conversation.tripId);
              startPollingRef.current(conversation.tripId);
            }
          } else {
            setChatStatus('chatting');
          }
        } else {
          // New conversation — clear everything
          setMessages([]);
          setInput('');
          setExtractedData({});
          setChatStatus('idle');
          setTripId(null);
          setError(null);
          setItinerary([]);
          setActiveDay(1);
          setPollMessage('');
        }

        historyLoadedRef.current = chatId;
      } catch (err) {
        console.error('Failed to load conversation history:', err);
        // Still allow usage even if history load fails
        setMessages([]);
        setChatStatus('idle');
        historyLoadedRef.current = chatId;
      }
    };

    // Clear current state before loading
    if (pollRef.current) clearInterval(pollRef.current);
    setMessages([]);
    setInput('');
    setExtractedData({});
    setChatStatus('idle');
    setTripId(null);
    setError(null);
    setItinerary([]);
    setActiveDay(1);
    setPollMessage('');

    loadHistory();
  }, [chatId, navigate]);

  // Keep latest callbacks accessible without retriggering loadHistory / initial-message effects
  const startPollingRef = useRef<(id: string) => void>(() => {});
  const sendMessageRef = useRef<(customText: string) => void | Promise<void>>(() => {});

  // Cleanup polling on unmount
  useEffect(() => {
    startPollingRef.current = startPolling;
    sendMessageRef.current = sendMessage;
  });

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // Handle initial message from home page navigation
  useEffect(() => {
    const state = location.state as { initialMessage?: string } | null;
    if (state?.initialMessage && chatId && !initialMessageSentRef.current && messages.length === 0) {
      initialMessageSentRef.current = true;
      // Small delay to ensure component is fully mounted
      setTimeout(() => {
        sendMessageRef.current(state.initialMessage!);
      }, 300);
      // Clear the state so it doesn't re-send on re-render
      window.history.replaceState({}, document.title);
    }
  }, [chatId, location.state, messages.length]);

  // ──── Build the message history payload for the backend ────
  const buildMessagesPayload = (allMessages: ChatMessage[]) => {
    return allMessages.map((msg) => ({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
    }));
  };

  // ──── Poll for trip completion & fetch itinerary ────
  const startPolling = useCallback((id: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollCountRef.current = 0;

    const pollStages = [
      '🔍 Researching flights & routes...',
      '🏨 Finding the best hotels...',
      '🎢 Discovering activities & attractions...',
      '🍱 Locating top restaurants...',
      '🚗 Calculating distances & travel times...',
      '📝 Building your day-by-day itinerary...',
      '✨ Almost there, finalizing your plan...',
    ];

    pollRef.current = setInterval(async () => {
      pollCountRef.current += 1;

      // Update the progress message
      const stageIndex = Math.min(
        Math.floor(pollCountRef.current / 3),
        pollStages.length - 1
      );
      setPollMessage(pollStages[stageIndex]);

      if (pollCountRef.current >= MAX_POLL_ATTEMPTS) {
        clearInterval(pollRef.current!);
        pollRef.current = null;
        setPollMessage('⏳ This is taking longer than usual. The trip may still be generating in the background.');
        return;
      }

      try {
        // Check trip status
        const trip = await chatApi.getTripStatus(id);

        if (trip.status === 'completed') {
          clearInterval(pollRef.current!);
          pollRef.current = null;

          // Fetch the full itinerary
          const days = await chatApi.getItinerary(id);

          if (days.length > 0) {
            setItinerary(days);
            setActiveDay(1);
            setChatStatus('complete');
            setPollMessage('');

            // Add a completion message to chat
            setMessages((prev) => [
              ...prev,
              {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: `🎉 Your ${days.length}-day itinerary is ready! Scroll down to explore your personalized trip plan.`,
                timestamp: new Date(),
              },
            ]);

            // Refresh the sidebar conversations list
            loadConversations();
          }
        } else if (trip.status === 'failed') {
          clearInterval(pollRef.current!);
          pollRef.current = null;
          setPollMessage('');
          setError('Trip generation failed. Please try again.');
          setChatStatus('idle');
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, POLL_INTERVAL_MS);
  }, [loadConversations]);

  // ──── Send message to the backend ────
  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading || !chatId) return;

    setError(null);

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text.trim(),
      timestamp: new Date(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);

    try {
      if (!user) {
        navigate('/login', { replace: true });
        return;
      }

      const data = await chatApi.sendMessage(
        chatId,
        user.id,
        buildMessagesPayload(updatedMessages)
      );

      const aiMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.reply,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, aiMessage]);

      if (data.extractedData) {
        setExtractedData(data.extractedData);
      }

      if (data.status === 'chatting') {
        setChatStatus('chatting');
      } else if (data.status === 'planning_initiated') {
        setChatStatus('planning');
        if (data.tripId) {
          setTripId(data.tripId);
          // Start polling for completion
          startPolling(data.tripId);
        }
      }

      // Refresh the sidebar conversations list after each message
      loadConversations();
    } catch (err: unknown) {
      console.error('Chat error:', err);
      setError(getErrorMessage(err, 'Failed to connect to the server.'));
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleNewChat = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    historyLoadedRef.current = null;
    navigate(`/chat/${crypto.randomUUID()}`);
  };

  const handleDeleteChat = async (targetChatId: string) => {
    try {
      await chatApi.deleteConversation(targetChatId);
      setConversations((prev) => prev.filter((c) => c.chatId !== targetChatId));
      toast.info('Conversation deleted');
      if (targetChatId === chatId) {
        handleNewChat();
      }
    } catch {
      toast.error('Failed to delete conversation');
    }
  };

  return (
    <div className="h-[calc(100dvh-5rem)] w-full bg-slate-50 flex font-sans overflow-hidden text-slate-800">
      <ChatSidebar
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        extractedData={extractedData}
        chatStatus={chatStatus}
        conversations={conversations}
        activeChatId={chatId || null}
      />
      <ChatWindow
        messages={messages}
        input={input}
        setInput={setInput}
        isLoading={isLoading}
        chatStatus={chatStatus}
        tripId={tripId}
        error={error}
        itinerary={itinerary}
        activeDay={activeDay}
        setActiveDay={setActiveDay}
        pollMessage={pollMessage}
        chatContainerRef={chatContainerRef}
        inputRef={inputRef}
        handleSubmit={handleSubmit}
        handleKeyDown={handleKeyDown}
        sendMessage={sendMessage}
        extractedData={extractedData}
      />
    </div>
  );
};

export default ChatBot;
