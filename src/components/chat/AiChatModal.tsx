import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  X,
  Send,
  Trash2,
  Copy,
  Check,
  Bot,
  User,
  ArrowRight,
  Loader2,
  Calendar,
  Clock,
  Compass,
  MessageSquare,
  HelpCircle,
  Lightbulb,
} from 'lucide-react';
import { AppProfile, Task } from '../../types';
import { ThemeMode } from '../../lib/theme';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  createdTask?: any;
}

interface AiChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: AppProfile;
  theme: ThemeMode;
  highContrast: boolean;
  onTaskCreated?: (newTask: Task) => void;
}

const STORAGE_KEY_CHAT = 'command_center_ai_chat_messages_v1';

export const AiChatModal: React.FC<AiChatModalProps> = ({
  isOpen,
  onClose,
  profile,
  theme,
  highContrast,
  onTaskCreated,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CHAT);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CHAT, JSON.stringify(messages));
    } catch {}
  }, [messages]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        textareaRef.current?.focus();
      }, 100);
    }
  }, [isOpen, messages]);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput('');
    setLoading(true);

    try {
      const apiMessages = newHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Server error (${res.status})`);
      }

      const botReply = data.reply || 'Afwan, tidak ada respons yang dihasilkan.';
      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        content: botReply,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        createdTask: data.createdTask,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (data.createdTask && onTaskCreated) {
        onTaskCreated(data.createdTask);
      }
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: `msg_${Date.now()}_err`,
        role: 'assistant',
        content: `⚠️ Kendala jaringan atau AI: ${err.message || 'Gagal memproses pesan.'}\n\nSilakan coba tanyakan kembali.`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClearChat = () => {
    if (confirm('Hapus riwayat obrolan dengan Asisten AI?')) {
      setMessages([]);
      localStorage.removeItem(STORAGE_KEY_CHAT);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const starterChips = [
    { label: 'Apa prioritas terpenting saya hari ini?', icon: Compass },
    { label: 'Bantu susun draf materi kultum 5 menit', icon: Lightbulb },
    { label: 'Bagaimana kondisi kas & keuangan bulan ini?', icon: Sparkles },
    { label: 'Beri nasehat penyemangat saat lelah mengajar', icon: MessageSquare },
  ];

  if (!isOpen) return null;

  const salutation = profile?.title_salutation || 'Ustadz';
  const name = profile?.name ? ` ${profile.name}` : '';

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-5 animate-in fade-in duration-150">
      <div
        className={`relative w-full max-w-2xl h-[88vh] max-h-[760px] flex flex-col rounded-3xl shadow-2xl overflow-hidden border transition-all ${
          theme === 'light'
            ? highContrast
              ? 'bg-white border-slate-900 text-slate-950 shadow-2xl ring-2 ring-slate-900'
              : 'bg-white border-slate-200 text-slate-900 shadow-xl'
            : 'bg-[#101216] border-white/10 text-white shadow-[0_20px_60px_rgba(0,0,0,0.8)]'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-4 border-b ${
            theme === 'light'
              ? 'border-slate-200/90 bg-slate-50/80'
              : 'border-white/[0.08] bg-white/[0.02]'
          } backdrop-blur-xl shrink-0`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#FF6363] via-rose-500 to-amber-500 p-0.5 shadow-md flex items-center justify-center">
              <div className="w-full h-full rounded-[14px] bg-[#101216] flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base tracking-tight">Asisten AI Eksekutif</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                  Gemini 3.8 Flash
                </span>
              </div>
              <p
                className={`text-xs ${
                  theme === 'light'
                    ? highContrast
                      ? 'text-slate-800 font-semibold'
                      : 'text-slate-500'
                    : 'text-zinc-400'
                }`}
              >
                Memahami jadwal, agenda kajian, tugas, dan kas Anda realtime
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className={`p-2 rounded-xl transition-colors text-xs flex items-center gap-1 ${
                  theme === 'light'
                    ? 'text-slate-600 hover:text-rose-600 hover:bg-rose-50'
                    : 'text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10'
                }`}
                title="Hapus riwayat obrolan"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline text-xs">Bersihkan</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-xl transition-colors ${
                theme === 'light'
                  ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
              title="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#FF6363]/20 via-rose-500/10 to-amber-500/20 border border-amber-500/30 flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-[#FF6363]" />
              </div>
              <h3 className="text-lg font-bold mb-1">
                Assalamu'alaikum Warahmatullahi Wabarakatuh{salutation ? `, ${salutation}${name}` : ''}
              </h3>
              <p
                className={`text-xs sm:text-sm max-w-md mb-6 ${
                  theme === 'light'
                    ? highContrast
                      ? 'text-slate-800'
                      : 'text-slate-600'
                    : 'text-zinc-400'
                }`}
              >
                Saya adalah asisten pribadi AI Anda. Anda benar-benar bisa mengajak saya mengobrol bebas,
                berdiskusi, meminta nasehat, draf khutbah, atau minta catatkan tugas secara alami.
              </p>

              {/* Starter chips */}
              <div className="w-full max-w-lg grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                {starterChips.map((chip, idx) => {
                  const Icon = chip.icon;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSend(chip.label)}
                      className={`p-3 rounded-2xl border text-xs flex items-center gap-2.5 transition-all text-left group ${
                        theme === 'light'
                          ? highContrast
                            ? 'bg-slate-100 hover:bg-slate-200 border-slate-400 text-slate-950 font-medium'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-950'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.08] hover:border-white/[0.15] text-zinc-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-[#FF6363] shrink-0 group-hover:scale-110 transition-transform" />
                      <span className="flex-1">{chip.label}</span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#FF6363] to-amber-500 p-0.5 shrink-0 flex items-center justify-center mt-0.5">
                      <div className="w-full h-full rounded-[10px] bg-[#101216] flex items-center justify-center">
                        <Sparkles className="w-4 h-4 text-amber-300" />
                      </div>
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed relative group ${
                      isUser
                        ? 'bg-gradient-to-r from-[#FF6363] to-[#FF5252] text-white rounded-br-sm shadow-md'
                        : theme === 'light'
                        ? highContrast
                          ? 'bg-slate-100 border border-slate-400 text-slate-950 rounded-bl-sm font-medium'
                          : 'bg-slate-100/90 border border-slate-200/80 text-slate-800 rounded-bl-sm'
                        : 'bg-white/[0.04] border border-white/[0.08] text-zinc-200 rounded-bl-sm'
                    }`}
                  >
                    {/* Message Body */}
                    <div className="whitespace-pre-wrap break-words">{msg.content}</div>

                    {/* Created Task Badge */}
                    {msg.createdTask && (
                      <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2">
                        <Check className="w-4 h-4 shrink-0" />
                        <div>
                          <p className="font-semibold">Tugas Otomatis Dicatat:</p>
                          <p className="text-[11px] opacity-90">{msg.createdTask.title}</p>
                        </div>
                      </div>
                    )}

                    {/* Footer / Copy button */}
                    <div className="flex items-center justify-between gap-3 mt-2 pt-1 border-t border-black/5 dark:border-white/5 text-[10px] opacity-60">
                      <span>{msg.timestamp}</span>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.content, msg.id)}
                          className="hover:opacity-100 transition-opacity flex items-center gap-1"
                          title="Salin teks"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-white/[0.08] text-slate-700 dark:text-zinc-300 shrink-0 flex items-center justify-center mt-0.5 font-bold text-xs">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {loading && (
            <div className="flex gap-3 justify-start animate-in fade-in">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#FF6363] to-amber-500 p-0.5 shrink-0 flex items-center justify-center">
                <div className="w-full h-full rounded-[10px] bg-[#101216] flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
                </div>
              </div>
              <div
                className={`rounded-2xl p-3.5 text-xs flex items-center gap-2.5 ${
                  theme === 'light'
                    ? 'bg-slate-100 border border-slate-200 text-slate-600'
                    : 'bg-white/[0.04] border border-white/[0.08] text-zinc-400'
                }`}
              >
                <Loader2 className="w-4 h-4 animate-spin text-[#FF6363]" />
                <span>Asisten sedang berpikir &amp; merangkai jawaban...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div
          className={`p-3.5 sm:p-4 border-t ${
            theme === 'light'
              ? 'border-slate-200/90 bg-slate-50/90'
              : 'border-white/[0.08] bg-black/40'
          } shrink-0`}
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Tulis pesan, ajak diskusi, minta nasehat, atau catatkan tugas..."
              className={`flex-1 max-h-32 min-h-[44px] py-2.5 px-3.5 rounded-2xl resize-none text-xs sm:text-sm focus:outline-none transition-all ${
                theme === 'light'
                  ? highContrast
                    ? 'bg-white border-2 border-slate-900 text-slate-950 placeholder:text-slate-500 font-medium'
                    : 'bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#FF6363] focus:ring-1 focus:ring-[#FF6363]'
                  : 'bg-white/[0.05] border border-white/[0.1] text-white placeholder:text-zinc-500 focus:border-[#FF6363] focus:ring-1 focus:ring-[#FF6363]'
              }`}
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!input.trim() || loading}
              className={`h-[44px] px-4 rounded-2xl flex items-center justify-center gap-1.5 font-semibold text-xs transition-all ${
                input.trim() && !loading
                  ? 'bg-gradient-to-r from-[#FF6363] to-[#FF5252] text-white shadow-md hover:brightness-110 active:scale-95 cursor-pointer'
                  : 'bg-slate-200 dark:bg-white/[0.05] text-slate-400 dark:text-zinc-600 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </div>
          <div className="flex items-center justify-between mt-2 px-1 text-[10px] text-slate-500 dark:text-zinc-500">
            <span>Tekan Enter untuk kirim, Shift + Enter untuk baris baru</span>
            <span>Didukung Gemini 3.8 Flash</span>
          </div>
        </div>
      </div>
    </div>
  );
};
