import { useState, useEffect, useRef } from 'react';
import { X, Send, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

/* ── Mascote Vita — enfermeira animada ── */
function VitaMascot({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vgUniform" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E3F2FD" />
          <stop offset="100%" stopColor="#BBDEFB" />
        </linearGradient>
        <linearGradient id="vgAccent" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1565C0" />
          <stop offset="100%" stopColor="#00897B" />
        </linearGradient>
        <linearGradient id="vgSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDDCB5" />
          <stop offset="100%" stopColor="#F5C49A" />
        </linearGradient>
        <linearGradient id="vgHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5D4037" />
          <stop offset="100%" stopColor="#3E2723" />
        </linearGradient>
      </defs>

      {/* ── CORPO / UNIFORME ── */}
      {/* Tronco */}
      <rect x="30" y="100" width="60" height="55" rx="14" fill="url(#vgUniform)" />
      {/* Gola em V */}
      <path d="M50 100 L60 118 L70 100" stroke="#90CAF9" strokeWidth="2" fill="none" />
      {/* Bolso com cruz */}
      <rect x="72" y="112" width="14" height="12" rx="3" fill="white" stroke="#90CAF9" strokeWidth="1" />
      <rect x="78" y="113" width="2" height="10" rx="1" fill="#E53935" />
      <rect x="73" y="117" width="12" height="2" rx="1" fill="#E53935" />
      {/* Listras decorativas na manga */}
      <path d="M30 118 Q22 122 20 132 Q18 142 24 150 Q27 155 30 155" stroke="url(#vgAccent)" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Manga direita — braço que acena */}
      <g>
        {animate ? (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="-5 90 118; 20 90 118; -5 90 118"
            dur="2s"
            repeatCount="indefinite"
          />
        ) : null}
        <path d="M90 118 Q98 122 100 132 Q102 142 96 150 Q93 155 90 155" stroke="url(#vgAccent)" strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse cx="100" cy="124" rx="9" ry="16" fill="url(#vgSkin)" transform="rotate(20 100 124)" />
        {/* Mão acenando */}
        <ellipse cx="104" cy="138" rx="7" ry="6" fill="url(#vgSkin)" />
        {/* Dedinhos */}
        <ellipse cx="101" cy="133" rx="2" ry="4" fill="url(#vgSkin)" transform="rotate(-15 101 133)" />
        <ellipse cx="105" cy="131" rx="2" ry="4.5" fill="url(#vgSkin)" transform="rotate(-5 105 131)" />
        <ellipse cx="109" cy="132" rx="2" ry="4" fill="url(#vgSkin)" transform="rotate(10 109 132)" />
        <ellipse cx="111" cy="135" rx="1.8" ry="3.5" fill="url(#vgSkin)" transform="rotate(20 111 135)" />
      </g>
      {/* Braço esquerdo (segura prancheta) */}
      <ellipse cx="20" cy="124" rx="9" ry="16" fill="url(#vgSkin)" transform="rotate(-20 20 124)" />
      {/* Prancheta */}
      <rect x="6" y="130" width="20" height="26" rx="3" fill="#E8EAF6" stroke="#9FA8DA" strokeWidth="1.5" />
      <rect x="10" y="128" width="12" height="4" rx="2" fill="#9FA8DA" />
      <line x1="10" y1="138" x2="22" y2="138" stroke="#9FA8DA" strokeWidth="1.2" />
      <line x1="10" y1="142" x2="22" y2="142" stroke="#9FA8DA" strokeWidth="1.2" />
      <line x1="10" y1="146" x2="18" y2="146" stroke="#9FA8DA" strokeWidth="1.2" />

      {/* ── ESTETOSCÓPIO ── */}
      <path d="M48 104 Q40 108 38 116 Q36 124 40 128" stroke="#37474F" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M72 104 Q80 108 82 116 Q84 124 80 128" stroke="#37474F" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M40 128 Q60 136 80 128" stroke="#37474F" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <circle cx="60" cy="136" r="4" fill="#546E7A" />
      <circle cx="60" cy="136" r="2" fill="#90A4AE" />

      {/* ── PESCOÇO ── */}
      <rect x="51" y="88" width="18" height="16" rx="6" fill="url(#vgSkin)" />

      {/* ── CABEÇA ── */}
      <ellipse cx="60" cy="68" rx="32" ry="34" fill="url(#vgSkin)" />

      {/* ── CABELO — coque ── */}
      {/* Cabelo base */}
      <path d="M28 58 Q26 34 60 34 Q94 34 92 58 Q92 44 60 44 Q28 44 28 58 Z" fill="url(#vgHair)" />
      {/* Franja */}
      <path d="M30 56 Q32 44 60 42 Q88 44 90 56" fill="url(#vgHair)" />
      {/* Coque no topo */}
      <ellipse cx="60" cy="36" rx="14" ry="10" fill="url(#vgHair)" />
      <ellipse cx="60" cy="30" rx="10" ry="8" fill="url(#vgHair)" />
      {/* Mechas laterais */}
      <path d="M28 64 Q24 72 26 82" stroke="url(#vgHair)" strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M92 64 Q96 72 94 82" stroke="url(#vgHair)" strokeWidth="8" strokeLinecap="round" fill="none" />
      {/* Presilha do coque */}
      <ellipse cx="60" cy="28" rx="6" ry="3" fill="#E53935" opacity="0.85" />

      {/* ── TOUCA / TIARA COM CRUZ ── */}
      <rect x="38" y="40" width="44" height="12" rx="6" fill="white" opacity="0.95" />
      <rect x="57" y="36" width="6" height="20" rx="3" fill="#E53935" />
      <rect x="51" y="42" width="18" height="6" rx="3" fill="#E53935" />

      {/* ── ROSTO ── */}
      {/* Sobrancelhas */}
      <path d="M42 58 Q48 55 52 58" stroke="#5D4037" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M68 58 Q72 55 78 58" stroke="#5D4037" strokeWidth="2" strokeLinecap="round" fill="none" />

      {/* Olhos com piscar */}
      <ellipse cx="47" cy="65" rx="6" ry="6.5" fill="white" />
      <ellipse cx="73" cy="65" rx="6" ry="6.5" fill="white" />
      <ellipse cx="47" cy="65.5" rx="4" ry="4.5" fill="#1565C0" />
      <ellipse cx="73" cy="65.5" rx="4" ry="4.5" fill="#1565C0" />
      <circle cx="48.5" cy="63.5" r="1.8" fill="white" />
      <circle cx="74.5" cy="63.5" r="1.8" fill="white" />
      <ellipse cx="47" cy="65.5" rx="2" ry="2.2" fill="#0D47A1" />
      <ellipse cx="73" cy="65.5" rx="2" ry="2.2" fill="#0D47A1" />

      {/* Pestanas superiores */}
      <path d="M41 61 Q44 59 47 60" stroke="#3E2723" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <path d="M67 61 Q70 59 73 60" stroke="#3E2723" strokeWidth="1.2" strokeLinecap="round" fill="none" />

      {/* Piscar animado */}
      {animate && (
        <>
          <ellipse cx="47" cy="65" rx="6" ry="6.5" fill="url(#vgSkin)">
            <animate attributeName="ry" values="6.5;0.5;6.5;6.5;6.5" dur="4s" repeatCount="indefinite" />
          </ellipse>
          <ellipse cx="73" cy="65" rx="6" ry="6.5" fill="url(#vgSkin)">
            <animate attributeName="ry" values="6.5;0.5;6.5;6.5;6.5" dur="4s" repeatCount="indefinite" />
          </ellipse>
        </>
      )}

      {/* Nariz */}
      <path d="M58 72 Q60 76 62 72" stroke="#D4956A" strokeWidth="1.5" strokeLinecap="round" fill="none" />

      {/* Sorriso */}
      <path d="M47 80 Q60 90 73 80" stroke="#C0392B" strokeWidth="2.5" strokeLinecap="round" fill="none" />

      {/* Bochechas */}
      <ellipse cx="38" cy="74" rx="7" ry="4.5" fill="#F48FB1" opacity="0.38" />
      <ellipse cx="82" cy="74" rx="7" ry="4.5" fill="#F48FB1" opacity="0.38" />

      {/* ── PERNAS / SAPATOS ── */}
      <rect x="38" y="150" width="16" height="10" rx="4" fill="#BBDEFB" />
      <rect x="66" y="150" width="16" height="10" rx="4" fill="#BBDEFB" />
      <rect x="36" y="156" width="20" height="6" rx="3" fill="#1565C0" />
      <rect x="64" y="156" width="20" height="6" rx="3" fill="#1565C0" />

      {/* ── RESPIRAÇÃO leve no corpo ── */}
      {animate && (
        <animateTransform
          attributeName="transform"
          type="translate"
          values="0 0; 0 -1.5; 0 0"
          dur="3s"
          repeatCount="indefinite"
          additive="sum"
        />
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
