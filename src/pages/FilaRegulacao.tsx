import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ListOrdered, AlertCircle, Clock, Activity } from 'lucide-react';

interface FilaItem {
  id: string;
  posicao: number | null;
  prioridade: 'urgente' | 'prioritario' | 'eletivo';
  entrada_fila: string;
  saida_fila: string | null;
  observacoes: string | null;
  solicitacao_id: string;
  municipio_id: string;
}

const prioridadeConfig = {
  urgente: { label: 'Urgente', className: 'bg-destructive/10 text-destructive border border-destructive/20', order: 1 },
  prioritario: { label: 'Prioritário', className: 'bg-accent text-accent-foreground border border-border', order: 2 },
  eletivo: { label: 'Eletivo', className: 'bg-primary/10 text-primary border border-primary/20', order: 3 },
};

export default function FilaRegulacao() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filterPrioridade, setFilterPrioridade] = useState<string>('todos');

  const { data: fila, isLoading } = useQuery({
    queryKey: ['fila-regulacao', filterPrioridade],
    queryFn: async () => {
      let q = supabase
        .from('fila_regulacao')
        .select('*')
        .is('saida_fila', null);
      if (filterPrioridade !== 'todos') q = q.eq('prioridade', filterPrioridade as FilaItem['prioridade']);
      q = q.order('entrada_fila', { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      return data as FilaItem[];
    },
  });

  const urgentes = fila?.filter(f => f.prioridade === 'urgente').length ?? 0;
  const prioritarios = fila?.filter(f => f.prioridade === 'prioritario').length ?? 0;
  const eletivos = fila?.filter(f => f.prioridade === 'eletivo').length ?? 0;

  const tempoEspera = (entrada: string) => {
    const diff = Date.now() - new Date(entrada).getTime();
    const dias = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (dias === 0) return 'Hoje';
    return `${dias} dia${dias > 1 ? 's' : ''}`;
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <ListOrdered className="w-6 h-6 text-primary" /> Fila de Regulação
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">{fila?.length ?? 0} pacientes na fila</p>
        </div>
        <Select value={filterPrioridade} onValueChange={setFilterPrioridade}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Filtrar prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas prioridades</SelectItem>
            <SelectItem value="urgente">🔴 Urgentes</SelectItem>
            <SelectItem value="prioritario">🟡 Prioritários</SelectItem>
            <SelectItem value="eletivo">🔵 Eletivos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="shadow-card border-destructive/20" style={{ backgroundColor: 'hsl(var(--destructive) / 0.05)' }}>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-destructive">Urgentes</p>
              <p className="text-3xl font-bold text-destructive">{urgentes}</p>
            </div>
            <AlertCircle className="w-8 h-8 text-destructive opacity-50" />
          </CardContent>
        </Card>
        <Card className="shadow-card border-border bg-accent">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-accent-foreground">Prioritários</p>
              <p className="text-3xl font-bold text-foreground">{prioritarios}</p>
            </div>
            <Activity className="w-8 h-8 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card className="shadow-card border-primary/20" style={{ backgroundColor: 'hsl(var(--primary) / 0.05)' }}>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-primary">Eletivos</p>
              <p className="text-3xl font-bold text-primary">{eletivos}</p>
            </div>
            <Clock className="w-8 h-8 text-primary opacity-50" />
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card className="shadow-card border-border">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="font-semibold w-16">Pos.</TableHead>
                <TableHead className="font-semibold">Prioridade</TableHead>
                <TableHead className="font-semibold">Solicitação</TableHead>
                <TableHead className="font-semibold">Entrada na Fila</TableHead>
                <TableHead className="font-semibold">Tempo de Espera</TableHead>
                <TableHead className="font-semibold">Observações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : fila?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                    <ListOrdered className="w-12 h-12 mx-auto mb-3 opacity-25" />
                    <p className="font-medium">Fila vazia</p>
                    <p className="text-sm">Nenhum paciente aguardando regulação.</p>
                  </TableCell>
                </TableRow>
              ) : (
                fila?.map((item, idx) => {
                  const pConf = prioridadeConfig[item.prioridade];
                  return (
                    <TableRow
                      key={item.id}
                      className={`hover:bg-muted/30 transition-colors ${item.prioridade === 'urgente' ? 'bg-red-50/40' : ''}`}
                    >
                      <TableCell>
                        <span className="text-lg font-bold text-muted-foreground">#{idx + 1}</span>
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${pConf.className}`}>
                          {pConf.label}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-primary">{item.solicitacao_id.slice(0, 8).toUpperCase()}</TableCell>
                      <TableCell className="text-sm">
                        {new Date(item.entrada_fila).toLocaleDateString('pt-BR')}
                      </TableCell>
                      <TableCell>
                        <span className={`text-sm font-medium ${item.prioridade === 'urgente' ? 'text-red-600' : 'text-muted-foreground'}`}>
                          {tempoEspera(item.entrada_fila)}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.observacoes ?? '-'}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
