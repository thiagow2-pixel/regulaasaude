import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { History, Search, RefreshCw, Eye } from 'lucide-react';

interface AuditLog { id: string; acao: string; tabela: string | null; registro_id: string | null; dados_anteriores: Record<string, unknown> | null; dados_novos: Record<string, unknown> | null; created_at: string | null; ip_address: string | null; usuario?: { nome: string; email: string }; }

const ACOES_CORES: Record<string, string> = {
  INSERT: 'bg-green-100 text-green-700', UPDATE: 'bg-blue-100 text-blue-700',
  DELETE: 'bg-red-100 text-red-700', LOGIN: 'bg-purple-100 text-purple-700',
};

export default function Auditoria() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filtroAcao, setFiltroAcao] = useState('all');
  const [detalhe, setDetalhe] = useState<AuditLog | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    let q = supabase.from('audit_logs').select('*, usuario:profiles(nome,email)').order('created_at', { ascending: false }).limit(200);
    if (filtroAcao !== 'all') q = q.eq('acao', filtroAcao);
    const { data } = await q;
    if (data) setLogs(data as AuditLog[]);
    setLoading(false);
  };

  useEffect(() => { fetchLogs(); }, [filtroAcao]);

  const filtered = logs.filter(l =>
    (l.tabela ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (l.acao ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (l.usuario?.nome ?? '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><History className="w-6 h-6 text-primary" />Logs de Auditoria</h1>
          <p className="text-muted-foreground mt-1">Registro de todas as ações no sistema</p>
        </div>
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 max-w-sm"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Buscar por tabela, ação ou usuário..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
            <Select value={filtroAcao} onValueChange={setFiltroAcao}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as ações</SelectItem>
                <SelectItem value="INSERT">INSERT</SelectItem>
                <SelectItem value="UPDATE">UPDATE</SelectItem>
                <SelectItem value="DELETE">DELETE</SelectItem>
                <SelectItem value="LOGIN">LOGIN</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={fetchLogs} className="gap-1.5"><RefreshCw className="w-3.5 h-3.5" />Atualizar</Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow className="bg-muted/40"><TableHead>Data/Hora</TableHead><TableHead>Usuário</TableHead><TableHead>Ação</TableHead><TableHead>Tabela</TableHead><TableHead>IP</TableHead><TableHead className="text-right">Detalhes</TableHead></TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando logs...</TableCell></TableRow>
                : filtered.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhum log encontrado.</TableCell></TableRow>
                : filtered.map(log => (
                  <TableRow key={log.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{log.created_at ? new Date(log.created_at).toLocaleString('pt-BR') : '—'}</TableCell>
                    <TableCell className="text-sm">{log.usuario?.nome ?? '—'}</TableCell>
                    <TableCell><span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${ACOES_CORES[log.acao] ?? 'bg-gray-100 text-gray-700'}`}>{log.acao}</span></TableCell>
                    <TableCell className="font-mono text-sm">{log.tabela ?? '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{log.ip_address ?? '—'}</TableCell>
                    <TableCell className="text-right"><Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setDetalhe(log)}><Eye className="w-4 h-4" /></Button></TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!detalhe} onOpenChange={() => setDetalhe(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Detalhes do Log</DialogTitle></DialogHeader>
          {detalhe && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-muted-foreground">Ação</p><p className="font-medium">{detalhe.acao}</p></div>
                <div><p className="text-xs text-muted-foreground">Tabela</p><p className="font-medium font-mono">{detalhe.tabela ?? '—'}</p></div>
                <div><p className="text-xs text-muted-foreground">Usuário</p><p className="font-medium">{detalhe.usuario?.nome ?? '—'}</p></div>
                <div><p className="text-xs text-muted-foreground">Data</p><p className="font-medium">{detalhe.created_at ? new Date(detalhe.created_at).toLocaleString('pt-BR') : '—'}</p></div>
              </div>
              {detalhe.dados_anteriores && (
                <div><p className="text-xs text-muted-foreground mb-1">Dados Anteriores</p>
                  <pre className="bg-muted p-3 rounded-md text-xs overflow-auto max-h-48">{JSON.stringify(detalhe.dados_anteriores, null, 2)}</pre>
                </div>
              )}
              {detalhe.dados_novos && (
                <div><p className="text-xs text-muted-foreground mb-1">Dados Novos</p>
                  <pre className="bg-muted p-3 rounded-md text-xs overflow-auto max-h-48">{JSON.stringify(detalhe.dados_novos, null, 2)}</pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
