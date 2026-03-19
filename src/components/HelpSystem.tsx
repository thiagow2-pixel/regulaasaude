import { useState, useEffect, useRef } from 'react';
import { X, Send, Loader2, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

const VITA_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/vita-chat`;

/* ── TTS Helper (Web Speech Synthesis) ── */
function speakText(text: string, onEnd?: () => void) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  // Remove ALL emojis, symbols, special unicode characters, markdown artifacts
  const clean = text
    .replace(/[\u{1F600}-\u{1F64F}]/gu, '') // emoticons
    .replace(/[\u{1F300}-\u{1F5FF}]/gu, '') // misc symbols & pictographs
    .replace(/[\u{1F680}-\u{1F6FF}]/gu, '') // transport & map
    .replace(/[\u{1F1E0}-\u{1F1FF}]/gu, '') // flags
    .replace(/[\u{2600}-\u{26FF}]/gu, '')   // misc symbols
    .replace(/[\u{2700}-\u{27BF}]/gu, '')   // dingbats
    .replace(/[\u{FE00}-\u{FE0F}]/gu, '')   // variation selectors
    .replace(/[\u{1F900}-\u{1F9FF}]/gu, '') // supplemental symbols
    .replace(/[\u{1FA00}-\u{1FA6F}]/gu, '') // chess symbols
    .replace(/[\u{1FA70}-\u{1FAFF}]/gu, '') // symbols extended-A
    .replace(/[\u{200D}]/gu, '')            // zero width joiner
    .replace(/[\u{20E3}]/gu, '')            // combining enclosing keycap
    .replace(/[#*]\s?/g, '')                // markdown headers/bold markers
    .replace(/\*\*/g, '')                   // bold markdown
    .replace(/\n{2,}/g, '. ')              // multiple newlines → pause
    .replace(/\s{2,}/g, ' ')               // collapse whitespace
    .trim();
  if (!clean) return;
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = 'pt-BR';
  utterance.rate = 1;
  utterance.pitch = 1;
  const voices = window.speechSynthesis.getVoices();
  const ptVoice = voices.find(v => v.lang.startsWith('pt'));
  if (ptVoice) utterance.voice = ptVoice;
  if (onEnd) utterance.onend = onEnd;
  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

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
      <ellipse cx="40" cy="52" rx="22" ry="18" fill="url(#vitaBg)" />
      <circle cx="40" cy="30" r="22" fill="url(#vitaFace)" />
      <path d="M19 26 Q20 10 40 10 Q60 10 61 26 Z" fill="url(#vitaBg)" />
      <rect x="28" y="10" width="24" height="4" rx="2" fill="white" opacity="0.8" />
      <rect x="37" y="7" width="6" height="14" rx="2" fill="white" opacity="0.9" />
      <rect x="33" y="11" width="14" height="6" rx="2" fill="white" opacity="0.9" />
      <ellipse cx="32" cy="30" rx="4" ry="4.5" fill="#1A237E" />
      <ellipse cx="48" cy="30" rx="4" ry="4.5" fill="#1A237E" />
      <circle cx="33.5" cy="28.5" r="1.5" fill="white" />
      <circle cx="49.5" cy="28.5" r="1.5" fill="white" />
      <path d="M28 24 Q32 22 36 24" stroke="#5D4037" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M44 24 Q48 22 52 24" stroke="#5D4037" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M32 37 Q40 44 48 37" stroke="#E64A19" strokeWidth="2" strokeLinecap="round" fill="none" />
      <ellipse cx="27" cy="36" rx="5" ry="3" fill="#FFAB91" opacity="0.5" />
      <ellipse cx="53" cy="36" rx="5" ry="3" fill="#FFAB91" opacity="0.5" />
      <ellipse cx="20" cy="55" rx="5" ry="9" fill="url(#vitaBg)" transform="rotate(-20 20 55)" />
      <ellipse cx="60" cy="55" rx="5" ry="9" fill="url(#vitaBg)" transform="rotate(20 60 55)" />
      <path d="M34 48 Q30 52 30 58 Q30 64 36 64" stroke="#37474F" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <circle cx="36" cy="64" r="2.5" fill="#37474F" />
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

/* ── Tipos ── */
interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface HelpSystemProps {
  context?: string;
  municipioId?: string;
}

/* ── CPF / DOB extraction from conversation ── */
function extractCPF(text: string): string | null {
  // Match formatted CPF: 123.456.789-01 or just digits
  const formatted = text.match(/(\d{3}[\.\s]?\d{3}[\.\s]?\d{3}[-\s]?\d{2})/);
  if (formatted) return formatted[1].replace(/[\.\s-]/g, '');
  // Match 11 consecutive digits
  const raw = text.match(/\b(\d{11})\b/);
  if (raw) return raw[1];
  return null;
}

function extractDate(text: string): string | null {
  // Match dd/mm/yyyy or dd-mm-yyyy or dd.mm.yyyy
  const formatted = text.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
  if (formatted) {
    const day = formatted[1].padStart(2, '0');
    const month = formatted[2].padStart(2, '0');
    return `${formatted[3]}-${month}-${day}`;
  }
  // Match written dates like "15 de março de 1980" or "15 março 1980"
  const months: Record<string, string> = {
    janeiro: '01', fevereiro: '02', março: '03', marco: '03', abril: '04',
    maio: '05', junho: '06', julho: '07', agosto: '08', setembro: '09',
    outubro: '10', novembro: '11', dezembro: '12',
  };
  const written = text.toLowerCase().match(/(\d{1,2})\s*(?:de\s+)?(\w+)\s*(?:de\s+)?(\d{4})/);
  if (written && months[written[2]]) {
    const day = written[1].padStart(2, '0');
    return `${written[3]}-${months[written[2]]}-${day}`;
  }
  return null;
}

function findInConversation(messages: Message[]): { cpf: string | null; dob: string | null } {
  let cpf: string | null = null;
  let dob: string | null = null;
  // Scan user messages from newest to oldest
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role !== 'user') continue;
    const text = messages[i].content;
    if (!cpf) cpf = extractCPF(text);
    if (!dob) dob = extractDate(text);
    if (cpf && dob) break;
  }
  return { cpf, dob };
}

/* ── STT Helper (Web Speech API) ── */
function createRecognition(): any | null {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SR) return null;
  const recognition = new SR();
  recognition.lang = 'pt-BR';
  recognition.continuous = false;
  recognition.interimResults = false;
  return recognition;
}

/* ── Bolha de mensagem ── */
function MessageBubble({ msg, isSpeaking, onSpeak }: { msg: Message; isSpeaking: boolean; onSpeak: (text: string) => void }) {
  const isUser = msg.role === 'user';
  return (
    <div className={cn('flex gap-2 mb-3', isUser ? 'flex-row-reverse' : 'flex-row')} role="listitem">
      {!isUser && (
        <div className="flex-shrink-0 mt-auto">
          <VitaMascot size={28} />
        </div>
      )}
      <div className="flex flex-col gap-1 max-w-[78%]">
        <div
          className={cn(
            'px-3 py-2 rounded-2xl text-sm leading-relaxed',
            isUser
              ? 'text-white rounded-br-none'
              : 'bg-muted text-foreground rounded-bl-none'
          )}
          style={isUser ? { background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' } : {}}
        >
          {msg.content}
        </div>
        {/* TTS button per assistant message */}
        {!isUser && msg.content && (
          <button
            onClick={() => onSpeak(msg.content)}
            className="self-start flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-1"
            aria-label={isSpeaking ? 'Parar leitura em voz alta' : 'Ouvir esta mensagem'}
            title={isSpeaking ? 'Parar leitura' : 'Ouvir mensagem'}
          >
            {isSpeaking ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            <span>{isSpeaking ? 'Parar' : 'Ouvir'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* ── Componente principal ── */
export function HelpSystem({ context, municipioId }: HelpSystemProps = {}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [presented, setPresented] = useState(false);
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const lastMsgCountRef = useRef(0);
  const lastQueryRef = useRef<string>(''); // track last CPF+DOB combo queried

  const isPortal = context === 'portal';
  const subtitle = isPortal ? 'Portal da Transparência' : 'Assistente RegulaSaúde';
  const placeholder = isPortal ? 'Dúvidas sobre o portal...' : 'Pergunte à Vita...';

  const hasSTT = typeof window !== 'undefined' && (('SpeechRecognition' in window) || ('webkitSpeechRecognition' in window));
  const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Load voices
  useEffect(() => {
    if (hasTTS) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  }, []);

  /* Auto-read new assistant messages when TTS is enabled */
  useEffect(() => {
    if (!ttsEnabled || !hasTTS) return;
    if (messages.length > lastMsgCountRef.current) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg?.role === 'assistant' && lastMsg.content && !loading) {
        const idx = messages.length - 1;
        setSpeakingIdx(idx);
        speakText(lastMsg.content, () => setSpeakingIdx(null));
      }
    }
    lastMsgCountRef.current = messages.length;
  }, [messages, loading, ttsEnabled]);

  /* Auto scroll */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  /* Focus input ao abrir */
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 300);
  }, [open]);

  /* Apresentação inicial */
  useEffect(() => {
    if (open && !presented) {
      setPresented(true);
      streamVita([], true);
    }
  }, [open]);

  /* Cleanup STT and TTS on unmount */
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  function handleSpeak(text: string, idx?: number) {
    if (speakingIdx !== null) {
      stopSpeaking();
      setSpeakingIdx(null);
      return;
    }
    setSpeakingIdx(idx ?? null);
    speakText(text, () => setSpeakingIdx(null));
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.abort();
      setListening(false);
      return;
    }

    const recognition = createRecognition();
    if (!recognition) return;

    recognitionRef.current = recognition;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) {
        setInput(prev => (prev ? prev + ' ' + transcript : transcript));
      }
      setListening(false);
    };

    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognition.start();
    setListening(true);
  }

  async function streamVita(history: Message[], isIntro = false) {
    setLoading(true);
    setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

    try {
      const resp = await fetch(VITA_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ messages: history, context }),
      });

      if (!resp.ok || !resp.body) {
        const data = await resp.json().catch(() => ({}));
        const errMsg = data?.error ?? 'Ops! Tive um problema. Tente novamente. 💙';
        setMessages(prev => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: 'assistant', content: errMsg };
          return copy;
        });
        setLoading(false);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let done = false;

      while (!done) {
        const { done: streamDone, value } = await reader.read();
        if (streamDone) break;
        buffer += decoder.decode(value, { stream: true });

        let newlineIdx: number;
        while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
          let line = buffer.slice(0, newlineIdx);
          buffer = buffer.slice(newlineIdx + 1);

          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (!line.startsWith('data: ')) continue;

          const json = line.slice(6).trim();
          if (json === '[DONE]') { done = true; break; }

          try {
            const parsed = JSON.parse(json);
            const chunk = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (chunk) {
              setMessages(prev => {
                const copy = [...prev];
                const last = copy[copy.length - 1];
                if (last?.role === 'assistant') {
                  copy[copy.length - 1] = { ...last, content: last.content + chunk };
                }
                return copy;
              });
            }
          } catch {
            buffer = line + '\n' + buffer;
            break;
          }
        }
      }
    } catch {
      setMessages(prev => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: 'assistant', content: 'Ops! Estou com dificuldades técnicas. Tente novamente. 💙' };
        return copy;
      });
    }

    setLoading(false);
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: Message = { role: 'user', content: text };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');

    // In portal context, check if we have CPF + DOB to auto-query
    if (isPortal && municipioId) {
      const { cpf, dob } = findInConversation(updated);
      const queryKey = `${cpf}_${dob}`;

      if (cpf && dob && queryKey !== lastQueryRef.current) {
        lastQueryRef.current = queryKey;

        try {
          const { data, error } = await supabase.rpc('portal_consulta_paciente', {
            p_cpf: cpf,
            p_data_nascimento: dob,
            p_municipio_id: municipioId,
          });

          let resultMsg: string;
          if (error || !data || (data as any[]).length === 0) {
            resultMsg = '[SISTEMA] NENHUM_RESULTADO — Nenhuma solicitação encontrada para CPF e data de nascimento informados.';
          } else {
            const records = data as any[];
            const nome = records[0]?.nome_paciente ?? 'Paciente';
            const lines = records.map((r: any, i: number) => {
              const pos = r.posicao_fila ? `Posição #${r.posicao_fila}` : 'Sem posição na fila';
              const status = r.status ?? '—';
              const proc = r.procedimento_descricao ?? 'Não especificado';
              const agend = r.data_agendamento ? new Date(r.data_agendamento).toLocaleDateString('pt-BR') : 'Sem agendamento';
              return `${i + 1}. ${proc} — ${pos} — Status: ${status} — Agendamento: ${agend}`;
            });
            resultMsg = `[SISTEMA] RESULTADO_CONSULTA para ${nome}:\n${lines.join('\n')}`;
          }

          // Inject result as system context and let Vita process it
          const withResult: Message[] = [...updated, { role: 'user', content: resultMsg }];
          await streamVita(withResult);
          return;
        } catch {
          // If RPC fails, just continue normally
        }
      }
    }

    await streamVita(updated);
  }

  return (
    <>
      {/* ── Botão flutuante ── */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir assistente Vita — Acessibilidade por voz"
          className={cn(
            'fixed bottom-4 right-4 z-40 w-10 h-10 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 opacity-70 hover:opacity-100 hover:scale-110',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
          )}
          style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' }}
        >
          <VitaMascot size={28} animate />
        </button>
      )}

      {/* ── Janela de Chat ── */}
      {open && (
        <div
          role="dialog"
          aria-label="Assistente Vita — Acessível para surdos, mudos e cegos"
          aria-modal="true"
          className="fixed bottom-4 right-4 z-50 w-80 rounded-2xl shadow-2xl border border-border bg-card overflow-hidden animate-scale-in flex flex-col"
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
                <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-pulse" aria-hidden="true" />
                <p className="text-white/80 text-xs">{subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {/* TTS toggle */}
              {hasTTS && (
                <button
                  onClick={() => {
                    setTtsEnabled(prev => {
                      if (prev) stopSpeaking();
                      return !prev;
                    });
                    setSpeakingIdx(null);
                  }}
                  className={cn(
                    'p-1 rounded-full transition-colors text-white',
                    ttsEnabled ? 'bg-white/30' : 'hover:bg-white/20'
                  )}
                  aria-label={ttsEnabled ? 'Desativar leitura automática em voz alta' : 'Ativar leitura automática em voz alta (acessibilidade)'}
                  title={ttsEnabled ? 'Voz ativada ✓' : 'Ativar leitura por voz'}
                >
                  {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              )}
              <button
                onClick={() => { setOpen(false); stopSpeaking(); }}
                className="p-1 rounded-full hover:bg-white/20 transition-colors text-white"
                aria-label="Fechar assistente"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Accessibility bar */}
          {isPortal && (
            <div className="bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground border-b border-border flex items-center gap-2" role="status">
              <span aria-hidden="true">♿</span>
              <span>
                {ttsEnabled ? 'Leitura por voz ativada' : 'Toque no 🔊 para ouvir as respostas'}
                {hasSTT ? ' • Use o 🎤 para falar' : ''}
              </span>
            </div>
          )}

          {/* Mensagens — ARIA live region for screen readers */}
          <div
            className="flex-1 overflow-y-auto p-4"
            role="list"
            aria-label="Mensagens da conversa"
            aria-live="polite"
            aria-atomic="false"
          >
            {messages.length === 0 && loading && (
              <div className="flex flex-col items-center justify-center h-full text-center gap-3 text-muted-foreground" role="status" aria-label="Carregando assistente">
                <VitaMascot size={56} animate />
                <p className="text-sm">Carregando a Vita...</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <MessageBubble
                key={i}
                msg={msg}
                isSpeaking={speakingIdx === i}
                onSpeak={(text) => handleSpeak(text, i)}
              />
            ))}
            {loading && messages[messages.length - 1]?.role !== 'assistant' && (
              <div className="flex items-center gap-2 mb-3" role="status" aria-label="Vita está digitando">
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
          <div className="flex-shrink-0 border-t border-border p-3 flex gap-2 items-center">
            {hasSTT && (
              <button
                onClick={toggleListening}
                className={cn(
                  'w-9 h-9 rounded-xl flex items-center justify-center transition-all flex-shrink-0',
                  listening
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-muted text-muted-foreground hover:text-foreground hover:scale-105'
                )}
                aria-label={listening ? 'Parar gravação de voz' : 'Falar com a Vita (entrada por voz)'}
                title={listening ? 'Gravando... clique para parar' : 'Falar com a Vita'}
                disabled={loading}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
              placeholder={listening ? 'Ouvindo...' : placeholder}
              disabled={loading}
              className="flex-1 text-sm bg-muted border-0 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-primary transition-all placeholder:text-muted-foreground text-foreground"
              aria-label="Digite sua pergunta para a Vita"
            />
            <button
              onClick={handleSend}
              disabled={loading || !input.trim()}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all disabled:opacity-40 hover:scale-105 flex-shrink-0"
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