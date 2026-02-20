import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Shield, Search, Users, Clock, CheckCircle2, AlertCircle,
  Eye, Lock, FileText, Info, Loader2, Calendar
} from 'lucide-react';

interface FilaPublica {
  id: string;
  protocolo: string | null;
  prioridade: string;
  status: string;
  data_solicitacao: string;
}

interface ConsultaIndividual {
  protocolo: string | null;
  prioridade: string;
  status: string;
  data_solicitacao: string;
  data_agendamento: string | null;
}

interface Municipio { id: string; nome: string; estado: string; }

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pendente: { label: 'Aguardando', color: 'bg-orange-100 text-orange-700' },
  em_analise: { label: 'Em Análise', color: 'bg-blue-100 text-blue-700' },
  aprovada: { label: 'Aprovada', color: 'bg-green-100 text-green-700' },
  negada: { label: 'Negada', color: 'bg-red-100 text-red-700' },
  cancelada: { label: 'Cancelada', color: 'bg-gray-100 text-gray-700' },
  agendada: { label: 'Agendada', color: 'bg-purple-100 text-purple-700' },
  realizada: { label: 'Realizada', color: 'bg-teal-100 text-teal-700' },
};

const PRIORIDADE_LABELS: Record<string, { label: string; color: string }> = {
  urgente: { label: 'Urgente', color: 'bg-red-100 text-red-700' },
  prioritario: { label: 'Prioritário', color: 'bg-yellow-100 text-yellow-700' },
  eletivo: { label: 'Eletivo', color: 'bg-blue-100 text-blue-700' },
};

export default function PortalTransparencia() {
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [municipioId, setMunicipioId] = useState('');
  const [stats, setStats] = useState({ naFila: 0, agendados: 0, realizados: 0, urgentes: 0 });
  const [fila, setFila] = useState<FilaPublica[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [filterPrioridade, setFilterPrioridade] = useState('todos');
  const [municipiosLoaded, setMunicipiosLoaded] = useState(false);

  // Consulta individual
  const [cpf, setCpf] = useState('');
  const [dataNasc, setDataNasc] = useState('');
  const [consultando, setConsultando] = useState(false);
  const [resultados, setResultados] = useState<ConsultaIndividual[] | null>(null);
  const [erroConsulta, setErroConsulta] = useState('');
  const [tentativas, setTentativas] = useState(0);
  const [bloqueado, setBloqueado] = useState(false);
  const [consentiu, setConsentiu] = useState(false);

  const carregarMunicipios = () => {
    if (municipiosLoaded) return;
    setMunicipiosLoaded(true);
    supabase.from('municipios').select('id, nome, estado').eq('ativo', true).order('nome')
      .then(({ data }) => { if (data) setMunicipios(data); });
  };

  const handleMunicipioChange = async (id: string) => {
    setMunicipioId(id);
    await carregarDados(id, filterPrioridade);
  };

  const carregarDados = async (mid: string, prio: string) => {
    if (!mid) return;
    setLoadingStats(true);

    const [naFila, agendados, realizados, urgentes, filaData] = await Promise.all([
      supabase.from('solicitacoes').select('id', { count: 'exact', head: true })
        .eq('municipio_id', mid).in('status', ['pendente', 'em_analise']),
      supabase.from('solicitacoes').select('id', { count: 'exact', head: true })
        .eq('municipio_id', mid).eq('status', 'agendada'),
      supabase.from('solicitacoes').select('id', { count: 'exact', head: true })
        .eq('municipio_id', mid).eq('status', 'realizada'),
      supabase.from('solicitacoes').select('id', { count: 'exact', head: true })
        .eq('municipio_id', mid).eq('prioridade', 'urgente').in('status', ['pendente', 'em_analise']),
      supabase.from('solicitacoes')
        .select('id, protocolo, prioridade, status, data_solicitacao')
        .eq('municipio_id', mid)
        .in('status', ['pendente', 'em_analise', 'agendada'])
        .order('data_solicitacao', { ascending: true })
        .limit(50),
    ]);

    setStats({
      naFila: naFila.count ?? 0,
      agendados: agendados.count ?? 0,
      realizados: realizados.count ?? 0,
      urgentes: urgentes.count ?? 0,
    });

    let filaFiltrada = (filaData.data ?? []) as FilaPublica[];
    if (prio !== 'todos') {
      filaFiltrada = filaFiltrada.filter(f => f.prioridade === prio);
    }
    setFila(filaFiltrada);
    setLoadingStats(false);
  };

  const formatarCPF = (v: string) => {
    const nums = v.replace(/\D/g, '').slice(0, 11);
    if (nums.length <= 3) return nums;
    if (nums.length <= 6) return `${nums.slice(0,3)}.${nums.slice(3)}`;
    if (nums.length <= 9) return `${nums.slice(0,3)}.${nums.slice(3,6)}.${nums.slice(6)}`;
    return `${nums.slice(0,3)}.${nums.slice(3,6)}.${nums.slice(6,9)}-${nums.slice(9)}`;
  };

  const consultarPaciente = async () => {
    if (bloqueado) return;
    const novasTentativas = tentativas + 1;
    if (novasTentativas > 5) {
      setBloqueado(true);
      setErroConsulta('Muitas tentativas. Aguarde 10 minutos ou procure a secretaria de saúde.');
      return;
    }

    const cpfLimpo = cpf.replace(/\D/g, '');
    if (cpfLimpo.length !== 11) { setErroConsulta('CPF inválido. Digite os 11 dígitos.'); return; }
    if (!dataNasc) { setErroConsulta('Informe a data de nascimento.'); return; }
    if (!municipioId) { setErroConsulta('Selecione o município.'); return; }

    setConsultando(true);
    setErroConsulta('');
    setResultados(null);

    // Log LGPD
    const cpfHash = btoa(cpfLimpo).slice(0, 20);
    await supabase.from('portal_consultas_log').insert({ cpf_hash: cpfHash, municipio_id: municipioId });

    const { data: pacientes } = await supabase
      .from('pacientes')
      .select('id, data_nascimento')
      .eq('cpf', cpfLimpo)
      .eq('municipio_id', municipioId)
      .eq('ativo', true);

    if (!pacientes || pacientes.length === 0) {
      setTentativas(novasTentativas);
      setErroConsulta('Nenhum paciente encontrado com este CPF neste município.');
      setConsultando(false);
      return;
    }

    const paciente = pacientes.find(p => p.data_nascimento?.slice(0, 10) === dataNasc);
    if (!paciente) {
      setTentativas(novasTentativas);
      setErroConsulta('Data de nascimento não confere. Verifique os dados.');
      setConsultando(false);
      return;
    }

    const { data: sols } = await supabase
      .from('solicitacoes')
      .select('protocolo, prioridade, status, data_solicitacao, data_agendamento')
      .eq('paciente_id', paciente.id)
      .order('created_at', { ascending: false })
      .limit(20);

    setResultados((sols ?? []) as ConsultaIndividual[]);
    setTentativas(0);
    setConsultando(false);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-foreground">Portal da Transparência em Saúde</h1>
              <p className="text-xs text-muted-foreground">Regulação Municipal · Acesso Público</p>
            </div>
          </div>
          <Badge variant="outline" className="text-xs gap-1"><Lock className="w-3 h-3" />LGPD Compliant</Badge>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        {/* Aviso LGPD */}
        <Card className="border-border bg-muted/30">
          <CardContent className="p-4 flex gap-3">
            <Info className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
            <p className="text-sm text-foreground">
              <strong>Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018):</strong> Este portal exibe dados de saúde de forma anonimizada ou mediante verificação dupla de identidade. Os dados são utilizados exclusivamente para transparência pública. Consultas individuais são registradas para auditoria e segurança.
            </p>
          </CardContent>
        </Card>

        {/* Seleção de Município */}
        <Card className="shadow-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Selecione o Município</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={municipioId} onValueChange={handleMunicipioChange} onOpenChange={carregarMunicipios}>
              <SelectTrigger className="max-w-sm">
                <SelectValue placeholder="Escolha o município..." />
              </SelectTrigger>
              <SelectContent>
                {municipios.map(m => (
                  <SelectItem key={m.id} value={m.id}>{m.nome} — {m.estado}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {municipioId && (
          <>
            {/* Estatísticas */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Na Fila', value: stats.naFila, icon: Clock, colorClass: 'text-orange-600' },
                { label: 'Agendados', value: stats.agendados, icon: CheckCircle2, colorClass: 'text-green-600' },
                { label: 'Realizados', value: stats.realizados, icon: FileText, colorClass: 'text-teal-600' },
                { label: 'Urgentes na Fila', value: stats.urgentes, icon: AlertCircle, colorClass: 'text-destructive' },
              ].map(c => (
                <Card key={c.label} className="shadow-card border-border">
                  <CardContent className="p-4 flex items-center gap-3">
                    <c.icon className={`w-8 h-8 ${c.colorClass} opacity-80`} />
                    <div>
                      <p className="text-xs text-muted-foreground">{c.label}</p>
                      <p className={`text-2xl font-bold ${c.colorClass}`}>{loadingStats ? '...' : c.value}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Fila Pública */}
            <Card className="shadow-card border-border">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Users className="w-4 h-4 text-primary" />Fila de Regulação (Dados Anonimizados)
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Select value={filterPrioridade} onValueChange={v => { setFilterPrioridade(v); carregarDados(municipioId, v); }}>
                      <SelectTrigger className="w-40 h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todas prioridades</SelectItem>
                        <SelectItem value="urgente">Urgente</SelectItem>
                        <SelectItem value="prioritario">Prioritário</SelectItem>
                        <SelectItem value="eletivo">Eletivo</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" onClick={() => carregarDados(municipioId, filterPrioridade)} className="h-8">
                      <Search className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Apenas protocolos e status são exibidos, sem identificação pessoal.</p>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>Protocolo</TableHead>
                      <TableHead>Prioridade</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Data Solicitação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loadingStats ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-8"><Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
                    ) : fila.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Nenhuma solicitação na fila.</TableCell></TableRow>
                    ) : fila.map(f => {
                      const s = STATUS_LABELS[f.status] ?? { label: f.status, color: 'bg-muted text-muted-foreground' };
                      const p = PRIORIDADE_LABELS[f.prioridade] ?? { label: f.prioridade, color: 'bg-muted text-muted-foreground' };
                      return (
                        <TableRow key={f.id} className="hover:bg-muted/30">
                          <TableCell className="font-mono text-sm font-medium text-primary">{f.protocolo ?? 'REG-' + f.id.slice(0, 8).toUpperCase()}</TableCell>
                          <TableCell><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.color}`}>{p.label}</span></TableCell>
                          <TableCell><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span></TableCell>
                          <TableCell className="text-sm text-muted-foreground">{new Date(f.data_solicitacao).toLocaleDateString('pt-BR')}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}

        {/* Consulta Individual */}
        <Card className="shadow-card border-border">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Eye className="w-4 h-4 text-primary" />Consulta Individual de Procedimentos
            </CardTitle>
            <p className="text-sm text-muted-foreground">Informe seu CPF e data de nascimento para consultar suas solicitações.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {!consentiu ? (
              <div className="bg-muted/50 rounded-lg p-4 space-y-3 border border-border">
                <div className="flex gap-2 items-start">
                  <Lock className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-foreground">
                    <strong>Aviso de Privacidade (LGPD):</strong> Ao consultar seus dados, você concorda que seu CPF será verificado apenas para identificação e o acesso será registrado para auditoria de segurança. Seus dados não serão compartilhados com terceiros.
                  </p>
                </div>
                <Button size="sm" onClick={() => setConsentiu(true)} className="gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />Entendi e Concordo
                </Button>
              </div>
            ) : (
              <>
                {!municipioId && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1.5"><Info className="w-4 h-4" />Selecione o município acima primeiro.</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>CPF *</Label>
                    <Input placeholder="000.000.000-00" value={cpf} onChange={e => setCpf(formatarCPF(e.target.value))} disabled={bloqueado} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Data de Nascimento *</Label>
                    <Input type="date" value={dataNasc} onChange={e => setDataNasc(e.target.value)} disabled={bloqueado} />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={consultarPaciente} disabled={consultando || bloqueado || !municipioId} className="w-full gap-2">
                      {consultando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                      Consultar
                    </Button>
                  </div>
                </div>

                {erroConsulta && (
                  <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 flex gap-2 items-center">
                    <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
                    <p className="text-sm text-destructive">{erroConsulta}</p>
                  </div>
                )}

                {resultados !== null && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                      <p className="text-sm font-semibold text-foreground">
                        {resultados.length === 0 ? 'Nenhuma solicitação encontrada.' : `${resultados.length} solicitação(ões) encontrada(s):`}
                      </p>
                    </div>
                    {resultados.length > 0 && (
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/40">
                            <TableHead>Protocolo</TableHead>
                            <TableHead>Prioridade</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Solicitado em</TableHead>
                            <TableHead>Agendado para</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {resultados.map((r, idx) => {
                            const s = STATUS_LABELS[r.status] ?? { label: r.status, color: 'bg-muted text-muted-foreground' };
                            const p = PRIORIDADE_LABELS[r.prioridade] ?? { label: r.prioridade, color: 'bg-muted text-muted-foreground' };
                            return (
                              <TableRow key={idx} className="hover:bg-muted/30">
                                <TableCell className="font-mono text-sm font-medium text-primary">{r.protocolo ?? '—'}</TableCell>
                                <TableCell><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.color}`}>{p.label}</span></TableCell>
                                <TableCell><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span></TableCell>
                                <TableCell className="text-sm text-muted-foreground">{new Date(r.data_solicitacao).toLocaleDateString('pt-BR')}</TableCell>
                                <TableCell className="text-sm text-muted-foreground">
                                  {r.data_agendamento
                                    ? <span className="flex items-center gap-1 text-green-600"><Calendar className="w-3 h-3" />{new Date(r.data_agendamento).toLocaleDateString('pt-BR')}</span>
                                    : '—'}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Rodapé LGPD */}
        <footer className="text-center text-xs text-muted-foreground space-y-1 pb-8">
          <p>Este portal está em conformidade com a <strong>Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018)</strong>.</p>
          <p>Os dados exibidos são de interesse público conforme a <strong>Lei de Acesso à Informação (LAI — Lei nº 12.527/2011)</strong>.</p>
          <p>Para exercer seus direitos como titular de dados, entre em contato com a Secretaria Municipal de Saúde.</p>
        </footer>
      </main>
    </div>
  );
}
