import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import axiosInstance, { SOCKET_BASE_URL } from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import MessageBubble from './MessageBubble';
import Button from '../common/Button';

export default function ChatWindow({ peerId, peerName, therapistId = null }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [peerTyping, setPeerTyping] = useState(false);
  const [connected, setConnected] = useState(false);

  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const resolvedTherapistId =
    user?.role === 'therapist' ? user.id : therapistId || user?.therapist_id;
  const resolvedClientId = user?.role === 'client' ? user.id : peerId;

  useEffect(() => {
    if (!resolvedTherapistId || !resolvedClientId) return;

    let active = true;
    const fetchHistory = async () => {
      try {
        const { data } = await axiosInstance.get(`/clients/messages/${peerId}`);
        if (active) setMessages(data.messages || []);
      } catch {
        // Ignore initial load errors
      }
    };
    fetchHistory();

    const token = localStorage.getItem('unfazed_token');
    const socket = io(SOCKET_BASE_URL, {
      auth: { token },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join_room', {
        therapistId: resolvedTherapistId,
        clientId: resolvedClientId,
      });
      socket.emit('mark_read', {
        therapistId: resolvedTherapistId,
        clientId: resolvedClientId,
      });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('receive_message', (msg) => {
      setMessages((prev) => {
        if (prev.some((m) => m._id === msg._id)) return prev;
        return [...prev, msg];
      });
      if (msg.sender_role !== user?.role) {
        socket.emit('mark_read', {
          therapistId: resolvedTherapistId,
          clientId: resolvedClientId,
        });
      }
    });

    socket.on('user_typing', ({ role, isTyping }) => {
      if (role !== user?.role) {
        setPeerTyping(isTyping);
      }
    });

    socket.on('messages_read', ({ readBy, readAt }) => {
      if (readBy !== user?.role) {
        setMessages((prev) =>
          prev.map((m) =>
            m.sender_role === user?.role && !m.read_at ? { ...m, read_at: readAt } : m
          )
        );
      }
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [resolvedTherapistId, resolvedClientId, peerId, user?.role]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, peerTyping]);

  const handleInputChange = (e) => {
    setInput(e.target.value);
    if (!socketRef.current) return;

    socketRef.current.emit('typing', {
      therapistId: resolvedTherapistId,
      clientId: resolvedClientId,
      isTyping: true,
    });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socketRef.current?.emit('typing', {
        therapistId: resolvedTherapistId,
        clientId: resolvedClientId,
        isTyping: false,
      });
    }, 1200);
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim() || !socketRef.current) return;

    socketRef.current.emit('send_message', {
      therapistId: resolvedTherapistId,
      clientId: resolvedClientId,
      content: input.trim(),
    });
    socketRef.current.emit('typing', {
      therapistId: resolvedTherapistId,
      clientId: resolvedClientId,
      isTyping: false,
    });
    setInput('');
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-[#FAF8F5] flex flex-col h-[420px] overflow-hidden">
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-slate-900">Chat with {peerName}</p>
          <p className="text-[11px] text-slate-500">
            {peerTyping
              ? 'Typing...'
              : connected
              ? 'Encrypted session messaging • Live'
              : 'Connecting...'}
          </p>
        </div>
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            connected ? 'bg-emerald-500' : 'bg-amber-400'
          }`}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-10">
            No messages yet. Start a supportive check-in below.
          </p>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg._id}
              message={msg}
              isMine={msg.sender_role === user?.role}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={handleInputChange}
          placeholder="Write a message..."
          className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:border-[#0F5149]"
        />
        <Button type="submit" size="sm" disabled={!input.trim()}>
          Send
        </Button>
      </form>
    </div>
  );
}
