import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { History, Search, RefreshCw, Eye, User, Calendar, Database } from 'lucide-react';

interface AuditLog {
  id: string;
  acao: string;
  tabela: string | null;
  registro_id: string | null;
  dados_anteriores: Record<string, unknown> | null;
  dados_novos: Record<string, unknown> | null;
  created_at: string | null;
  ip_address: string | null;
  usuario_id: string | null;
  municipio_id: string | null;
  usuario?: { nome: string; email: string } | null;
}

const ACAO_BADGE: Record<string, string> = {
  INSERT: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  UPDATE: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  DELETE: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  LOGIN:  'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
};

const ACAO_LABEL: Record<string, string> = {
  INSERT: 'Criação', UPDATE: 'Alteração', DELETE: 'Exclusão', LOGIN: 'Login',
};

const TABELA_LABEL: Record<string, string> = {
  pacientes: '👤 Pacientes',
  solicitacoes: '📋 Solicitações',
  viagens: '🚌 Viagens',
  viagem_passageiros: '🚌 Passageiros',
  dispensacoes: '💊 Farmácia – Dispensação',
  medicamentos: '💊 Medicamentos',
  aplicacoes_vacinacao: '💉 Vacinação',
  vacinas: '💉 Vacinas',
  campanhas_vacinacao: '💉 Campanhas',
  transferencias: '🔄 Transferências',
  fila_regulacao: '📊 Fila de Regulação',
  postos_saude: '🏥 Postos de Saúde',
  unidades_saude: '🏥 Unidades de Saúde',
  veiculos: '🚗 Veículos',
  produtos_almoxarifado: '📦 Almoxarifado – Produtos',
  movimentacoes_almoxarifado: '📦 Almoxarifado – Movimentações',
  notificacoes_epidemiologicas: '🦠 Vigilância Epidemiológica',
  profiles: 'Perfis de Usuário',
  permissoes_usuario: 'Permissões de usuários',
  credenciais_governamentais: 'Credenciais governamentais',
};

const TABELAS_DISPONIVEIS = Object.keys(TABELA_LABEL);

const FIELD_LABELS: Record<string,string> = {
  nome_paciente:'Paciente', cpf_paciente:'CPF do paciente', telefone_paciente:'Telefone do paciente',
  destino:'Destino', cidade_destino:'Cidade de destino', data_saida:'Data de saída', data_retorno:'Data de retorno',
  horario_consulta:'Horário da consulta', local_embarque:'Local de embarque', tipo_veiculo:'Tipo de veículo',
  motorista_nome:'Motorista', operador_nome:'Operador', status:'Situação', motivo:'Motivo registrado',
  created_at:'Data de criação', updated_at:'Última atualização', sia_cid10:'CID-10', sia_procedimento:'Procedimento SIA',
  sia_competencia:'Competência SIA', sia_exportado:'Exportado para SIA', sia_exportado_em:'Data de exportação SIA',
  observacoes:'Observações', acompanhante:'Acompanhante', veiculo_id:'Identificador do veículo',
};
const fieldLabel = (k:string) => FIELD_LABELS[k] ?? k.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const hiddenField = (k:string) => /(^|_)(cpf|cns|telefone|celular|email|senha|password|secret|token|api_key|certificado_base64)(_|$)/i.test(k);
function formatAuditValue(k:string,v:unknown):string {
  if(v === null || v === undefined || v === '') return 'Não informado';
  if(hiddenField(k)) return '[Protegido]';
  if(/nome_paciente|nome_acompanhante|^acompanhante$/.test(k)) return typeof v==='string' ? v.split(/\s+/).filter(Boolean).map((w,i)=>i===0?w:w[0]+'.').join(' ') : '[Protegido]';
  if(typeof v==='boolean') return v?'Sim':'Não';
  if(typeof v==='object') return '[Dados estruturados]';
  if(typeof v==='string' && /^\d{4}-\d{2}-\d{2}(T|$)/.test(v)) {
    if(v.length===10) return v.split('-').reverse().join('/');
    const d=new Date(v); if(!isNaN(d.getTime())) return d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
  }
  return String(v);
}
function DiffView({ anterior, novo }: { anterior: Record<string, unknown> | null; novo: Record<string, unknown> | null }) {
  const keys=Array.from(new Set([...Object.keys(anterior??{}),...Object.keys(novo??{})])).filter(k=>!['id','municipio_id','created_at','updated_at'].includes(k));
  if(anterior && novo) {
    const changed=keys.filter(k=>JSON.stringify(anterior[k])!==JSON.stringify(novo[k]));
    return changed.length ? <div className="border divide-y">{changed.map(k=><div key={k} className="p-3 space-y-2"><p className="font-medium">{fieldLabel(k)}</p><div className="grid grid-cols-2 gap-2"><div className="bg-red-500/10 p-2 break-words"><span className="block text-xs text-muted-foreground">Antes</span>{formatAuditValue(k,anterior[k])}</div><div className="bg-green-500/10 p-2 break-words"><span className="block text-xs text-muted-foreground">Depois</span>{formatAuditValue(k,novo[k])}</div></div></div>)}</div> : <p className="text-muted-foreground">Nenhuma alteração relevante detectada.</p>;
  }
  const data=novo??anterior??{};
  const groups=[{title:'Identificação',keys:keys.filter(k=>/paciente|acompanhante|^nome$|^cpf$|^cns$/.test(k))},{title:'Informações do registro',keys:keys.filter(k=>!/paciente|acompanhante|^nome$|^cpf$|^cns$|^sia_/.test(k))},{title:'Integração SIA',keys:keys.filter(k=>/^sia_/.test(k)&&!/paciente|acompanhante/.test(k))}];
  return <div className="space-y-4">{groups.filter(g=>g.keys.length).map(g=><section key={g.title}><h3 className="font-semibold mb-2">{g.title}</h3><dl className="grid grid-cols-1 sm:grid-cols-2 border divide-y sm:divide-y-0">{g.keys.map(k=><div key={k} className="p-3 border-b break-words"><dt className="text-xs text-muted-foreground">{fieldLabel(k)}</dt><dd className="font-medium mt-1">{formatAuditValue(k,data[k])}</dd></div>)}</dl></section>)}</div>;
}

export default function Auditoria() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [erro, setErro] = useState('');
  const pageSize = 25;
  const requestId = useRef(0);
  const [registro, setRegistro] = useState('');
  const [search, setSearch] = useState('');
  const [filtroAcao, setFiltroAcao] = useState('all');
  const [filtroTabela, setFiltroTabela] = useState('all');
  const [detalhe, setDetalhe] = useState<AuditLog | null>(null);

  const fetchLogs = async () => {
    const request = ++requestId.current;
    setLoading(true);
    let q = supabase
      .from('audit_logs')
      .select('*, usuario:profiles!audit_logs_usuario_id_fkey(nome,email)')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize);

    if (filtroAcao !== 'all') q = q.eq('acao', filtroAcao);
    if (filtroTabela !== 'all') q = q.eq('tabela', filtroTabela);

    if (inicio) q = q.gte('created_at', new Date(inicio + 'T00:00:00').toISOString());
    if (fim) { const end = new Date(fim + 'T00:00:00'); end.setDate(end.getDate() + 1); q = q.lt('created_at', end.toISOString()); }
    if (registro.trim()) q = q.eq('registro_id', registro.trim());
    const { data, error } = await q;
    if (request !== requestId.current) return;
    setErro(error ? `Não foi possível consultar a auditoria. Código: ${error.code || 'rede'}` : '');
    setLogs(error ? [] : (data ?? []).slice(0,pageSize) as AuditLog[]);
    setTotal(error ? 0 : page * pageSize + (data?.length ?? 0));
    setLoading(false);
  };

  useEffect(() => { fetchLogs(); }, [filtroAcao, filtroTabela, page, inicio, fim, registro]);

  const filtered = logs.filter(l => {
    const texto = search.toLowerCase();
    return (
      (l.tabela ?? '').toLowerCase().includes(texto) ||
      (l.acao ?? '').toLowerCase().includes(texto) ||
      (l.usuario?.nome ?? '').toLowerCase().includes(texto) ||
      (l.usuario?.email ?? '').toLowerCase().includes(texto) ||
      (l.registro_id ?? '').toLowerCase().includes(texto)
    );
  });

  const exportPage = () => {
    const rows = [['Data/Hora','Usuário','Ação','Módulo','ID do registro'], ...filtered.map(l=>[l.created_at ?? '',l.usuario?.nome ?? 'Sistema',l.acao,l.tabela ?? '',l.registro_id ?? ''])];
    const csv = rows.map(row=>row.map(v=>'"'+(/^[\s]*[=+@-]|^[\t\r\n]/.test(v)?"'"+v:v).replace(/"/g,'""')+'"').join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='auditoria-pagina.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const observacoes = (log: AuditLog) =>
    (log.dados_novos?.observacoes ?? log.dados_anteriores?.observacoes) as string | undefined;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <History className="w-6 h-6 text-primary" />Logs de Auditoria
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Histórico de eventos registrados — página {page + 1}
          </p>
        </div>
        <div className="flex gap-2"><Button variant="outline" size="sm" disabled={loading || !filtered.length} onClick={exportPage}>Exportar página CSV</Button><Button variant="outline" size="sm" onClick={fetchLogs} className="gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" />Atualizar
        </Button></div>
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar nesta página..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select value={filtroAcao} onValueChange={v => { setFiltroAcao(v); setPage(0); }}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Tipo de ação" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as ações</SelectItem>
                <SelectItem value="INSERT">✅ Criação</SelectItem>
                <SelectItem value="UPDATE">✏️ Alteração</SelectItem>
                <SelectItem value="DELETE">Exclusão</SelectItem>
                <SelectItem value="LOGIN">Login</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filtroTabela} onValueChange={v => { setFiltroTabela(v); setPage(0); }}>
              <SelectTrigger className="w-56"><SelectValue placeholder="Módulo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os módulos</SelectItem>
                {TABELAS_DISPONIVEIS.map(t => (
                  <SelectItem key={t} value={t}>{TABELA_LABEL[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-end gap-3 pt-2"><label className="text-xs">ID do registro (histórico completo)<Input value={registro} onChange={e=>{setRegistro(e.target.value);setPage(0);}} placeholder="ID exato" /></label><label className="text-xs">De<Input type="date" value={inicio} onChange={e => {setInicio(e.target.value);setPage(0);}} /></label><label className="text-xs">Até<Input type="date" value={fim} onChange={e => {setFim(e.target.value);setPage(0);}} /></label><Button variant="outline" onClick={() => {setInicio('');setFim('');setFiltroAcao('all');setFiltroTabela('all');setSearch('');setRegistro('');setPage(0);}}>Limpar filtros</Button></div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="w-40"><Calendar className="w-3.5 h-3.5 inline mr-1" />Data/Hora</TableHead>
                <TableHead><User className="w-3.5 h-3.5 inline mr-1" />Usuário</TableHead>
                <TableHead>Ação</TableHead>
                <TableHead><Database className="w-3.5 h-3.5 inline mr-1" />Módulo</TableHead>
                <TableHead>Observações</TableHead>
                <TableHead className="text-right w-16">Ver</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {erro ? (<TableRow><TableCell colSpan={6} className="py-8 text-center text-destructive">{erro}</TableCell></TableRow>) : loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-14 text-muted-foreground">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                    Carregando logs...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-14 text-muted-foreground">
                    Nenhum log encontrado.
                  </TableCell>
                </TableRow>
              ) : filtered.map(log => (
                <TableRow key={log.id} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {log.created_at ? new Date(log.created_at).toLocaleString('pt-BR') : '—'}
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium">{log.usuario?.nome ?? 'Sistema'}</p>
                      <p className="text-xs text-muted-foreground">{log.usuario?.email ?? '—'}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={`px-2.5 py-0.5 rounded-sm text-xs font-semibold ${ACAO_BADGE[log.acao] ?? 'bg-muted text-muted-foreground'}`}>
                      {ACAO_LABEL[log.acao] ?? log.acao}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">
                    {TABELA_LABEL[log.tabela ?? ''] ?? log.tabela ?? '—'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[180px] truncate">
                    {observacoes(log) ?? '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setDetalhe(log)}>
                      <Eye className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm"><span>{total ? page * pageSize + 1 : 0}–{Math.min((page+1)*pageSize,total)}{total > (page+1)*pageSize ? ' · Mais registros disponíveis' : ''}</span><div className="flex gap-2"><Button variant="outline" disabled={loading || page===0} onClick={()=>setPage(p=>p-1)}>Anterior</Button><Button variant="outline" disabled={loading || (page+1)*pageSize>=total} onClick={()=>setPage(p=>p+1)}>Próxima</Button></div></div>
        </CardContent>
      </Card>

      {/* Modal de Detalhes */}
      <Dialog open={!!detalhe} onOpenChange={() => setDetalhe(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="w-5 h-5 text-primary" />
              Detalhes do Registro
            </DialogTitle>
          </DialogHeader>
          {detalhe && (
            <div className="space-y-5 text-sm">
              {/* Cabeçalho do log */}
              <div className="grid grid-cols-2 gap-4 bg-muted/40 rounded-lg p-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Tipo de Ação</p>
                  <span className={`px-2.5 py-0.5 rounded-sm text-xs font-semibold ${ACAO_BADGE[detalhe.acao] ?? 'bg-muted text-muted-foreground'}`}>
                    {ACAO_LABEL[detalhe.acao] ?? detalhe.acao}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Módulo</p>
                  <p className="font-medium">{TABELA_LABEL[detalhe.tabela ?? ''] ?? detalhe.tabela ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Usuário</p>
                  <p className="font-medium">{detalhe.usuario?.nome ?? (detalhe.usuario_id ? 'Usuário não identificado' : 'Sistema')}</p>
                  <p className="text-xs text-muted-foreground">{detalhe.usuario?.email ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Data/Hora</p>
                  <p className="font-medium">
                    {detalhe.created_at ? new Date(detalhe.created_at).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' }) : '—'}
                  </p>
                </div>
                <div><p className="text-xs text-muted-foreground">Endereço IP</p><p>{detalhe.ip_address ?? 'Não registrado'}</p></div>
                {detalhe.registro_id && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground mb-0.5">ID do Registro</p>
                    <p className="font-mono text-xs bg-muted px-2 py-1 rounded">{detalhe.registro_id}</p>
                  </div>
                )}
              </div>

              {/* Observações salvas no registro */}
              {observacoes(detalhe) && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1 font-semibold uppercase tracking-wide">Observações</p>
                  <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2 text-sm">
                    {observacoes(detalhe)}
                  </div>
                </div>
              )}

              {detalhe.acao === 'DELETE' && detalhe.tabela === 'viagens' && typeof detalhe.dados_anteriores?.data_saida === 'string' && detalhe.created_at && new Date(detalhe.dados_anteriores.data_saida) > new Date(detalhe.created_at) && <div className="border border-amber-500/50 bg-amber-500/10 p-3">Atenção: viagem excluída antes da data programada de saída.</div>}
              {/* Diff de dados */}
              {detalhe.acao === 'UPDATE' ? (
                <div>
                  <div className="flex items-center gap-4 mb-2">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wide">Campos alterados</p>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-200 dark:bg-red-900 inline-block" />Antes</span>
                      <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-200 dark:bg-green-900 inline-block" />Depois</span>
                    </div>
                  </div>
                  <DiffView anterior={detalhe.dados_anteriores} novo={detalhe.dados_novos} />
                </div>
              ) : (
                <div>
                  <p className="text-xs text-muted-foreground mb-1 font-semibold uppercase tracking-wide">
                    {detalhe.acao === 'INSERT' ? 'Dados criados' : detalhe.acao === 'DELETE' ? 'Dados excluídos' : 'Dados do evento'}
                  </p>
                  <DiffView anterior={detalhe.dados_anteriores} novo={detalhe.dados_novos} />
                </div>
              )}
              <section className="border-t pt-4 space-y-2"><h3 className="font-semibold">Linha do tempo do registro</h3>{['created_at','updated_at'].map(k=>{const v=(detalhe.dados_anteriores??detalhe.dados_novos)?.[k];return v?<div key={k} className="border-l-2 pl-3 py-1"><span className="text-muted-foreground">{fieldLabel(k)}: </span>{formatAuditValue(k,v)}</div>:null;})}<div className="border-l-2 border-primary pl-3 py-1">{ACAO_LABEL[detalhe.acao]??detalhe.acao}: {formatAuditValue('created_at',detalhe.created_at)}</div></section>
              <Button variant="outline" disabled={!detalhe.registro_id} onClick={()=>{setRegistro(detalhe.registro_id??'');setFiltroAcao('all');setFiltroTabela(detalhe.tabela??'all');setInicio('');setFim('');setSearch('');setPage(0);setDetalhe(null);}}>Ver histórico completo do registro</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
