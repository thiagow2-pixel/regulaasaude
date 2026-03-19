import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Atendimento, STATUS_CONFIG } from '@/components/policlinica/types';
import { NovoAtendimentoDialog } from '@/components/policlinica/NovoAtendimentoDialog';
import { TriagemForm } from '@/components/policlinica/TriagemForm';
import { ConsultaMedicaDialog } from '@/components/policlinica/ConsultaMedicaDialog';
import { HistoricoPacienteDialog } from '@/components/policlinica/HistoricoPacienteDialog';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Plus, Search, Stethoscope, Activity, ClipboardCheck, Clock,
  CheckCircle2, History, Users
} from 'lucide-react';

export default function Policlinica() {
  const { profile } = useAuth();
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [novoOpen, setNovoOpen] = useState(false);
  const [triagemAtendimento, setTriagemAtendimento] = useState<Atendimento | null>(null);
  const [consultaAtendimento, setConsultaAtendimento] = useState<Atendimento | null>(null);
  const [historicoOpen, setHistoricoOpen] = useState(false);
  const [historicoPaciente, setHistoricoPaciente] = useState<{ id: string; nome: string } | null>(null);

  const isEnfermeiro = profile?.role === 'enfermeiro';
  const isMedico = profile?.role === 'operacional' || profile?.role === 'unidade';
  const isAdmin = profile?.role === 'master_saas' || profile?.role === 'admin_municipal';

  const loadAtendimentos = useCallback(async () => {
    setLoading(true);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data, error } = await supabase
      .from('atendimentos' as any)
      .select('*, pacientes(nome, cpf, cns, data_nascimento)')
      .gte('data_atendimento', today.toISOString())
      .order('data_atendimento', { ascending: true }) as any;

    if (!error && data) {
      setAtendimentos(data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAtendimentos();
  }, [loadAtendimentos]);

  const filtered = atendimentos.filter(a => {
    if (filtroStatus !== 'todos' && a.status !== filtroStatus) return false;
    if (busca) {
      const term = busca.toLowerCase();
      const nome = (a.pacientes?.nome ?? '').toLowerCase();
      const cpf = (a.pacientes?.cpf ?? '').toLowerCase();
      if (!nome.includes(term) && !cpf.includes(term)) return false;
    }
    return true;
  });

  const contadores = {
    total: atendimentos.length,
    aguardando_triagem: atendimentos.filter(a => a.status === 'aguardando_triagem').length,
    aguardando_consulta: atendimentos.filter(a => a.status === 'aguardando_consulta').length,
    finalizado: atendimentos.filter(a => a.status === 'finalizado').length,
  };

  const openHistorico = (pacienteId: string, nome: string) => {
    setHistoricoPaciente({ id: pacienteId, nome });
    setHistoricoOpen(true);
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Stethoscope className="w-6 h-6 text-primary" />
            Policlínica
          </h1>
          <p className="text-muted-foreground text-sm">Prontuário eletrônico e acompanhamento de consultas</p>
        </div>
        {(isAdmin || !isEnfermeiro) && (
          <Button onClick={() => setNovoOpen(true)}>
            <Plus className="w-4 h-4 mr-2" /> Novo Atendimento
          </Button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10"><Users className="w-5 h-5 text-primary" /></div>
            <div><p className="text-2xl font-bold">{contadores.total}</p><p className="text-xs text-muted-foreground">Total Hoje</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10"><Clock className="w-5 h-5 text-amber-600" /></div>
            <div><p className="text-2xl font-bold">{contadores.aguardando_triagem}</p><p className="text-xs text-muted-foreground">Ag. Triagem</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-orange-500/10"><Activity className="w-5 h-5 text-orange-600" /></div>
            <div><p className="text-2xl font-bold">{contadores.aguardando_consulta}</p><p className="text-xs text-muted-foreground">Ag. Consulta</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10"><CheckCircle2 className="w-5 h-5 text-emerald-600" /></div>
            <div><p className="text-2xl font-bold">{contadores.finalizado}</p><p className="text-xs text-muted-foreground">Finalizados</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Atendimentos do Dia</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Buscar paciente..." value={busca} onChange={e => setBusca(e.target.value)} />
            </div>
            <Select value={filtroStatus} onValueChange={setFiltroStatus}>
              <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os Status</SelectItem>
                {Object.entries(STATUS_CONFIG).map(([key, val]) => (
                  <SelectItem key={key} value={key}>{val.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <p className="text-center text-muted-foreground py-8">Carregando...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum atendimento encontrado.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map(a => {
                const statusConf = STATUS_CONFIG[a.status] ?? { label: a.status, color: 'bg-muted' };
                return (
                  <div key={a.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{a.pacientes?.nome ?? 'Sem nome'}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {a.pacientes?.cpf && <span>CPF: {a.pacientes.cpf}</span>}
                          <span>{format(new Date(a.data_atendimento), 'HH:mm', { locale: ptBR })}</span>
                          <Badge variant="outline" className="capitalize text-xs">{a.tipo}</Badge>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Badge className={statusConf.color + ' text-xs'}>{statusConf.label}</Badge>

                      {/* Action buttons based on status and role */}
                      {a.status === 'aguardando_triagem' && (isEnfermeiro || isAdmin) && (
                        <Button variant="outline" size="sm" onClick={() => setTriagemAtendimento(a)}>
                          <ClipboardCheck className="w-4 h-4 mr-1" /> Triar
                        </Button>
                      )}

                      {(a.status === 'aguardando_consulta' || a.status === 'em_consulta') && (!isEnfermeiro || isAdmin) && (
                        <Button variant="outline" size="sm" onClick={() => setConsultaAtendimento(a)}>
                          <Stethoscope className="w-4 h-4 mr-1" /> Consultar
                        </Button>
                      )}

                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openHistorico(a.paciente_id, a.pacientes?.nome ?? '')}>
                        <History className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialogs */}
      <NovoAtendimentoDialog open={novoOpen} onOpenChange={setNovoOpen} onCreated={loadAtendimentos} />
      <TriagemForm open={!!triagemAtendimento} onOpenChange={v => !v && setTriagemAtendimento(null)} atendimento={triagemAtendimento} onSaved={loadAtendimentos} />
      <ConsultaMedicaDialog open={!!consultaAtendimento} onOpenChange={v => !v && setConsultaAtendimento(null)} atendimento={consultaAtendimento} onSaved={loadAtendimentos} />
      <HistoricoPacienteDialog open={historicoOpen} onOpenChange={setHistoricoOpen} pacienteId={historicoPaciente?.id ?? null} pacienteNome={historicoPaciente?.nome ?? ''} />
    </div>
  );
}
