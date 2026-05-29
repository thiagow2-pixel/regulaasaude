import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  MapPin, Plus, RefreshCw, Printer, Sun, Moon,
  Calendar, Loader2, Trash2, Users
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface SolicitacaoViagem {
  id: string;
  nome_paciente: string | null;
  destino: string;
  cidade_destino: string | null;
  local_embarque: string | null;
  horario_consulta: string | null;
  data_saida: string | null;
  municipio_id: string;
  tipo_veiculo: string | null;
}

interface Paciente { id: string; nome: string; cpf: string | null; }

export default function Viagens() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const printRef = useRef<HTMLDivElement>(null);

  const [aba, setAba] = useState<'solicitar' | 'programacao'>('solicitar');
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);

  // Listagem de solicitações
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoViagem[]>([]);
  const [loading, setLoading] = useState(false);

  // Data selecionada para programação
  const [dataSelecionada, setDataSelecionada] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  // Pacientes para autocomplete
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [buscaPaciente, setBuscaPaciente] = useState('');
  const [pacientesFiltrados, setPacientesFiltrados] = useState<Paciente[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [pacienteSelecionado, setPacienteSelecionado] = useState<Paciente | null>(null);

  // Form
  const emptyForm = {
    nome_paciente: '',
    destino: '',
    cidade_destino: '',
    local_embarque: '',
    horario_consulta: '',
    data_saida: new Date().toISOString().slice(0, 10),
    tipo_veiculo: 'Carro Baixo',
  };
  const [form, setForm] = useState(emptyForm);

  const fetchPacientes = async () => {
    const { data } = await supabase.from('pacientes').select('id, nome, cpf').eq('ativo', true).order('nome');
    if (data) setPacientes(data);
  };

  const fetchSolicitacoes = async (data?: string) => {
    setLoading(true);
    const dia = data ?? dataSelecionada;
    const { data: rows } = await supabase
      .from('viagens')
      .select('id, nome_paciente, destino, cidade_destino, local_embarque, horario_consulta, data_saida, municipio_id, tipo_veiculo')
      .gte('data_saida', `${dia}T00:00:00`)
      .lte('data_saida', `${dia}T23:59:59`)
      .order('horario_consulta', { ascending: true });
    setSolicitacoes((rows ?? []) as SolicitacaoViagem[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchPacientes();
    fetchSolicitacoes(dataSelecionada);
  }, []);

  // Autocomplete de paciente
  useEffect(() => {
    if (buscaPaciente.trim().length < 2) { setPacientesFiltrados([]); setShowDropdown(false); return; }
    const q = buscaPaciente.toLowerCase();
    const filtrado = pacientes.filter(p => p.nome.toLowerCase().includes(q) || (p.cpf ?? '').includes(q));
    setPacientesFiltrados(filtrado.slice(0, 8));
    setShowDropdown(filtrado.length > 0);
  }, [buscaPaciente, pacientes]);

  const selecionarPaciente = (p: Paciente) => {
    setPacienteSelecionado(p);
    setBuscaPaciente(p.nome);
    setForm(f => ({ ...f, nome_paciente: p.nome }));
    setShowDropdown(false);
  };

  const salvar = async () => {
    if (!form.nome_paciente) { toast({ title: 'Informe o nome do paciente', variant: 'destructive' }); return; }
    if (!form.destino) { toast({ title: 'Informe o local de destino', variant: 'destructive' }); return; }
    if (!form.cidade_destino) { toast({ title: 'Informe a cidade de destino', variant: 'destructive' }); return; }
    if (!form.local_embarque) { toast({ title: 'Informe o local de embarque', variant: 'destructive' }); return; }
    if (!form.horario_consulta) { toast({ title: 'Informe o horário da consulta', variant: 'destructive' }); return; }
    if (!form.data_saida) { toast({ title: 'Informe a data da viagem', variant: 'destructive' }); return; }

    setSaving(true);
    const { error } = await supabase.from('viagens').insert({
      municipio_id: profile!.municipio_id!,
      nome_paciente: form.nome_paciente,
      destino: form.destino,
      cidade_destino: form.cidade_destino,
      local_embarque: form.local_embarque,
      horario_consulta: form.horario_consulta,
      data_saida: `${form.data_saida}T${form.horario_consulta}:00`,
      status: 'programada',
      tipo_veiculo: form.tipo_veiculo,
    } as any);
    if (error) { toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' }); }
    else {
      toast({ title: 'Solicitação de viagem registrada!' });
      setDialog(false);
      setForm(emptyForm);
      setBuscaPaciente('');
      setPacienteSelecionado(null);
      fetchSolicitacoes(dataSelecionada);
    }
    setSaving(false);
  };

  const excluir = async (id: string) => {
    if (!confirm('Deseja remover esta solicitação?')) return;
    await supabase.from('viagens').delete().eq('id', id);
    toast({ title: 'Solicitação removida' });
    fetchSolicitacoes(dataSelecionada);
  };

  const handleDataChange = (v: string) => {
    setDataSelecionada(v);
    fetchSolicitacoes(v);
  };

  // Separar manhã / tarde
  const manha = solicitacoes.filter(s => {
    const h = s.horario_consulta ?? '00:00';
    return h < '12:00';
  });
  const tarde = solicitacoes.filter(s => {
    const h = s.horario_consulta ?? '00:00';
    return h >= '12:00';
  });

  const dataBR = (iso: string) => {
    try { return format(parseISO(iso), "dd/MM/yyyy", { locale: ptBR }); } catch { return iso; }
  };

  const handlePrint = () => {
    window.print();
  };

  const municipioNome = (profile as any)?.municipio?.nome ?? '';

  return (
    <div className="p-6 space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <MapPin className="w-6 h-6 text-primary" />Logística de Transporte
          </h1>
          <p className="text-muted-foreground mt-1">Solicitação e programação de viagens de pacientes</p>
        </div>
        <Button onClick={() => { setForm({ ...emptyForm }); setBuscaPaciente(''); setPacienteSelecionado(null); setDialog(true); }} className="gap-2">
          <Plus className="w-4 h-4" />Nova Solicitação
        </Button>
      </div>

      {/* Abas */}
      <div className="flex gap-3">
        {(['solicitar', 'programacao'] as const).map(a => {
          const isActive = aba === a;
          const label = a === 'solicitar' ? 'Solicitações' : 'Programação do Dia';
          const Icon = a === 'solicitar' ? Users : Calendar;
          return (
            <button
              key={a}
              onClick={() => setAba(a)}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl border-2 font-semibold text-sm transition-all ${
                isActive
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-card text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
              }`}
            >
              <Icon className="w-4 h-4" />{label}
            </button>
          );
        })}
      </div>

      {/* ── ABA: Solicitações ── */}
      {aba === 'solicitar' && (
        <>
          <div className="flex items-center gap-3">
            <Label className="text-sm font-medium">Filtrar por data:</Label>
            <Input
              type="date"
              value={dataSelecionada}
              onChange={e => handleDataChange(e.target.value)}
              className="w-44"
            />
            <Button variant="outline" size="sm" onClick={() => fetchSolicitacoes(dataSelecionada)} className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />Atualizar
            </Button>
          </div>

          <Card className="shadow-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                Solicitações — {dataSelecionada ? dataBR(dataSelecionada + 'T00:00:00') : ''} ({solicitacoes.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Paciente</TableHead>
                    <TableHead>Local de Embarque</TableHead>
                    <TableHead>Destino / Hospital</TableHead>
                    <TableHead>Cidade</TableHead>
                    <TableHead className="text-center">Tipo de Viagem</TableHead>
                    <TableHead className="text-center">Horário Consulta</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
                    </TableCell></TableRow>
                  ) : solicitacoes.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                      Nenhuma solicitação para esta data.
                    </TableCell></TableRow>
                  ) : solicitacoes.map(s => (
                    <TableRow key={s.id} className="hover:bg-muted/30">
                      <TableCell className="font-medium">{s.nome_paciente ?? '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{s.local_embarque ?? '—'}</TableCell>
                      <TableCell className="text-sm">{s.destino}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{s.cidade_destino ?? '—'}</TableCell>
                      <TableCell className="text-center">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border">
                          {s.tipo_veiculo || 'Não inf.'}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          (s.horario_consulta ?? '00:00') >= '12:00'
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}>
                          {s.horario_consulta ?? '—'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive" onClick={() => excluir(s.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {/* ── ABA: Programação ── */}
      {aba === 'programacao' && (
        <>
          <div className="flex items-center gap-3 flex-wrap">
            <Label className="text-sm font-medium">Data da programação:</Label>
            <Input
              type="date"
              value={dataSelecionada}
              onChange={e => handleDataChange(e.target.value)}
              className="w-44"
            />
            <Button variant="outline" size="sm" onClick={() => fetchSolicitacoes(dataSelecionada)} className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />Atualizar
            </Button>
            <Button onClick={handlePrint} className="gap-2 ml-auto">
              <Printer className="w-4 h-4" />Imprimir PDF
            </Button>
          </div>

          {/* Área de impressão */}
          <div ref={printRef} id="area-impressao" className="space-y-6">
            {/* Cabeçalho de impressão */}
            <div className="print-header hidden print:block text-center border-b pb-3 mb-4">
              <h1 className="text-xl font-bold uppercase">Programação de Viagens</h1>
              <p className="text-sm font-semibold">{municipioNome}</p>
              <p className="text-sm">Data: {dataSelecionada ? dataBR(dataSelecionada + 'T00:00:00') : ''}</p>
            </div>

            {/* MANHÃ */}
            <Card className="shadow-card border-border print:shadow-none print:border print:border-gray-300">
              <CardHeader className="pb-2 bg-blue-50 print:bg-transparent">
                <CardTitle className="text-sm flex items-center gap-2 text-blue-700 print:text-black">
                  <Sun className="w-4 h-4" />PERÍODO DA MANHÃ — até 11:59
                  <span className="ml-auto text-xs font-normal text-muted-foreground print:text-black">
                    {manha.length} paciente(s)
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 print:bg-gray-100">
                      <TableHead className="print:text-black">Paciente</TableHead>
                      <TableHead className="print:text-black">Local de Embarque</TableHead>
                      <TableHead className="print:text-black">Destino / Hospital</TableHead>
                      <TableHead className="print:text-black">Cidade</TableHead>
                      <TableHead className="text-center print:text-black">Tipo</TableHead>
                      <TableHead className="text-center print:text-black">Horário Consulta</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {manha.length === 0 ? (
                      <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground text-sm print:text-black">
                        Nenhuma viagem no período da manhã.
                      </TableCell></TableRow>
                    ) : manha.map(s => (
                      <TableRow key={s.id} className="hover:bg-muted/30 print:hover:bg-transparent">
                        <TableCell className="font-medium print:text-black">{s.nome_paciente ?? '—'}</TableCell>
                        <TableCell className="text-sm print:text-black">{s.local_embarque ?? '—'}</TableCell>
                        <TableCell className="text-sm print:text-black">{s.destino}</TableCell>
                        <TableCell className="text-sm print:text-black">{s.cidade_destino ?? '—'}</TableCell>
                        <TableCell className="text-center text-xs print:text-black">{s.tipo_veiculo || '—'}</TableCell>
                        <TableCell className="text-center font-bold print:text-black">{s.horario_consulta ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* TARDE */}
            <Card className="shadow-card border-border print:shadow-none print:border print:border-gray-300">
              <CardHeader className="pb-2 bg-orange-50 print:bg-transparent">
                <CardTitle className="text-sm flex items-center gap-2 text-orange-700 print:text-black">
                  <Moon className="w-4 h-4" />PERÍODO DA TARDE — a partir de 12:00
                  <span className="ml-auto text-xs font-normal text-muted-foreground print:text-black">
                    {tarde.length} paciente(s)
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 print:bg-gray-100">
                      <TableHead className="print:text-black">Paciente</TableHead>
                      <TableHead className="print:text-black">Local de Embarque</TableHead>
                      <TableHead className="print:text-black">Destino / Hospital</TableHead>
                      <TableHead className="print:text-black">Cidade</TableHead>
                      <TableHead className="text-center print:text-black">Tipo</TableHead>
                      <TableHead className="text-center print:text-black">Horário Consulta</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tarde.length === 0 ? (
                      <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground text-sm print:text-black">
                        Nenhuma viagem no período da tarde.
                      </TableCell></TableRow>
                    ) : tarde.map(s => (
                      <TableRow key={s.id} className="hover:bg-muted/30 print:hover:bg-transparent">
                        <TableCell className="font-medium print:text-black">{s.nome_paciente ?? '—'}</TableCell>
                        <TableCell className="text-sm print:text-black">{s.local_embarque ?? '—'}</TableCell>
                        <TableCell className="text-sm print:text-black">{s.destino}</TableCell>
                        <TableCell className="text-sm print:text-black">{s.cidade_destino ?? '—'}</TableCell>
                        <TableCell className="text-center text-xs print:text-black">{s.tipo_veiculo || '—'}</TableCell>
                        <TableCell className="text-center font-bold print:text-black">{s.horario_consulta ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Rodapé de impressão */}
            <div className="hidden print:block text-center text-xs text-gray-500 border-t pt-2 mt-4">
              Documento emitido em {format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })} · RegulaSaúde
            </div>
          </div>
        </>
      )}

      {/* ── Dialog: Nova Solicitação ── */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><MapPin className="w-4 h-4 text-primary" />Nova Solicitação de Viagem</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">

            {/* Paciente */}
            <div className="space-y-1.5 relative">
              <Label>Paciente *</Label>
              <Input
                placeholder="Digite o nome ou CPF do paciente..."
                value={buscaPaciente}
                onChange={e => { setBuscaPaciente(e.target.value); setForm(f => ({ ...f, nome_paciente: e.target.value })); setPacienteSelecionado(null); }}
                autoComplete="off"
              />
              {showDropdown && (
                <div className="absolute z-50 top-full left-0 right-0 bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto mt-1">
                  {pacientesFiltrados.map(p => (
                    <button
                      key={p.id}
                      className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm transition-colors"
                      onMouseDown={() => selecionarPaciente(p)}
                    >
                      <span className="font-medium">{p.nome}</span>
                      {p.cpf && <span className="text-muted-foreground ml-2 text-xs">{p.cpf}</span>}
                    </button>
                  ))}
                </div>
              )}
              {pacienteSelecionado && (
                <p className="text-xs text-primary">✓ Paciente selecionado do cadastro</p>
              )}
            </div>

            {/* Data */}
            <div className="space-y-1.5">
              <Label>Data da Viagem *</Label>
              <Input type="date" value={form.data_saida} onChange={e => setForm(f => ({ ...f, data_saida: e.target.value }))} />
            </div>

            {/* Horário da consulta */}
            <div className="space-y-1.5">
              <Label>Horário da Consulta *</Label>
              <Input
                type="time"
                value={form.horario_consulta}
                onChange={e => setForm(f => ({ ...f, horario_consulta: e.target.value }))}
              />
              {form.horario_consulta && (
                <p className="text-xs text-muted-foreground">
                  Período: {form.horario_consulta < '12:00' ? '☀️ Manhã' : '🌙 Tarde'}
                </p>
              )}
            </div>

            {/* Tipo de Viagem */}
            <div className="space-y-1.5">
              <Label>Tipo de Viagem *</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={form.tipo_veiculo}
                onChange={e => setForm(f => ({ ...f, tipo_veiculo: e.target.value }))}
              >
                <option value="Carro Baixo">Carro Baixo</option>
                <option value="Van">Van</option>
                <option value="Ônibus">Ônibus</option>
                <option value="Ambulância">Ambulância</option>
              </select>
            </div>

            {/* Local de embarque */}
            <div className="space-y-1.5">
              <Label>Local de Embarque *</Label>
              <Input placeholder="Ex: Praça Central, UBS Vila Nova..." value={form.local_embarque} onChange={e => setForm(f => ({ ...f, local_embarque: e.target.value }))} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Destino */}
              <div className="space-y-1.5">
                <Label>Destino / Hospital *</Label>
                <Input placeholder="Ex: Hospital São Lucas" value={form.destino} onChange={e => setForm(f => ({ ...f, destino: e.target.value }))} />
              </div>
              {/* Cidade */}
              <div className="space-y-1.5">
                <Label>Cidade *</Label>
                <Input placeholder="Ex: São Paulo" value={form.cidade_destino} onChange={e => setForm(f => ({ ...f, cidade_destino: e.target.value }))} />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {saving ? 'Salvando...' : 'Solicitar Viagem'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
