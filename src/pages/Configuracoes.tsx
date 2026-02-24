import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Settings, User, Lock, Shield, FileText, Upload, Loader2, Trash2 } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

export default function Configuracoes() {
  const { profile, refreshProfile, isAdmin, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [savingPerfil, setSavingPerfil] = useState(false);
  const [savingSenha, setSavingSenha] = useState(false);
  const [savingCabecalho, setSavingCabecalho] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [formPerfil, setFormPerfil] = useState({ nome: profile?.nome ?? '', telefone: profile?.telefone ?? '', cpf: profile?.cpf ?? '' });
  const [formSenha, setFormSenha] = useState({ atual: '', nova: '', confirmar: '' });
  const [formCabecalho, setFormCabecalho] = useState({
    nome_prefeitura: '',
    endereco: '',
    telefone: '',
    email: '',
    cnpj: '',
    info_adicional: '',
    logo_url: '',
  });

  // Buscar config existente
  const { data: cabecalhoData, isLoading: loadingCabecalho } = useQuery({
    queryKey: ['config-cabecalho'],
    queryFn: async () => {
      const { data } = await supabase
        .from('config_cabecalho')
        .select('*')
        .maybeSingle();
      return data;
    },
    enabled: isAdmin,
  });

  useEffect(() => {
    if (cabecalhoData) {
      setFormCabecalho({
        nome_prefeitura: cabecalhoData.nome_prefeitura ?? '',
        endereco: cabecalhoData.endereco ?? '',
        telefone: cabecalhoData.telefone ?? '',
        email: cabecalhoData.email ?? '',
        cnpj: cabecalhoData.cnpj ?? '',
        info_adicional: cabecalhoData.info_adicional ?? '',
        logo_url: cabecalhoData.logo_url ?? '',
      });
    }
  }, [cabecalhoData]);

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

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast({ title: 'Selecione uma imagem', variant: 'destructive' }); return; }
    if (file.size > 2 * 1024 * 1024) { toast({ title: 'Imagem muito grande (máx 2MB)', variant: 'destructive' }); return; }

    setUploadingLogo(true);
    const municipioId = profile?.municipio_id;
    const ext = file.name.split('.').pop();
    const path = `${municipioId}/logo.${ext}`;

    const { error: upErr } = await supabase.storage.from('logos').upload(path, file, { upsert: true });
    if (upErr) {
      toast({ title: 'Erro no upload', description: upErr.message, variant: 'destructive' });
      setUploadingLogo(false);
      return;
    }

    const { data: urlData } = supabase.storage.from('logos').getPublicUrl(path);
    const logoUrl = urlData.publicUrl + '?t=' + Date.now();
    setFormCabecalho(f => ({ ...f, logo_url: logoUrl }));
    setUploadingLogo(false);
    toast({ title: 'Logo enviada com sucesso!' });
  };

  const removerLogo = () => {
    setFormCabecalho(f => ({ ...f, logo_url: '' }));
  };

  const salvarCabecalho = async () => {
    setSavingCabecalho(true);
    const municipioId = profile?.municipio_id;
    if (!municipioId) { toast({ title: 'Município não identificado', variant: 'destructive' }); setSavingCabecalho(false); return; }

    const payload = { ...formCabecalho, municipio_id: municipioId };

    if (cabecalhoData?.id) {
      const { error } = await supabase.from('config_cabecalho').update(payload).eq('id', cabecalhoData.id);
      if (error) { toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' }); setSavingCabecalho(false); return; }
    } else {
      const { error } = await supabase.from('config_cabecalho').insert(payload);
      if (error) { toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' }); setSavingCabecalho(false); return; }
    }

    toast({ title: 'Cabeçalho salvo com sucesso!' });
    queryClient.invalidateQueries({ queryKey: ['config-cabecalho'] });
    setSavingCabecalho(false);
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
        <TabsList className="flex-wrap">
          <TabsTrigger value="perfil" className="gap-2"><User className="w-4 h-4" />Meu Perfil</TabsTrigger>
          <TabsTrigger value="senha" className="gap-2"><Lock className="w-4 h-4" />Alterar Senha</TabsTrigger>
          {isAdmin && <TabsTrigger value="cabecalho" className="gap-2"><FileText className="w-4 h-4" />Cabeçalho Relatórios</TabsTrigger>}
        </TabsList>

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

        {isAdmin && (
          <TabsContent value="cabecalho">
            <Card className="shadow-card border-border">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><FileText className="w-4 h-4" />Cabeçalho dos Relatórios</CardTitle>
                <CardDescription>Configure as informações que aparecerão no cabeçalho dos relatórios exportados em PDF e CSV</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {loadingCabecalho ? (
                  <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                ) : (
                  <>
                    {/* Logo */}
                    <div className="space-y-2">
                      <Label className="font-semibold">Logo da Prefeitura</Label>
                      <div className="flex items-center gap-4">
                        {formCabecalho.logo_url ? (
                          <div className="relative">
                            <img src={formCabecalho.logo_url} alt="Logo" className="w-24 h-24 object-contain border rounded-lg bg-white p-1" />
                            <Button size="icon" variant="destructive" className="absolute -top-2 -right-2 w-6 h-6" onClick={removerLogo}>
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        ) : (
                          <div className="w-24 h-24 border-2 border-dashed rounded-lg flex items-center justify-center text-muted-foreground">
                            <Upload className="w-6 h-6" />
                          </div>
                        )}
                        <div>
                          <label className="cursor-pointer">
                            <Button variant="outline" size="sm" className="gap-2" asChild disabled={uploadingLogo}>
                              <span>
                                {uploadingLogo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                                {uploadingLogo ? 'Enviando...' : 'Enviar Logo'}
                              </span>
                            </Button>
                            <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} disabled={uploadingLogo} />
                          </label>
                          <p className="text-xs text-muted-foreground mt-1">PNG, JPG ou SVG. Máx 2MB.</p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Nome da Prefeitura / Secretaria</Label>
                      <Input placeholder="Prefeitura Municipal de..." value={formCabecalho.nome_prefeitura} onChange={e => setFormCabecalho(f => ({ ...f, nome_prefeitura: e.target.value }))} />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>CNPJ</Label>
                        <Input placeholder="00.000.000/0000-00" value={formCabecalho.cnpj} onChange={e => setFormCabecalho(f => ({ ...f, cnpj: e.target.value }))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Telefone</Label>
                        <Input placeholder="(00) 0000-0000" value={formCabecalho.telefone} onChange={e => setFormCabecalho(f => ({ ...f, telefone: e.target.value }))} />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>E-mail</Label>
                      <Input placeholder="contato@prefeitura.gov.br" value={formCabecalho.email} onChange={e => setFormCabecalho(f => ({ ...f, email: e.target.value }))} />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Endereço</Label>
                      <Input placeholder="Rua..., Nº, Bairro, Cidade - UF, CEP" value={formCabecalho.endereco} onChange={e => setFormCabecalho(f => ({ ...f, endereco: e.target.value }))} />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Informações Adicionais</Label>
                      <Textarea placeholder="Texto livre que aparecerá no cabeçalho (ex: Secretaria de Saúde)" rows={2} value={formCabecalho.info_adicional} onChange={e => setFormCabecalho(f => ({ ...f, info_adicional: e.target.value }))} />
                    </div>

                    <Button onClick={salvarCabecalho} disabled={savingCabecalho} className="gap-2">
                      {savingCabecalho ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      {savingCabecalho ? 'Salvando...' : 'Salvar Cabeçalho'}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
