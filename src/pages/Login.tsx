import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, EyeOff, Lock, Mail, Activity, Heart } from 'lucide-react';
import loginBg from '@/assets/login-health-bg.jpg';
import doctorBg from '@/assets/doctor-bg.jpg';

/* ── Animated gradient background for right panel ── */
function AnimatedGradientBg() {
  return (
    <div className="absolute inset-0 overflow-hidden -z-10">
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(135deg, hsl(220 30% 96%) 0%, hsl(210 40% 92%) 30%, hsl(220 25% 95%) 60%, hsl(200 30% 93%) 100%)',
          animation: 'bgShift 8s ease-in-out infinite alternate',
        }}
      />
      <div
        className="absolute w-[600px] h-[600px] rounded-full opacity-25 blur-3xl"
        style={{
          background: 'radial-gradient(circle, hsl(210 85% 80%), transparent 70%)',
          top: '-10%',
          right: '-15%',
          animation: 'floatBlob1 8s ease-in-out infinite',
        }}
      />
      <div
        className="absolute w-[500px] h-[500px] rounded-full opacity-20 blur-3xl"
        style={{
          background: 'radial-gradient(circle, hsl(158 55% 75%), transparent 70%)',
          bottom: '-10%',
          left: '-10%',
          animation: 'floatBlob2 10s ease-in-out infinite',
        }}
      />
      <div
        className="absolute w-[300px] h-[300px] rounded-full opacity-15 blur-2xl"
        style={{
          background: 'radial-gradient(circle, hsl(210 60% 78%), transparent 70%)',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          animation: 'floatBlob3 12s ease-in-out infinite',
        }}
      />
      {/* Floating light streaks */}
      <div
        className="absolute w-[200%] h-[1px] opacity-10"
        style={{
          background: 'linear-gradient(90deg, transparent, hsl(210 85% 55%), transparent)',
          top: '30%',
          left: '-50%',
          animation: 'streakMove 6s ease-in-out infinite',
          transform: 'rotate(-15deg)',
        }}
      />
      <div
        className="absolute w-[200%] h-[1px] opacity-8"
        style={{
          background: 'linear-gradient(90deg, transparent, hsl(158 55% 50%), transparent)',
          top: '60%',
          left: '-50%',
          animation: 'streakMove 8s ease-in-out infinite reverse',
          transform: 'rotate(10deg)',
        }}
      />
    </div>
  );
}

/* ── Floating particles canvas ── */
function ParticlesCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let animId: number;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    type Particle = {
      x: number; y: number; vx: number; vy: number;
      r: number; alpha: number; pulse: number;
    };

    const particles: Particle[] = Array.from({ length: 60 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 2.5 + 0.5,
      alpha: Math.random() * 0.6 + 0.2,
      pulse: Math.random() * Math.PI * 2,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.pulse += 0.02;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        const alpha = p.alpha * (0.7 + 0.3 * Math.sin(p.pulse));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(120, 210, 255, ${alpha})`;
        ctx.fill();
      });

      // Draw connecting lines
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 100) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(100, 200, 255, ${0.15 * (1 - dist / 100)})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full"
      style={{ mixBlendMode: 'screen' }}
    />
  );
}

/* ── ECG pulse SVG animation ── */
function ECGLine() {
  return (
    <div className="w-full overflow-hidden opacity-60" style={{ height: 48 }}>
      <svg viewBox="0 0 400 48" preserveAspectRatio="none" className="w-full h-full">
        <polyline
          points="0,24 40,24 55,24 60,8 65,40 70,24 80,24 95,24 100,4 105,44 110,24 120,24 160,24 200,24 240,24 280,24 320,24 360,24 400,24"
          fill="none"
          stroke="rgba(100,220,255,0.8)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <animateTransform
            attributeName="transform"
            type="translate"
            from="0 0"
            to="-400 0"
            dur="3s"
            repeatCount="indefinite"
          />
        </polyline>
        <polyline
          points="400,24 440,24 455,24 460,8 465,40 470,24 480,24 495,24 500,4 505,44 510,24 520,24 560,24 600,24 640,24 680,24 720,24 760,24 800,24"
          fill="none"
          stroke="rgba(100,220,255,0.8)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <animateTransform
            attributeName="transform"
            type="translate"
            from="0 0"
            to="-400 0"
            dur="3s"
            repeatCount="indefinite"
          />
        </polyline>
      </svg>
    </div>
  );
}

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { error } = await signIn(email, password);
    if (error) {
      setError('E-mail ou senha incorretos. Tente novamente.');
      setLoading(false);
      return;
    }

    // ProtectedRoute handles redirect to /primeiro-acesso if needed
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen flex">
      {/* ── LEFT PANEL ── */}
      <div
        className="hidden lg:flex lg:w-[55%] relative flex-col items-center justify-center overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #0a1628 0%, #0d2845 40%, #0f3460 70%, #0a2038 100%)' }}
      >
        {/* Background image – gestão de saúde */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${doctorBg})`, opacity: 0.7 }}
        />

        {/* Animated particles */}
        <ParticlesCanvas />

        {/* Gradient overlay */}
        <div className="absolute inset-0" style={{
          background: 'radial-gradient(ellipse at 30% 50%, rgba(14, 80, 160, 0.3) 0%, transparent 60%), radial-gradient(ellipse at 70% 20%, rgba(0, 160, 130, 0.15) 0%, transparent 50%)'
        }} />

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center text-center px-12 max-w-lg">
          {/* Main icon */}
          <div className="relative mb-8 animate-fade-up">
            <div
              className="w-24 h-24 rounded-3xl flex items-center justify-center shadow-2xl"
              style={{
                background: 'linear-gradient(135deg, rgba(14,120,210,0.9), rgba(0,180,150,0.9))',
                boxShadow: '0 0 60px rgba(14,120,210,0.5), 0 0 120px rgba(0,180,150,0.2)',
                animation: 'iconFloat 4s ease-in-out infinite',
              }}
            >
              <Activity className="w-12 h-12 text-white" strokeWidth={1.5} />
            </div>
            {/* Pulse rings */}
            <div className="absolute inset-0 rounded-3xl animate-ping" style={{
              background: 'rgba(14,120,210,0.2)',
              animationDuration: '2.5s',
            }} />
          </div>

          <h1 className="text-5xl font-bold text-white tracking-tight mb-2 animate-fade-up-delay-1"
            style={{ textShadow: '0 2px 20px rgba(14,120,210,0.5)' }}>
            RegulaSaúde
          </h1>
          <p className="text-lg font-medium mb-2 animate-fade-up-delay-2" style={{ color: 'rgba(120,210,255,0.9)' }}>
            Sistema de Gestão Municipal de Saúde
          </p>
          <p className="text-sm mb-10 animate-fade-up-delay-3" style={{ color: 'rgba(180,220,255,0.55)' }}>
            Regulação · Transporte · Vigilância · Farmácia
          </p>

          {/* ECG line */}
          <div className="w-full mb-10 animate-fade-up-delay-4">
            <ECGLine />
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-6 w-full">
            {[
              { label: 'Módulos', value: '12+' },
              { label: 'Integrado', value: 'e-SUS' },
              { label: 'Segurança', value: '100%' },
            ].map((s, i) => (
              <div key={s.label} className="flex flex-col items-center p-3 rounded-xl transition-transform duration-300 hover:scale-105"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(100,200,255,0.15)',
                  animation: `fadeUp 0.4s ease-out ${0.3 + i * 0.1}s both`,
                }}>
                <span className="text-xl font-bold" style={{ color: 'rgba(100,220,255,0.95)' }}>{s.value}</span>
                <span className="text-xs mt-0.5" style={{ color: 'rgba(180,210,255,0.5)' }}>{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom gradient fade */}
        <div className="absolute bottom-0 left-0 right-0 h-24"
          style={{ background: 'linear-gradient(to top, rgba(10,22,40,0.8), transparent)' }} />

        <p className="absolute bottom-4 text-xs" style={{ color: 'rgba(150,200,255,0.3)' }}>
          © 2026 RegulaSaúde · Todos os direitos reservados
        </p>
      </div>

      {/* ── RIGHT PANEL ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 relative">
        <AnimatedGradientBg />
        {/* Mobile logo */}
        <div className="lg:hidden flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
            style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' }}>
            <Activity className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">RegulaSaúde</h1>
          <p className="text-sm text-muted-foreground">Gestão Municipal de Saúde</p>
        </div>

        <div className="w-full max-w-sm">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-1">
              <Heart className="w-5 h-5 text-primary" />
              <span className="text-xs font-semibold uppercase tracking-widest text-primary">
                Acesso Seguro
              </span>
            </div>
            <h2 className="text-3xl font-bold" style={{ color: 'hsl(220, 25%, 20%)' }}>Bem-vindo de volta</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Entre com suas credenciais para acessar o sistema.
            </p>
          </div>

          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-medium text-foreground" style={{ color: 'hsl(220, 25%, 15%)' }}>E-mail</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  className="pl-9 h-11 bg-white border-border text-foreground"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm font-medium text-foreground" style={{ color: 'hsl(220, 25%, 15%)' }}>Senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="pl-9 pr-10 h-11 bg-white border-border text-foreground"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 text-sm font-semibold text-white rounded-md relative overflow-hidden disabled:opacity-60"
              style={{
                background: 'linear-gradient(135deg, hsl(210, 85%, 35%), hsl(158, 55%, 38%))',
                transition: 'box-shadow 0.3s, transform 0.3s',
              }}
              onMouseMove={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                e.currentTarget.style.background = `radial-gradient(circle at ${x}% ${y}%, hsl(158, 55%, 45%), hsl(210, 85%, 35%) 70%)`;
                e.currentTarget.style.boxShadow = '0 4px 20px hsla(210, 85%, 35%, 0.4)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'linear-gradient(135deg, hsl(210, 85%, 35%), hsl(158, 55%, 38%))';
                e.currentTarget.style.boxShadow = 'none';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Activity className="w-4 h-4" style={{ animation: 'heartbeat 1s ease-in-out infinite' }} /> Verificando...
                </span>
              ) : 'Entrar no Sistema'}
            </button>
          </form>

          {/* Security badge */}
          <div className="mt-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <div className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
            Conexão segura · Dados criptografados
          </div>
        </div>
      </div>
    </div>
  );
}
