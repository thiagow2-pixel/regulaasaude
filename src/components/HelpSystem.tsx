import { useState, useEffect, useRef } from 'react';
import { X, Send, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

/* ── Mascote animado SVG — Vita ── */
function VitaMascot({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(animate && 'animate-bounce')}
      style={animate ? { animationDuration: '2s' } : {}}
      aria-hidden="true"
    >
      {/* Gradiente de fundo */}
      <defs>
        <radialGradient id="vitaBg" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1E88E5" />
          <stop offset="100%" stopColor="#00897B" />
        </radialGradient>
        <radialGradient id="vitaFace" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#FFF3E0" />
          <stop offset="100%" stopColor="#FFE0B2" />
        </radialGradient>
      </defs>

      {/* Corpo arredondado */}
      <ellipse cx="40" cy="52" rx="22" ry="18" fill="url(#vitaBg)" />

      {/* Cabeça */}
      <circle cx="40" cy="30" r="22" fill="url(#vitaFace)" />

      {/* Touca médica */}
      <path d="M19 26 Q20 10 40 10 Q60 10 61 26 Z" fill="url(#vitaBg)" />
      <rect x="28" y="10" width="24" height="4" rx="2" fill="white" opacity="0.8" />
      {/* Cruz na touca */}
      <rect x="37" y="7" width="6" height="14" rx="2" fill="white" opacity="0.9" />
      <rect x="33" y="11" width="14" height="6" rx="2" fill="white" opacity="0.9" />

      {/* Olhos */}
      <ellipse cx="32" cy="30" rx="4" ry="4.5" fill="#1A237E" />
      <ellipse cx="48" cy="30" rx="4" ry="4.5" fill="#1A237E" />
      {/* Brilho nos olhos */}
      <circle cx="33.5" cy="28.5" r="1.5" fill="white" />
      <circle cx="49.5" cy="28.5" r="1.5" fill="white" />

      {/* Sobrancelhas */}
      <path d="M28 24 Q32 22 36 24" stroke="#5D4037" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M44 24 Q48 22 52 24" stroke="#5D4037" strokeWidth="1.5" strokeLinecap="round" fill="none" />

      {/* Sorriso */}
      <path d="M32 37 Q40 44 48 37" stroke="#E64A19" strokeWidth="2" strokeLinecap="round" fill="none" />

      {/* Bochechas */}
      <ellipse cx="27" cy="36" rx="5" ry="3" fill="#FFAB91" opacity="0.5" />
      <ellipse cx="53" cy="36" rx="5" ry="3" fill="#FFAB91" opacity="0.5" />

      {/* Braços */}
      <ellipse cx="20" cy="55" rx="5" ry="9" fill="url(#vitaBg)" transform="rotate(-20 20 55)" />
      <ellipse cx="60" cy="55" rx="5" ry="9" fill="url(#vitaBg)" transform="rotate(20 60 55)" />

      {/* Estetoscópio */}
      <path d="M34 48 Q30 52 30 58 Q30 64 36 64" stroke="#37474F" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <circle cx="36" cy="64" r="2.5" fill="#37474F" />

      {/* Pulso animado */}
      {animate && (
        <g>
          <circle cx="40" cy="80" r="3" fill="rgba(14,120,210,0.3)">
            <animate attributeName="r" values="3;12;3" dur="2s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.6;0;0.6" dur="2s" repeatCount="indefinite" />
          </circle>
        </g>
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
