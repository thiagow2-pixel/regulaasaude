import { useState, useEffect, useRef } from 'react';
import { X, Send, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

/* ── Mascote Vita — design limpo e moderno ── */
function VitaMascot({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(animate && 'animate-[vitaPulse_3s_ease-in-out_infinite]')}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vitaGrad" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1565C0" />
          <stop offset="100%" stopColor="#00897B" />
        </linearGradient>
        <linearGradient id="vitaSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDEBD0" />
          <stop offset="100%" stopColor="#FAD7A0" />
        </linearGradient>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.2" />
        </filter>
      </defs>

      {/* Corpo principal — bolha arredondada */}
      <circle cx="40" cy="40" r="36" fill="url(#vitaGrad)" filter="url(#shadow)" />

      {/* Rosto — círculo claro */}
      <ellipse cx="40" cy="42" rx="24" ry="26" fill="url(#vitaSkin)" />

      {/* Cabelo / touca arredondada */}
      <path d="M16 42 Q16 14 40 14 Q64 14 64 42 Q64 24 40 24 Q16 24 16 42 Z" fill="url(#vitaGrad)" />

      {/* Faixa branca da touca */}
      <rect x="16" y="30" width="48" height="8" rx="4" fill="white" opacity="0.9" />

      {/* Cruz vermelha na touca */}
      <rect x="37" y="22" width="6" height="16" rx="3" fill="#E53935" opacity="0.9" />
      <rect x="32" y="27" width="16" height="6" rx="3" fill="#E53935" opacity="0.9" />

      {/* Olhos */}
      <ellipse cx="31" cy="47" rx="4.5" ry="5" fill="#1A237E" />
      <ellipse cx="49" cy="47" rx="4.5" ry="5" fill="#1A237E" />
      {/* Reflexo */}
      <circle cx="32.5" cy="45" r="1.8" fill="white" />
      <circle cx="50.5" cy="45" r="1.8" fill="white" />

      {/* Sorriso suave */}
      <path d="M31 57 Q40 65 49 57" stroke="#C0392B" strokeWidth="2.5" strokeLinecap="round" fill="none" />

      {/* Bochechas */}
      <ellipse cx="26" cy="53" rx="5" ry="3.5" fill="#E8A090" opacity="0.45" />
      <ellipse cx="54" cy="53" rx="5" ry="3.5" fill="#E8A090" opacity="0.45" />

      {/* Anel pulsante (apenas no modo animado) */}
      {animate && (
        <>
          <circle cx="40" cy="40" r="38" stroke="url(#vitaGrad)" strokeWidth="2" opacity="0">
            <animate attributeName="r" values="36;46;36" dur="3s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.5;0;0.5" dur="3s" repeatCount="indefinite" />
          </circle>
        </>
      )}
    </svg>
  );
}

/* ── Bolha de mensagem ── */
interface Message {
  role: 'user' | 'assistant';
  content: string;
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user';
  return (
    <div className={cn('flex gap-2 mb-3', isUser ? 'flex-row-reverse' : 'flex-row')}>
      {!isUser && (
        <div className="flex-shrink-0 mt-auto">
          <VitaMascot size={28} />
        </div>
      )}
      <div
        className={cn(
          'max-w-[78%] px-3 py-2 rounded-2xl text-sm leading-relaxed',
          isUser
            ? 'text-white rounded-br-none'
            : 'bg-muted text-foreground rounded-bl-none'
        )}
        style={isUser ? { background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' } : {}}
      >
        {msg.content}
      </div>
    </div>
  );
}

/* ── Componente principal ── */
export function HelpSystem() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [presented, setPresented] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /* Apresentação inicial da Vita */
  useEffect(() => {
    if (open && !presented) {
      setPresented(true);
      setLoading(true);
      callVita([]).then(reply => {
        setMessages([{ role: 'assistant', content: reply }]);
        setLoading(false);
      });
    }
  }, [open]);

  /* Auto scroll */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  /* Focus input ao abrir */
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 300);
  }, [open]);

  async function callVita(history: Message[]): Promise<string> {
    try {
      const { data, error } = await supabase.functions.invoke('vita-chat', {
        body: { messages: history },
      });
      if (error) throw error;
      return data?.choices?.[0]?.message?.content ?? 'Desculpe, não consegui processar sua dúvida agora. Tente novamente! 💙';
    } catch {
      return 'Ops! Estou com dificuldades técnicas agora. Por favor, tente novamente em instantes. 💙';
    }
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: Message = { role: 'user', content: text };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');
    setLoading(true);

    const reply = await callVita(updated);
    setMessages(prev => [...prev, { role: 'assistant', content: reply }]);
    setLoading(false);
  }

  return (
    <>
      {/* ── Botão flutuante ── */}
      <button
        onClick={() => setOpen(o => !o)}
        aria-label={open ? 'Fechar Vita' : 'Abrir assistente Vita'}
        aria-expanded={open}
        className={cn(
          'fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-xl flex items-center justify-center transition-all duration-300',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
          open ? 'scale-90' : 'hover:scale-110'
        )}
        style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' }}
      >
        {open
          ? <X className="w-6 h-6 text-white" />
          : <VitaMascot size={38} animate={!open} />
        }
      </button>

      {/* ── Janela de Chat ── */}
      {open && (
        <div
          role="dialog"
          aria-label="Assistente Vita"
          className="fixed bottom-24 right-6 z-50 w-80 rounded-2xl shadow-2xl border border-border bg-card overflow-hidden animate-scale-in flex flex-col"
          style={{ height: '420px' }}
        >
          {/* Header */}
          <div
            className="flex items-center gap-3 px-4 py-3 flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' }}
          >
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <VitaMascot size={36} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-white text-sm">Vita</p>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
                <p className="text-white/80 text-xs">Assistente RegulaSaúde</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-1 rounded-full hover:bg-white/20 transition-colors text-white"
              aria-label="Fechar assistente"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mensagens */}
          <div className="flex-1 overflow-y-auto p-4">
            {messages.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center h-full text-center gap-3 text-muted-foreground">
                <VitaMascot size={56} animate />
                <p className="text-sm">Carregando a Vita...</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <MessageBubble key={i} msg={msg} />
            ))}
            {loading && (
              <div className="flex items-center gap-2 mb-3">
                <VitaMascot size={28} />
                <div className="bg-muted px-3 py-2 rounded-2xl rounded-bl-none flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="flex-shrink-0 border-t border-border p-3 flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
              placeholder="Pergunte à Vita..."
              disabled={loading}
              className="flex-1 text-sm bg-muted border-0 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-primary transition-all placeholder:text-muted-foreground text-foreground"
              aria-label="Digite sua pergunta"
            />
            <button
              onClick={handleSend}
              disabled={loading || !input.trim()}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all disabled:opacity-40 hover:scale-105"
              style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' }}
              aria-label="Enviar mensagem"
            >
              {loading ? <Loader2 className="w-4 h-4 text-white animate-spin" /> : <Send className="w-4 h-4 text-white" />}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
