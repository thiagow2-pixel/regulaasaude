import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Settings, User, Lock, Shield } from 'lucide-react';

export default function Configuracoes() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [savingPerfil, setSavingPerfil] = useState(false);
  const [savingSenha, setSavingSenha] = useState(false);
  const [formPerfil, setFormPerfil] = useState({ nome: profile?.nome ?? '', telefone: profile?.telefone ?? '', cpf: profile?.cpf ?? '' });
  const [formSenha, setFormSenha] = useState({ atual: '', nova: '', confirmar: '' });

  const salvarPerfil = async () => {
    setSavingPerfil(true);
    const { error } = await supabase.from('profiles').update({ nome: formPerfil.nome, telefone: formPerfil.telefone || null, cpf: formPerfil.cpf || null }).eq('id', profile!.id);
    if (error) toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Perfil atualizado!' }); await refreshProfile(); }
    setSavingPerfil(false);
  };

  const salvarSenha = async () => {
    if (formSenha.nova !== formSenha.confirmar) { toast({ title: 'As senhas não conferem', variant: 'destructive' }); return; }
    if (formSenha.nova.length < 8) { toast({ title: 'A senha deve ter pelo menos 8 caracteres', variant: 'destructive' }); return; }
    setSavingSenha(true);
    const { error } = await supabase.auth.updateUser({ password: formSenha.nova });
    if (error) toast({ title: 'Erro ao alterar senha', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Senha alterada com sucesso!' }); setFormSenha({ atual: '', nova: '', confirmar: '' }); }
    setSavingSenha(false);
  };

  const initials = profile?.nome ? profile.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : 'US';

  const roleLabels: Record<string, string> = {
    master_saas: 'Master SaaS', admin_municipal: 'Admin Municipal',
    operacional: 'Operacional', posto_saude: 'Posto de Saúde', unidade: 'Unidade'
  };

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Settings className="w-6 h-6 text-primary" />Configurações</h1>
        <p className="text-muted-foreground mt-1">Gerencie seu perfil e preferências</p>
      </div>

      {/* Avatar e info rápida */}
      <Card className="shadow-card border-border">
        <CardContent className="p-5 flex items-center gap-4">
          <Avatar className="w-16 h-16">
            <AvatarFallback className="text-lg font-bold bg-primary text-primary-foreground">{initials}</AvatarFallback>
          </Avatar>
          <div>
            <p className="text-lg font-semibold text-foreground">{profile?.nome}</p>
            <p className="text-sm text-muted-foreground">{profile?.email}</p>
            <div className="flex gap-2 mt-1.5">
              <Badge variant="outline" className="text-xs capitalize"><Shield className="w-3 h-3 mr-1" />{roleLabels[profile?.role ?? ''] ?? profile?.role}</Badge>
              {profile?.ativo && <Badge className="text-xs bg-secondary/15 text-secondary border-secondary/30">Ativo</Badge>}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="perfil">
        <TabsList><TabsTrigger value="perfil" className="gap-2"><User className="w-4 h-4" />Meu Perfil</TabsTrigger><TabsTrigger value="senha" className="gap-2"><Lock className="w-4 h-4" />Alterar Senha</TabsTrigger></TabsList>

        <TabsContent value="perfil">
          <Card className="shadow-card border-border">
            <CardHeader><CardTitle className="text-base">Informações Pessoais</CardTitle><CardDescription>Atualize seus dados cadastrais</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5"><Label>Nome Completo</Label><Input value={formPerfil.nome} onChange={e => setFormPerfil(f => ({ ...f, nome: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>E-mail</Label><Input value={profile?.email ?? ''} disabled className="bg-muted" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Telefone</Label><Input placeholder="(00) 00000-0000" value={formPerfil.telefone} onChange={e => setFormPerfil(f => ({ ...f, telefone: e.target.value }))} /></div>
                <div className="space-y-1.5"><Label>CPF</Label><Input placeholder="000.000.000-00" value={formPerfil.cpf} onChange={e => setFormPerfil(f => ({ ...f, cpf: e.target.value }))} /></div>
              </div>
              <div className="space-y-1.5"><Label>Função / Perfil</Label><Input value={roleLabels[profile?.role ?? ''] ?? profile?.role ?? ''} disabled className="bg-muted capitalize" /></div>
              <Button onClick={salvarPerfil} disabled={savingPerfil}>{savingPerfil ? 'Salvando...' : 'Salvar Perfil'}</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="senha">
          <Card className="shadow-card border-border">
            <CardHeader><CardTitle className="text-base">Alterar Senha</CardTitle><CardDescription>Escolha uma senha forte com pelo menos 8 caracteres</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5"><Label>Nova Senha</Label><Input type="password" placeholder="Mínimo 8 caracteres" value={formSenha.nova} onChange={e => setFormSenha(f => ({ ...f, nova: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Confirmar Nova Senha</Label><Input type="password" value={formSenha.confirmar} onChange={e => setFormSenha(f => ({ ...f, confirmar: e.target.value }))} /></div>
              {formSenha.nova && formSenha.confirmar && formSenha.nova !== formSenha.confirmar && (
                <p className="text-xs text-destructive">As senhas não conferem</p>
              )}
              <Button onClick={salvarSenha} disabled={savingSenha}>{savingSenha ? 'Alterando...' : 'Alterar Senha'}</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
