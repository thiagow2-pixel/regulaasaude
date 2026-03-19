import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Plus, Search, DoorOpen, Users, Clock } from 'lucide-react';

const ESPECIALIDADES_PADRAO = [
  { codigo: 'clinico_geral', nome: 'Clínico Geral' },
  { codigo: 'ginecologista', nome: 'Ginecologista' },
  { codigo: 'pediatra', nome: 'Pediatra' },
  { codigo: 'ortopedista', nome: 'Ortopedista' },
  { codigo: 'cardiologista', nome: 'Cardiologista' },
  { codigo: 'dermatologista', nome: 'Dermatologista' },
  { codigo: 'psicologo', nome: 'Psicólogo' },
  { codigo: 'nutricionista', nome: 'Nutricionista' },
  { codigo: 'fisioterapeuta', nome: 'Fisioterapeuta' },
  { codigo: 'fonoaudiologo', nome: 'Fonoaudiólogo' },
];

interface Atendimento {
  id: string;
  paciente_id: string;
  data_atendimento: string;
  tipo: string;
  status: string;
  especialidade: string;
  pacientes?: { nome: string; cpf: string | null; cns: string | null };
}

export default function PoliclinicaRecepcao() {
  const { profile } = useAuth();
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busca, setBusca] = useState('');

  // Form
  const [buscaPaciente, setBuscaPaciente] = useState('');
  const [pacientes, setPacientes] = useState<any[]>([]);
  const [pacienteId, setPacienteId] = useState('');
  const [especialidade, setEspecialidade] = useState('clinico_geral');
  const [tipo, setTipo] = useState('consulta');
  const [saving, setSaving] = useState(false);

  const loadAtendimentos = useCallback(async () => {
    setLoading(true);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const { data } = await supabase
      .from('atendimentos' as any)
      .select('id, paciente_id, data_atendimento, tipo, status, especialidade, pacientes(nome, cpf, cns)')
      .gte('data_atendimento', today.toISOString())
      .order('data_atendimento', { ascending: true }) as any;
    setAtendimentos(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { loadAtendimentos(); }, [loadAtendimentos]);

  const buscarPacientes = async () => {
    if (buscaPaciente.length < 2) return;
    const { data } = await supabase
      .from('pacientes')
      .select('id, nome, cpf, cns')
      .or(`nome.ilike.%${buscaPaciente}%,cpf.ilike.%${buscaPaciente}%,cns.ilike.%${buscaPaciente}%`)
      .limit(10);
    setPacientes(data ?? []);
  };

  const handleCriar = async () => {
    if (!pacienteId || !profile?.municipio_id) {
      toast({ title: 'Selecione um paciente', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('atendimentos' as any).insert({
      municipio_id: profile.municipio_id,
      paciente_id: pacienteId,
      especialidade,
      tipo,
      status: 'aguardando_triagem',
    } as any);
    setSaving(false);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Paciente registrado na fila!' });
    setPacienteId(''); setBuscaPaciente(''); setPacientes([]);
    setDialogOpen(false);
    loadAtendimentos();
  };

  const statusConfig: Record<string, { label: string; color: string }> = {
    aguardando_triagem: { label: 'Ag. Triagem', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
    em_triagem: { label: 'Em Triagem', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' },
    aguardando_consulta: { label: 'Ag. Consulta', color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300' },
    em_consulta: { label: 'Em Consulta', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300' },
    finalizado: { label: 'Finalizado', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
  };

  const filtered = atendimentos.filter(a => {
    if (!busca) return true;
    const t = busca.toLowerCase();
    return (a.pacientes?.nome ?? '').toLowerCase().includes(t) || (a.pacientes?.cpf ?? '').includes(t);
  });

  const espNome = (code: string) => ESPECIALIDADES_PADRAO.find(e => e.codigo === code)?.nome ?? code;

  const contadores = {
    total: atendimentos.length,
    aguardando_triagem: atendimentos.filter(a => a.status === 'aguardando_triagem').length,
    aguardando_consulta: atendimentos.filter(a => a.status === 'aguardando_consulta').length,
    finalizado: atendimentos.filter(a => a.status === 'finalizado').length,
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <DoorOpen className="w-6 h-6 text-primary" /> Recepção
          </h1>
          <p className="text-muted-foreground text-sm">Registre a chegada do paciente na policlínica</p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Registrar Paciente
        </Button>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10"><Users className="w-5 h-5 text-primary" /></div>
          <div><p className="text-2xl font-bold">{contadores.total}</p><p className="text-xs text-muted-foreground">Total Hoje</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-500/10"><Clock className="w-5 h-5 text-amber-600" /></div>
          <div><p className="text-2xl font-bold">{contadores.aguardando_triagem}</p><p className="text-xs text-muted-foreground">Ag. Triagem</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-orange-500/10"><Clock className="w-5 h-5 text-orange-600" /></div>
          <div><p className="text-2xl font-bold">{contadores.aguardando_consulta}</p><p className="text-xs text-muted-foreground">Ag. Consulta</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-500/10"><Clock className="w-5 h-5 text-emerald-600" /></div>
          <div><p className="text-2xl font-bold">{contadores.finalizado}</p><p className="text-xs text-muted-foreground">Finalizados</p></div>
        </CardContent></Card>
      </div>

      {/* Lista */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Atendimentos do Dia</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar paciente..." value={busca} onChange={e => setBusca(e.target.value)} />
          </div>

          {loading ? (
            <p className="text-center text-muted-foreground py-8">Carregando...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum atendimento registrado hoje.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((a, idx) => {
                const sc = statusConfig[a.status] ?? { label: a.status, color: 'bg-muted' };
                return (
                  <div key={a.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{a.pacientes?.nome ?? 'Sem nome'}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                        {a.pacientes?.cpf && <span>CPF: {a.pacientes.cpf}</span>}
                        <span>{format(new Date(a.data_atendimento), 'HH:mm', { locale: ptBR })}</span>
                        <Badge variant="outline" className="text-xs">{espNome(a.especialidade)}</Badge>
                        <Badge variant="outline" className="capitalize text-xs">{a.tipo}</Badge>
                      </div>
                    </div>
                    <Badge className={sc.color + ' text-xs flex-shrink-0'}>{sc.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Novo */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Registrar Paciente</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Buscar Paciente</Label>
              <div className="flex gap-2 mt-1">
                <Input placeholder="Nome, CPF ou CNS..." value={buscaPaciente} onChange={e => setBuscaPaciente(e.target.value)} onKeyDown={e => e.key === 'Enter' && buscarPacientes()} />
                <Button variant="outline" size="icon" onClick={buscarPacientes}><Search className="w-4 h-4" /></Button>
              </div>
              {pacientes.length > 0 && (
                <div className="mt-2 border rounded-lg max-h-40 overflow-y-auto">
                  {pacientes.map(p => (
                    <button key={p.id} className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors ${pacienteId === p.id ? 'bg-primary/10 font-medium' : ''}`} onClick={() => setPacienteId(p.id)}>
                      <span className="font-medium">{p.nome}</span>
                      {p.cpf && <span className="text-muted-foreground ml-2">CPF: {p.cpf}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Especialidade</Label>
                <Select value={especialidade} onValueChange={setEspecialidade}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ESPECIALIDADES_PADRAO.map(e => <SelectItem key={e.codigo} value={e.codigo}>{e.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tipo</Label>
                <Select value={tipo} onValueChange={setTipo}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="consulta">Consulta</SelectItem>
                    <SelectItem value="retorno">Retorno</SelectItem>
                    <SelectItem value="urgencia">Urgência</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={handleCriar} disabled={saving || !pacienteId} className="w-full">
              {saving ? 'Registrando...' : 'Registrar na Fila'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
