import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Send, Loader2, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';

const VITA_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/vita-chat`;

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
}

/* ── TTS Helper ── */
function stripEmojis(text: string): string {
  return text
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function pickFemaleVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const ptBrVoices = voices.filter(v => v.lang === 'pt-BR');
  const ptVoices = ptBrVoices.length > 0 ? ptBrVoices : voices.filter(v => v.lang.startsWith('pt'));

  // Priority: Google português do Brasil (most natural female voice)
  const google = ptVoices.find(v => v.name.toLowerCase().includes('google') && v.lang === 'pt-BR');
  if (google) return google;

  // Fallback: any female-sounding pt-BR voice
  const femaleKeywords = ['female', 'feminino', 'luciana', 'francisca', 'vitória', 'maria'];
  const female = ptVoices.find(v => femaleKeywords.some(k => v.name.toLowerCase().includes(k)));
  if (female) return female;

  return ptVoices[0] || null;
}

function speakText(text: string, onEnd?: () => void) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();

  const cleanText = stripEmojis(text);
  if (!cleanText) { onEnd?.(); return; }

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = 'pt-BR';
  utterance.rate = 1.25;
  utterance.pitch = 1.05;

  const voice = pickFemaleVoice();
  if (voice) utterance.voice = voice;

  if (onEnd) utterance.onend = onEnd;
  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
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
function MessageBubble({ msg, onSpeak, isSpeaking }: { msg: Message; onSpeak?: () => void; isSpeaking?: boolean }) {
  const isUser = msg.role === 'user';
  return (
    <div className={cn('flex gap-2 mb-3', isUser ? 'flex-row-reverse' : 'flex-row')}>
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
        {!isUser && msg.content && onSpeak && (
          <button
            onClick={onSpeak}
            className="self-start ml-1 p-1 rounded-full hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            aria-label={isSpeaking ? 'Parar leitura' : 'Ouvir resposta'}
            title={isSpeaking ? 'Parar leitura' : 'Ouvir resposta'}
          >
            {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}

/* ── Componente principal ── */
export function HelpSystem({ context }: HelpSystemProps = {}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [presented, setPresented] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const lastAssistantLenRef = useRef(0);

  const isPortal = context === 'portal';
  const subtitle = isPortal ? 'Portal da Transparência' : 'Assistente RegulaSaúde';
  const placeholder = isPortal ? 'Dúvidas sobre o portal...' : 'Pergunte à Vita...';

  const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const hasSTT = typeof window !== 'undefined' && (('SpeechRecognition' in window) || ('webkitSpeechRecognition' in window));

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

  /* Cleanup speech on unmount/close */
  useEffect(() => {
    return () => {
      stopSpeaking();
      recognitionRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!open) {
      stopSpeaking();
      setSpeakingIdx(null);
    }
  }, [open]);

  /* Load voices (some browsers load async) */
  useEffect(() => {
    if (hasTTS) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  }, [hasTTS]);

  /* Auto-speak when new assistant message completes */
  useEffect(() => {
    if (!autoSpeak || !hasTTS || loading) return;
    const lastMsg = messages[messages.length - 1];
    if (lastMsg?.role === 'assistant' && lastMsg.content && messages.length > lastAssistantLenRef.current) {
      lastAssistantLenRef.current = messages.length;

      // Portal: don't auto-speak individual consultation results
      if (isPortal && containsIndividualData(lastMsg.content)) return;

      const idx = messages.length - 1;
      setSpeakingIdx(idx);
      speakText(lastMsg.content, () => setSpeakingIdx(null));
    }
  }, [loading, messages, autoSpeak, hasTTS, isPortal]);

  function containsIndividualData(text: string): boolean {
    // Detect if response contains individual patient data (CPF, protocol, position)
    const patterns = [/cpf/i, /protocolo\s*:?\s*REG-/i, /posição\s*:?\s*\d+/i, /data de nascimento/i];
    return patterns.some(p => p.test(text));
  }

  function handleSpeak(idx: number) {
    if (speakingIdx === idx) {
      stopSpeaking();
      setSpeakingIdx(null);
      return;
    }
    const msg = messages[idx];
    if (!msg || msg.role !== 'assistant') return;

    if (isPortal && containsIndividualData(msg.content)) {
      // Don't speak individual data on portal
      speakText('Por segurança, não posso ler em voz alta dados de consulta individual.', () => setSpeakingIdx(null));
      setSpeakingIdx(idx);
      return;
    }

    setSpeakingIdx(idx);
    speakText(msg.content, () => setSpeakingIdx(null));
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

    await streamVita(updated);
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
                <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-pulse" />
                <p className="text-white/80 text-xs">{subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {hasTTS && (
                <button
                  onClick={() => { setAutoSpeak(a => !a); if (autoSpeak) stopSpeaking(); }}
                  className="p-1 rounded-full hover:bg-white/20 transition-colors text-white"
                  aria-label={autoSpeak ? 'Desativar leitura automática' : 'Ativar leitura automática'}
                  title={autoSpeak ? 'Voz ativa' : 'Voz desativada'}
                >
                  {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded-full hover:bg-white/20 transition-colors text-white"
                aria-label="Fechar assistente"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mensagens */}
          <div className="flex-1 overflow-y-auto p-4">
            {messages.length === 0 && loading && (
              <div className="flex flex-col items-center justify-center h-full text-center gap-3 text-muted-foreground">
                <VitaMascot size={56} animate />
                <p className="text-sm">Carregando a Vita...</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <MessageBubble
                key={i}
                msg={msg}
                onSpeak={msg.role === 'assistant' && hasTTS ? () => handleSpeak(i) : undefined}
                isSpeaking={speakingIdx === i}
              />
            ))}
            {loading && messages[messages.length - 1]?.role !== 'assistant' && (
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
                aria-label={listening ? 'Parar gravação' : 'Falar com a Vita'}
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
              aria-label="Digite sua pergunta"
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
