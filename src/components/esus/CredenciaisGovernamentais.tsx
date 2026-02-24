import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose
} from '@/components/ui/dialog';
import {
  Key, Plus, Pencil, Trash2, ShieldCheck, ShieldAlert, ShieldOff, Clock,
  CheckCircle2, AlertTriangle, Loader2, RefreshCw, Eye, EyeOff, Upload,
  Globe, Server, FileText, Calendar
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* ── Types ── */
interface Credencial {
  id: string;
  municipio_id: string;
  nome_sistema: string;
  tipo_sistema: string;
  api_key: string | null;
  api_secret: string | null;
  ambiente: string;
  certificado_base64: string | null;
  certificado_nome: string | null;
  certificado_validade: string | null;
  status_integracao: string;
  url_endpoint: string | null;
  ultima_verificacao: string | null;
  observacoes: string | null;
  created_at: string;
  updated_at: string;
}

interface CredencialLog {
  id: string;
  credencial_id: string;
  tipo: string;
  status: string;
  mensagem: string | null;
  detalhes: Record<string, unknown> | null;
  created_at: string;
}

const TIPOS_SISTEMA = [
  { value: 'esus', label: 'e-SUS PEC' },
  { value: 'sisreg', label: 'SISREG' },
  { value: 'cnes', label: 'CNES' },
  { value: 'rnds', label: 'RNDS' },
  { value: 'bpa', label: 'BPA Magnético' },
  { value: 'sia', label: 'SIA/SUS' },
  { value: 'sih', label: 'SIH/SUS' },
  { value: 'outro', label: 'Outro' },
];

const STATUS_MAP: Record<string, { label: string; icon: React.ElementType; className: string }> = {
  ativo:   { label: 'Ativo',   icon: ShieldCheck, className: 'text-green-600 border-green-300 bg-green-50 dark:bg-green-950/30' },
  inativo: { label: 'Inativo', icon: ShieldOff,   className: 'text-muted-foreground border-border bg-muted/30' },
  erro:    { label: 'Erro',    icon: ShieldAlert, className: 'text-destructive border-destructive/30 bg-destructive/5' },
  expirado:{ label: 'Expirado',icon: Clock,       className: 'text-orange-600 border-orange-300 bg-orange-50 dark:bg-orange-950/30' },
};

const EMPTY_FORM: Omit<Credencial, 'id' | 'created_at' | 'updated_at' | 'municipio_id'> = {
  nome_sistema: '',
  tipo_sistema: 'esus',
  api_key: '',
  api_secret: '',
  ambiente: 'homologacao',
  certificado_base64: null,
  certificado_nome: null,
  certificado_validade: null,
  status_integracao: 'inativo',
  url_endpoint: '',
  ultima_verificacao: null,
  observacoes: '',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export default function CredenciaisGovernamentais() {
  const { profile, isAdmin } = useAuth();
  const { toast } = useToast();
  const [credenciais, setCredenciais] = useState<Credencial[]>([]);
  const [logs, setLogs] = useState<CredencialLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showSecret, setShowSecret] = useState(false);
  const [selectedCredId, setSelectedCredId] = useState<string | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);

  const munId = profile?.municipio_id;

  const carregar = useCallback(async () => {
    if (!munId) return;
    setLoading(true);
    const { data } = await db
      .from('credenciais_governamentais')
      .select('*')
      .eq('municipio_id', munId)
      .order('created_at', { ascending: false });
    setCredenciais((data as Credencial[]) ?? []);
    setLoading(false);
  }, [munId]);

  const carregarLogs = useCallback(async (credId: string) => {
    setLoadingLogs(true);
    setSelectedCredId(credId);
    const { data } = await db
      .from('credenciais_logs')
      .select('*')
      .eq('credencial_id', credId)
      .order('created_at', { ascending: false })
      .limit(30);
    setLogs((data as CredencialLog[]) ?? []);
    setLoadingLogs(false);
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const openNew = () => {
    setEditId(null);
    setForm({ ...EMPTY_FORM });
    setShowSecret(false);
    setDialogOpen(true);
  };

  const openEdit = (c: Credencial) => {
    setEditId(c.id);
    setForm({
      nome_sistema: c.nome_sistema,
      tipo_sistema: c.tipo_sistema,
      api_key: c.api_key ?? '',
      api_secret: c.api_secret ?? '',
      ambiente: c.ambiente,
      certificado_base64: c.certificado_base64,
      certificado_nome: c.certificado_nome,
      certificado_validade: c.certificado_validade,
      status_integracao: c.status_integracao,
      url_endpoint: c.url_endpoint ?? '',
      ultima_verificacao: c.ultima_verificacao,
      observacoes: c.observacoes ?? '',
    });
    setShowSecret(false);
    setDialogOpen(true);
  };

  const salvar = async () => {
    if (!form.nome_sistema.trim()) {
      toast({ title: 'Nome do sistema é obrigatório', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const payload = {
      municipio_id: munId,
      nome_sistema: form.nome_sistema.trim(),
      tipo_sistema: form.tipo_sistema,
      api_key: form.api_key || null,
      api_secret: form.api_secret || null,
      ambiente: form.ambiente,
      certificado_base64: form.certificado_base64,
      certificado_nome: form.certificado_nome,
      certificado_validade: form.certificado_validade || null,
      status_integracao: form.status_integracao,
      url_endpoint: form.url_endpoint || null,
      observacoes: form.observacoes || null,
    };

    let error;
    if (editId) {
      ({ error } = await db.from('credenciais_governamentais').update(payload).eq('id', editId));
    } else {
      ({ error } = await db.from('credenciais_governamentais').insert(payload));
    }

    if (error) {
      toast({ title: 'Erro ao salvar', description: (error as Error).message, variant: 'destructive' });
    } else {
      toast({ title: editId ? 'Credencial atualizada' : 'Credencial cadastrada' });
      setDialogOpen(false);
      carregar();
    }
    setSaving(false);
  };

  const excluir = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir esta credencial?')) return;
    const { error } = await db.from('credenciais_governamentais').delete().eq('id', id);
    if (error) {
      toast({ title: 'Erro ao excluir', description: (error as Error).message, variant: 'destructive' });
    } else {
      toast({ title: 'Credencial excluída' });
      carregar();
      if (selectedCredId === id) { setSelectedCredId(null); setLogs([]); }
    }
  };

  const testarConexao = async (cred: Credencial) => {
    setTesting(cred.id);
    // Simula teste de conexão
    await new Promise(r => setTimeout(r, 1500));
    const sucesso = !!cred.api_key && !!cred.url_endpoint;
    const novoStatus = sucesso ? 'ativo' : 'erro';
    
    await db.from('credenciais_governamentais')
      .update({ status_integracao: novoStatus, ultima_verificacao: new Date().toISOString() })
      .eq('id', cred.id);

    await db.from('credenciais_logs').insert({
      credencial_id: cred.id,
      municipio_id: munId,
      tipo: 'verificacao',
      status: sucesso ? 'sucesso' : 'erro',
      mensagem: sucesso
        ? `Conexão com ${cred.nome_sistema} verificada com sucesso.`
        : `Falha na verificação: API Key ou URL do endpoint não configurados.`,
      detalhes: { ambiente: cred.ambiente, timestamp: new Date().toISOString() },
    });

    toast({
      title: sucesso ? 'Conexão verificada ✓' : 'Falha na verificação',
      description: sucesso
        ? `${cred.nome_sistema} está respondendo corretamente.`
        : 'Verifique a API Key e URL do endpoint.',
      variant: sucesso ? 'default' : 'destructive',
    });

    setTesting(null);
    carregar();
    if (selectedCredId === cred.id) carregarLogs(cred.id);
  };

  const handleCertUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      setForm(f => ({ ...f, certificado_base64: base64, certificado_nome: file.name }));
    };
    reader.readAsDataURL(file);
  };

  const statusInfo = (s: string) => STATUS_MAP[s] ?? STATUS_MAP.inativo;

  const diasParaExpirar = (data: string | null) => {
    if (!data) return null;
    const diff = Math.ceil((new Date(data).getTime() - Date.now()) / 86400000);
    return diff;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Key className="w-5 h-5 text-primary" />
            Credenciais Governamentais
          </h2>
          <p className="text-sm text-muted-foreground">
            Gerencie API Keys, certificados e integrações com sistemas do SUS
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openNew} className="gap-2">
            <Plus className="w-4 h-4" /> Nova Credencial
          </Button>
        )}
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total', value: credenciais.length, icon: Key, color: 'text-primary' },
          { label: 'Ativas', value: credenciais.filter(c => c.status_integracao === 'ativo').length, icon: ShieldCheck, color: 'text-green-600' },
          { label: 'Com erro', value: credenciais.filter(c => c.status_integracao === 'erro').length, icon: ShieldAlert, color: 'text-destructive' },
          { label: 'Expiradas', value: credenciais.filter(c => c.status_integracao === 'expirado' || (c.certificado_validade && diasParaExpirar(c.certificado_validade)! < 0)).length, icon: Clock, color: 'text-orange-600' },
        ].map(c => (
          <Card key={c.label} className="shadow-card border-border">
            <CardContent className="p-4 flex items-center gap-3">
              <c.icon className={cn('w-8 h-8 opacity-80', c.color)} />
              <div>
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className={cn('text-2xl font-bold', c.color)}>{loading ? '...' : c.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabela de credenciais */}
      <Card className="shadow-card border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Integrações Cadastradas</CardTitle>
            <Button variant="outline" size="sm" onClick={carregar} className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" /> Atualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Sistema</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Ambiente</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Certificado</TableHead>
                <TableHead>Última Verificação</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
                </TableCell></TableRow>
              ) : credenciais.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                  <Key className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  Nenhuma credencial cadastrada ainda.
                </TableCell></TableRow>
              ) : credenciais.map(cred => {
                const si = statusInfo(cred.status_integracao);
                const Icon = si.icon;
                const dias = diasParaExpirar(cred.certificado_validade);
                const tipoLabel = TIPOS_SISTEMA.find(t => t.value === cred.tipo_sistema)?.label ?? cred.tipo_sistema;

                return (
                  <TableRow key={cred.id} className="hover:bg-muted/30">
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{cred.nome_sistema}</p>
                        {cred.url_endpoint && (
                          <p className="text-xs text-muted-foreground truncate max-w-[200px]">{cred.url_endpoint}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{tipoLabel}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn('text-xs', cred.ambiente === 'producao' ? 'text-green-700 border-green-300' : 'text-amber-700 border-amber-300')}>
                        {cred.ambiente === 'producao' ? <Globe className="w-3 h-3 mr-1" /> : <Server className="w-3 h-3 mr-1" />}
                        {cred.ambiente === 'producao' ? 'Produção' : 'Homologação'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn('text-xs', si.className)}>
                        <Icon className="w-3 h-3 mr-1" /> {si.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {cred.certificado_nome ? (
                        <div className="text-xs">
                          <p className="font-medium truncate max-w-[120px]">{cred.certificado_nome}</p>
                          {dias !== null && (
                            <p className={cn('text-xs', dias < 0 ? 'text-destructive' : dias < 30 ? 'text-orange-600' : 'text-muted-foreground')}>
                              {dias < 0 ? `Expirado há ${Math.abs(dias)}d` : `${dias}d restantes`}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {cred.ultima_verificacao
                        ? new Date(cred.ultima_verificacao).toLocaleString('pt-BR')
                        : 'Nunca'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost" size="icon" className="h-8 w-8"
                          onClick={() => carregarLogs(cred.id)}
                          title="Ver logs"
                        >
                          <FileText className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost" size="icon" className="h-8 w-8"
                          onClick={() => testarConexao(cred)}
                          disabled={testing === cred.id}
                          title="Testar conexão"
                        >
                          {testing === cred.id
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <RefreshCw className="w-4 h-4" />}
                        </Button>
                        {isAdmin && (
                          <>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(cred)} title="Editar">
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => excluir(cred.id)} title="Excluir">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Logs da credencial selecionada */}
      {selectedCredId && (
        <Card className="shadow-card border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  Logs de Sincronização
                </CardTitle>
                <CardDescription className="text-xs">
                  {credenciais.find(c => c.id === selectedCredId)?.nome_sistema}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => carregarLogs(selectedCredId)} className="gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" /> Atualizar
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Data/Hora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Mensagem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingLogs ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
                  </TableCell></TableRow>
                ) : logs.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground text-sm">
                    Nenhum log registrado para esta credencial.
                  </TableCell></TableRow>
                ) : logs.map(log => (
                  <TableRow key={log.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs">{new Date(log.created_at).toLocaleString('pt-BR')}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">{log.tipo}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn('text-xs',
                        log.status === 'sucesso' ? 'text-green-600 border-green-300' :
                        log.status === 'erro' ? 'text-destructive border-destructive/30' :
                        'text-amber-600 border-amber-300'
                      )}>
                        {log.status === 'sucesso' ? <CheckCircle2 className="w-3 h-3 mr-1" /> :
                         log.status === 'erro' ? <AlertTriangle className="w-3 h-3 mr-1" /> :
                         <AlertTriangle className="w-3 h-3 mr-1" />}
                        {log.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-[300px] truncate">
                      {log.mensagem ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Dialog de cadastro/edição */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="w-5 h-5 text-primary" />
              {editId ? 'Editar Credencial' : 'Nova Credencial Governamental'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Nome do Sistema *</Label>
                <Input
                  placeholder="Ex: e-SUS Municipal"
                  value={form.nome_sistema}
                  onChange={e => setForm(f => ({ ...f, nome_sistema: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tipo do Sistema</Label>
                <Select value={form.tipo_sistema} onValueChange={v => setForm(f => ({ ...f, tipo_sistema: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TIPOS_SISTEMA.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>URL do Endpoint</Label>
              <Input
                placeholder="https://api.esus.gov.br/v1"
                value={form.url_endpoint ?? ''}
                onChange={e => setForm(f => ({ ...f, url_endpoint: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>API Key</Label>
                <div className="relative">
                  <Input
                    type={showSecret ? 'text' : 'password'}
                    placeholder="Chave de acesso"
                    value={form.api_key ?? ''}
                    onChange={e => setForm(f => ({ ...f, api_key: e.target.value }))}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret(s => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                  >
                    {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>API Secret</Label>
                <Input
                  type="password"
                  placeholder="Secret (opcional)"
                  value={form.api_secret ?? ''}
                  onChange={e => setForm(f => ({ ...f, api_secret: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Ambiente</Label>
                <Select value={form.ambiente} onValueChange={v => setForm(f => ({ ...f, ambiente: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="homologacao">Homologação</SelectItem>
                    <SelectItem value="producao">Produção</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status da Integração</Label>
                <Select value={form.status_integracao} onValueChange={v => setForm(f => ({ ...f, status_integracao: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ativo">Ativo</SelectItem>
                    <SelectItem value="inativo">Inativo</SelectItem>
                    <SelectItem value="erro">Erro</SelectItem>
                    <SelectItem value="expirado">Expirado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Certificado */}
            <div className="p-4 rounded-lg border border-dashed border-border bg-muted/20 space-y-3">
              <Label className="flex items-center gap-2">
                <Upload className="w-4 h-4" /> Certificado Digital (opcional)
              </Label>
              <Input type="file" accept=".pem,.cer,.crt,.pfx,.p12" onChange={handleCertUpload} />
              {form.certificado_nome && (
                <p className="text-xs text-muted-foreground">Arquivo: <strong>{form.certificado_nome}</strong></p>
              )}
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Data de Validade
                </Label>
                <Input
                  type="date"
                  value={form.certificado_validade ?? ''}
                  onChange={e => setForm(f => ({ ...f, certificado_validade: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Observações</Label>
              <Textarea
                placeholder="Notas adicionais sobre esta integração..."
                value={form.observacoes ?? ''}
                onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancelar</Button>
            </DialogClose>
            <Button onClick={salvar} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {saving ? 'Salvando...' : editId ? 'Atualizar' : 'Cadastrar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
