import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Lock, Eye, EyeOff, ShieldCheck } from 'lucide-react';

export default function PrimeiroAcesso() {
  const { profile, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState({ nova: '', confirmar: '' });
  const [saving, setSaving] = useState(false);
  const [showNova, setShowNova] = useState(false);
  const [showConfirmar, setShowConfirmar] = useState(false);

  const senhaForte = form.nova.length >= 8;
  const senhasIguais = form.nova === form.confirmar;

  const salvar = async () => {
    if (!senhaForte) { toast({ title: 'A senha deve ter pelo menos 8 caracteres', variant: 'destructive' }); return; }
    if (!senhasIguais) { toast({ title: 'As senhas não conferem', variant: 'destructive' }); return; }
    if (form.nova === '123456') { toast({ title: 'Escolha uma senha diferente da senha padrão', variant: 'destructive' }); return; }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: form.nova });
      if (error) throw error;

      // Marcar que não é mais primeiro acesso
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('profiles').update({ primeiro_acesso: false }).eq('id', user.id);
      }

      toast({ title: 'Senha definida com sucesso! 🎉', description: 'Bem-vindo ao RegulaSaúde!' });
      await refreshProfile();
      navigate('/dashboard', { replace: true });
    } catch (e) {
      toast({ title: 'Erro ao definir senha', description: e instanceof Error ? e.message : 'Tente novamente', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo / Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-9 h-9 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Primeiro Acesso</h1>
          <p className="text-muted-foreground text-sm">
            Para sua segurança, defina uma nova senha antes de continuar.
          </p>
        </div>

        <Card className="shadow-card border-border">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary" />Nova Senha
            </CardTitle>
            <CardDescription>Escolha uma senha segura com pelo menos 8 caracteres.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nova Senha</Label>
              <div className="relative">
                <Input
                  type={showNova ? 'text' : 'password'}
                  placeholder="Mínimo 8 caracteres"
                  value={form.nova}
                  onChange={e => setForm(f => ({ ...f, nova: e.target.value }))}
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowNova(v => !v)}
                >
                  {showNova ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {form.nova && (
                <p className={`text-xs mt-1 ${senhaForte ? 'text-secondary' : 'text-destructive'}`}>
                  {senhaForte ? '✓ Senha válida' : '✗ Mínimo 8 caracteres'}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Confirmar Nova Senha</Label>
              <div className="relative">
                <Input
                  type={showConfirmar ? 'text' : 'password'}
                  placeholder="Repita a nova senha"
                  value={form.confirmar}
                  onChange={e => setForm(f => ({ ...f, confirmar: e.target.value }))}
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowConfirmar(v => !v)}
                >
                  {showConfirmar ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {form.confirmar && (
                <p className={`text-xs mt-1 ${senhasIguais ? 'text-secondary' : 'text-destructive'}`}>
                  {senhasIguais ? '✓ Senhas conferem' : '✗ As senhas não conferem'}
                </p>
              )}
            </div>

            <Button
              className="w-full"
              onClick={salvar}
              disabled={saving || !senhaForte || !senhasIguais || !form.nova}
            >
              {saving ? 'Salvando...' : 'Definir Nova Senha e Entrar'}
            </Button>

            <button
              onClick={signOut}
              className="w-full text-xs text-muted-foreground hover:text-foreground underline"
            >
              Sair e entrar com outra conta
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
