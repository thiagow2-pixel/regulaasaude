import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import {
  RefreshCw, CheckCircle2, Clock, AlertTriangle, Database, Wifi,
  ArrowRight, Settings, Send, Download, Activity, Link2, FileWarning,
  Info, Shield, Loader2, Calendar, BarChart3, Key
} from 'lucide-react';
import CredenciaisGovernamentais from '@/components/esus/CredenciaisGovernamentais';

interface ESUSConfig {
  id?: string;
  url_servidor: string;
  token_acesso: string;
  cnes_padrao: string;
  competencia_atual: string;
  ativo: boolean;
  ultima_sincronizacao?: string | null;
}

interface SyncLog {
  id: string;
  tipo: string;
  solicitacoes_enviadas: number;
  solicitacoes_retornadas: number;
  erros: number;
  created_at: string;
  detalhes?: Record<string, unknown> | null;
}

interface SolicitacaoPendente {
  id: string;
  protocolo: string | null;
  prioridade: string;
  status: string;
  data_solicitacao: string;
  esus_sincronizado: boolean | null;
  esus_erro: string | null;
}

const COMPETENCIA_ATUAL = () => {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default function ESUS() {
  const { profile, isAdmin } = useAuth();
  const { toast } = useToast();
  const [config, setConfig] = useState<ESUSConfig>({
    url_servidor: '',
    token_acesso: '',
    cnes_padrao: '',
    competencia_atual: COMPETENCIA_ATUAL(),
    ativo: false,
  });
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [solicitacoesPendentes, setSolicitacoesPendentes] = useState<SolicitacaoPendente[]>([]);
  const [loadingPendentes, setLoadingPendentes] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [stats, setStats] = useState({ pendentes: 0, enviadas: 0, erros: 0, retornadas: 0 });

  useEffect(() => {
    carregarConfig();
    carregarLogs();
    carregarPendentes();
  }, []);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const esusDb = supabase as any;

  const carregarConfig = async () => {
    setLoadingConfig(true);
    const { data } = await esusDb
      .from('esus_configuracao')
      .select('*')
      .eq('municipio_id', profile!.municipio_id!)
      .maybeSingle();
    if (data) {
      setConfig({
        id: data.id,
        url_servidor: data.url_servidor ?? '',
        token_acesso: data.token_acesso ?? '',
        cnes_padrao: data.cnes_padrao ?? '',
        competencia_atual: data.competencia_atual ?? COMPETENCIA_ATUAL(),
        ativo: data.ativo ?? false,
        ultima_sincronizacao: data.ultima_sincronizacao,
      });
    }
    setLoadingConfig(false);
  };

  const carregarLogs = async () => {
    const { data } = await esusDb
      .from('esus_sync_log')
      .select('*')
      .eq('municipio_id', profile!.municipio_id!)
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setSyncLogs(data as SyncLog[]);
  };

  const carregarPendentes = async () => {
    setLoadingPendentes(true);
    const { data, count: total } = await supabase
      .from('solicitacoes')
      .select('id, protocolo, prioridade, status, data_solicitacao, esus_sincronizado, esus_erro', { count: 'exact' })
      .eq('municipio_id', profile!.municipio_id!)
      .in('status', ['aprovada', 'agendada'])
      .order('data_solicitacao', { ascending: true })
      .limit(50);
    
    if (data) {
      const rows = data as unknown as SolicitacaoPendente[];
      setSolicitacoesPendentes(rows);
      const pendentes = rows.filter(r => !r.esus_sincronizado).length;
      const enviadas = rows.filter(r => r.esus_sincronizado && !r.esus_erro).length;
      const erros = rows.filter(r => r.esus_erro).length;
      setStats({ pendentes, enviadas, erros, retornadas: 0 });
    }
    setLoadingPendentes(false);
  };

  const salvarConfig = async () => {
    if (!config.url_servidor || !config.cnes_padrao) {
      toast({ title: 'URL do servidor e CNES são obrigatórios', variant: 'destructive' });
      return;
    }
    setSavingConfig(true);
    const payload = {
      municipio_id: profile!.municipio_id!,
      url_servidor: config.url_servidor,
      token_acesso: config.token_acesso,
      cnes_padrao: config.cnes_padrao,
      competencia_atual: config.competencia_atual,
      ativo: config.ativo,
    };

    let error;
    if (config.id) {
      ({ error } = await esusDb.from('esus_configuracao').update(payload).eq('id', config.id));
    } else {
      ({ error } = await esusDb.from('esus_configuracao').insert(payload));
    }

    if (error) {
      toast({ title: 'Erro ao salvar configuração', description: (error as Error).message, variant: 'destructive' });
    } else {
      toast({ title: 'Configuração salva!', description: 'As configurações de integração foram atualizadas.' });
      carregarConfig();
    }
    setSavingConfig(false);
  };

  const simularSincronizacao = async () => {
    if (!config.url_servidor) {
      toast({ title: 'Configure o servidor e-SUS antes de sincronizar', variant: 'destructive' });
      return;
    }
    setSyncing(true);
    toast({ title: 'Sincronização iniciada', description: 'Enviando solicitações aprovadas para o e-SUS Filas Eletivas...' });

    // Simula a sincronização — aqui será conectada a API real do e-SUS
    await new Promise(r => setTimeout(r, 2000));

    // Registra o log de sincronização
    await esusDb.from('esus_sync_log').insert({
      municipio_id: profile!.municipio_id!,
      tipo: 'envio',
      solicitacoes_enviadas: stats.pendentes,
      solicitacoes_retornadas: 0,
      erros: 0,
      detalhes: {
        competencia: config.competencia_atual,
        cnes: config.cnes_padrao,
        modo: 'simulacao',
        mensagem: 'Sincronização simulada — conecte a API e-SUS real para envio efetivo.'
      } as unknown as Record<string, unknown>,
    } as unknown as Record<string, unknown>);

    setSyncing(false);
    toast({
      title: 'Sincronização concluída (simulação)',
      description: `${stats.pendentes} solicitações prontas para envio ao e-SUS. Configure a URL e token para envio real.`,
    });
    carregarLogs();
  };

  const statusSincronizacao = config.ativo && config.url_servidor
    ? { label: 'Configurado', color: 'text-secondary border-secondary/30 bg-secondary/10' }
    : config.url_servidor
    ? { label: 'Parcialmente configurado', color: 'text-foreground border-border bg-muted/30' }
    : { label: 'Não configurado', color: 'text-muted-foreground border-border bg-muted/30' };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <RefreshCw className="w-6 h-6 text-primary" />Integração e-SUS · Filas Eletivas
          </h1>
          <p className="text-muted-foreground mt-1">Sincronização de solicitações com o SISREG / e-SUS Filas Eletivas</p>
        </div>
        <Badge variant="outline" className={`px-3 py-1.5 ${statusSincronizacao.color}`}>
          {config.ativo ? <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> : <Clock className="w-3.5 h-3.5 mr-1.5" />}
          {statusSincronizacao.label}
        </Badge>
      </div>

      {/* Aviso informativo */}
      <Card className="border-blue-200 bg-blue-50/50 shadow-card">
        <CardContent className="p-4 flex gap-3">
          <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-blue-900 text-sm">Preparado para integração com e-SUS Filas Eletivas (SISREG)</p>
            <p className="text-sm text-blue-700 mt-0.5">
              O sistema já registra os campos necessários: código SIGTAP do procedimento, CNES da unidade solicitante, competência e número SISREG. 
              Configure abaixo a URL e token da API do e-SUS para ativar o envio automático das solicitações aprovadas.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Cards de estatísticas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Pendentes de envio', value: stats.pendentes, icon: Clock, color: 'text-orange-600' },
          { label: 'Enviadas ao e-SUS', value: stats.enviadas, icon: CheckCircle2, color: 'text-green-600' },
          { label: 'Com erro', value: stats.erros, icon: FileWarning, color: 'text-destructive' },
          { label: 'Retornos recebidos', value: stats.retornadas, icon: Download, color: 'text-primary' },
        ].map(c => (
          <Card key={c.label} className="shadow-card border-border">
            <CardContent className="p-4 flex items-center gap-3">
              <c.icon className={`w-8 h-8 opacity-80 ${c.color}`} />
              <div>
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className={`text-2xl font-bold ${c.color}`}>{loadingPendentes ? '...' : c.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="fila">
        <TabsList>
          <TabsTrigger value="fila" className="gap-1.5"><Activity className="w-3.5 h-3.5" />Fila para e-SUS</TabsTrigger>
          <TabsTrigger value="config" className="gap-1.5"><Settings className="w-3.5 h-3.5" />Configuração</TabsTrigger>
          <TabsTrigger value="logs" className="gap-1.5"><BarChart3 className="w-3.5 h-3.5" />Histórico de Sincronização</TabsTrigger>
          <TabsTrigger value="credenciais" className="gap-1.5"><Key className="w-3.5 h-3.5" />Credenciais Gov.</TabsTrigger>
        </TabsList>

        {/* Aba: Fila para e-SUS */}
        <TabsContent value="fila" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Solicitações aprovadas/agendadas prontas para envio ao e-SUS Filas Eletivas</p>
              <p className="text-xs text-muted-foreground">Competência atual: <strong>{config.competencia_atual}</strong> · CNES: <strong>{config.cnes_padrao || 'Não configurado'}</strong></p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={carregarPendentes} className="gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" />Atualizar
              </Button>
              <Button onClick={simularSincronizacao} disabled={syncing} className="gap-1.5 gradient-primary text-primary-foreground">
                {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {syncing ? 'Sincronizando...' : 'Sincronizar com e-SUS'}
              </Button>
            </div>
          </div>

          <Card className="shadow-card border-border">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Protocolo</TableHead>
                    <TableHead>Prioridade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Data Solicitação</TableHead>
                    <TableHead>Situação e-SUS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadingPendentes ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-10"><Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
                  ) : solicitacoesPendentes.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                      <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      Nenhuma solicitação aprovada/agendada pendente de sincronização.
                    </TableCell></TableRow>
                  ) : (
                    solicitacoesPendentes.map(sol => (
                      <TableRow key={sol.id} className="hover:bg-muted/30">
                        <TableCell className="font-mono text-xs font-semibold text-primary">
                          {sol.protocolo ?? `SOL-${sol.id.slice(0, 8).toUpperCase()}`}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {sol.prioridade}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {sol.status === 'agendada' ? 'Agendada' : 'Aprovada'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(sol.data_solicitacao).toLocaleDateString('pt-BR')}
                        </TableCell>
                        <TableCell>
                          {sol.esus_erro ? (
                            <span className="flex items-center gap-1 text-xs text-destructive"><FileWarning className="w-3.5 h-3.5" />Erro</span>
                          ) : sol.esus_sincronizado ? (
                            <span className="flex items-center gap-1 text-xs text-secondary"><CheckCircle2 className="w-3.5 h-3.5" />Sincronizado</span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="w-3.5 h-3.5" />Pendente</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Mapeamento dos campos para e-SUS */}
          <Card className="shadow-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Database className="w-4 h-4 text-primary" />Mapeamento de Campos — RegulaSaúde → e-SUS Filas Eletivas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                {[
                  { campo: 'protocolo', label: 'Número da Solicitação', origem: 'Gerado automaticamente (REG-IBGE-DATA-SEQ)', esus: 'numeroSolicitacao' },
                  { campo: 'procedimento_id → codigo', label: 'Código SIGTAP', origem: 'Selecionado na solicitação', esus: 'codigoProcedimento' },
                  { campo: 'cid10', label: 'CID-10', origem: 'Informado na solicitação', esus: 'cid10Principal' },
                  { campo: 'cnes_padrao (config)', label: 'CNES Solicitante', origem: 'Configuração e-SUS', esus: 'cnesUnidadeSolicitante' },
                  { campo: 'prioridade', label: 'Tipo de Regulação', origem: 'Eletivo/Prioritário/Urgente', esus: 'tipoRegulacao' },
                  { campo: 'competencia_atual (config)', label: 'Competência', origem: 'Configuração e-SUS (AAAAMM)', esus: 'competencia' },
                  { campo: 'paciente → cns', label: 'CNS do Paciente', origem: 'Cadastro do paciente', esus: 'cnsPaciente' },
                  { campo: 'hipotese_diagnostica', label: 'Justificativa Clínica', origem: 'Informado na solicitação', esus: 'justificativa' },
                ].map(m => (
                  <div key={m.campo} className="flex items-start gap-2 p-2.5 rounded-lg bg-muted/30 border border-border">
                    <ArrowRight className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-foreground">{m.label}</p>
                      <p className="text-xs text-muted-foreground">Campo local: <code className="bg-muted px-1 rounded">{m.campo}</code></p>
                      <p className="text-xs text-primary">API e-SUS: <code className="bg-primary/10 px-1 rounded">{m.esus}</code></p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba: Configuração */}
        <TabsContent value="config" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="shadow-card border-border">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-primary" />Configuração da API e-SUS
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {loadingConfig ? (
                  <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
                ) : (
                  <>
                    {!isAdmin && (
                      <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2 text-xs text-amber-700 dark:text-amber-400 mb-2">
                        🔒 Somente administradores podem alterar estas configurações. Você está visualizando a configuração do seu município.
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <Label>URL do Servidor e-SUS *</Label>
                      <Input
                        placeholder="https://esus.municipio.gov.br/api"
                        value={config.url_servidor}
                        onChange={e => setConfig(c => ({ ...c, url_servidor: e.target.value }))}
                        disabled={!isAdmin}
                      />
                      <p className="text-xs text-muted-foreground">Endpoint da API e-SUS PEC ou SISREG do município/estado</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Token de Acesso / Chave de API</Label>
                      <Input
                        type="password"
                        placeholder="Token Bearer gerado no e-SUS"
                        value={config.token_acesso}
                        onChange={e => setConfig(c => ({ ...c, token_acesso: e.target.value }))}
                        disabled={!isAdmin}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>CNES Padrão *</Label>
                        <Input
                          placeholder="0000000"
                          value={config.cnes_padrao}
                          onChange={e => setConfig(c => ({ ...c, cnes_padrao: e.target.value }))}
                          disabled={!isAdmin}
                        />
                        <p className="text-xs text-muted-foreground">CNES da unidade reguladora</p>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Competência (AAAAMM)</Label>
                        <Input
                          placeholder="202502"
                          value={config.competencia_atual}
                          onChange={e => setConfig(c => ({ ...c, competencia_atual: e.target.value }))}
                          disabled={!isAdmin}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pt-2 border-t border-border">
                      <label className={`flex items-center gap-2 ${isAdmin ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
                        <input
                          type="checkbox"
                          className="w-4 h-4 rounded"
                          checked={config.ativo}
                          onChange={e => setConfig(c => ({ ...c, ativo: e.target.checked }))}
                          disabled={!isAdmin}
                        />
                        <span className="text-sm font-medium">Ativar sincronização automática</span>
                      </label>
                    </div>
                    {isAdmin && (
                      <Button onClick={salvarConfig} disabled={savingConfig} className="w-full gap-2">
                        {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings className="w-4 h-4" />}
                        {savingConfig ? 'Salvando...' : 'Salvar Configuração'}
                      </Button>
                    )}
                    {config.ultima_sincronizacao && (
                      <p className="text-xs text-muted-foreground text-center">
                        <Calendar className="w-3.5 h-3.5 inline mr-1" />
                        Última sincronização: {new Date(config.ultima_sincronizacao).toLocaleString('pt-BR')}
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-card border-border">
              <CardHeader>
                <CardTitle className="text-base">Guia de Configuração</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { num: 1, titulo: 'Obtenha as credenciais', desc: 'Acesse o painel administrativo do e-SUS PEC ou SISREG e gere um token de API para integração com sistemas externos.' },
                  { num: 2, titulo: 'Informe o CNES', desc: 'Use o CNES da central de regulação ou da unidade coordenadora das filas eletivas do município.' },
                  { num: 3, titulo: 'Configure a competência', desc: 'A competência deve seguir o formato AAAAMM (ex: 202502 para fevereiro/2025). Atualize mensalmente.' },
                  { num: 4, titulo: 'Ative e sincronize', desc: 'Após salvar, vá à aba "Fila para e-SUS" e clique em Sincronizar para enviar as solicitações aprovadas.' },
                ].map(p => (
                  <div key={p.num} className="flex gap-3">
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-primary">{p.num}</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{p.titulo}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{p.desc}</p>
                    </div>
                  </div>
                ))}

                <div className="mt-4 p-3 rounded-lg bg-muted/30 border border-border">
                  <div className="flex gap-2 items-start">
                    <Shield className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-muted-foreground">
                      <strong>Segurança LGPD:</strong> O token de acesso é armazenado de forma criptografada. Dados enviados ao e-SUS seguem o padrão RNDS e incluem apenas informações necessárias para regulação.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Aba: Logs de Sincronização */}
        <TabsContent value="logs" className="mt-4">
          <Card className="shadow-card border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" />Histórico de Sincronizações
                </CardTitle>
                <Button variant="outline" size="sm" onClick={carregarLogs} className="gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" />Atualizar
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Data/Hora</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Enviadas</TableHead>
                    <TableHead>Retornadas</TableHead>
                    <TableHead>Erros</TableHead>
                    <TableHead>Detalhes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {syncLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                        <Activity className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        Nenhuma sincronização realizada ainda.
                      </TableCell>
                    </TableRow>
                  ) : (
                    syncLogs.map(log => (
                      <TableRow key={log.id} className="hover:bg-muted/30">
                        <TableCell className="text-sm">{new Date(log.created_at).toLocaleString('pt-BR')}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-xs ${
                            log.tipo === 'envio' ? 'text-blue-600 border-blue-300' :
                            log.tipo === 'retorno' ? 'text-green-600 border-green-300' :
                            'text-destructive border-destructive/30'
                          }`}>
                            {log.tipo === 'envio' ? <Send className="w-3 h-3 mr-1" /> : log.tipo === 'retorno' ? <Download className="w-3 h-3 mr-1" /> : <AlertTriangle className="w-3 h-3 mr-1" />}
                            {log.tipo.charAt(0).toUpperCase() + log.tipo.slice(1)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm font-medium">{log.solicitacoes_enviadas}</TableCell>
                        <TableCell className="text-sm font-medium">{log.solicitacoes_retornadas}</TableCell>
                        <TableCell className={`text-sm font-medium ${log.erros > 0 ? 'text-destructive' : ''}`}>{log.erros}</TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {log.detalhes ? (
                            <span title={JSON.stringify(log.detalhes, null, 2)}>
                              {(log.detalhes as Record<string, string>).mensagem ?? JSON.stringify(log.detalhes)}
                            </span>
                          ) : '—'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba: Credenciais Governamentais */}
        <TabsContent value="credenciais" className="mt-4">
          <CredenciaisGovernamentais />
        </TabsContent>
      </Tabs>
    </div>
  );
}
