import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Stethoscope, Search, FileSignature, Plus, Trash2,
  Heart, Thermometer, Activity, UserCheck, History, Pill, Printer
} from 'lucide-react';

const ESPECIALIDADES: Record<string, string> = {
  clinico_geral: 'Clínico Geral', ginecologista: 'Ginecologista', pediatra: 'Pediatra',
  ortopedista: 'Ortopedista', cardiologista: 'Cardiologista', dermatologista: 'Dermatologista',
  psicologo: 'Psicólogo', nutricionista: 'Nutricionista', fisioterapeuta: 'Fisioterapeuta',
  fonoaudiologo: 'Fonoaudiólogo',
};

interface Atendimento {
  id: string;
  paciente_id: string;
  data_atendimento: string;
  tipo: string;
  status: string;
  especialidade: string;
  pacientes?: { nome: string; cpf: string | null; data_nascimento: string | null };
}

interface Triagem {
  pressao_arterial: string | null;
  temperatura: number | null;
  frequencia_cardiaca: number | null;
  saturacao: number | null;
  peso: number | null;
  altura: number | null;
  queixa_principal: string | null;
}

export default function PoliclinicaConsulta() {
  const { profile, user } = useAuth();
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Atendimento | null>(null);
  const [triagem, setTriagem] = useState<Triagem | null>(null);
  const [busca, setBusca] = useState('');
  const [filtroEsp, setFiltroEsp] = useState('todos');

  // Auto-detect doctor specialty from profile
  const medicoEspecialidade = (profile as any)?.especialidade as string | null;
  const medicoCrm = (profile as any)?.crm as string | null;

  // Evolução - auto-fill CRM
  const [evolucao, setEvolucao] = useState({
    anamnese: '', exame_fisico: '', hipotese_diagnostica: '', cid10: '', conduta: '', crm: '',
  });
  const [assinatura, setAssinatura] = useState(false);
  const [prescricoes, setPrescricoes] = useState<{ tipo: string; descricao: string; posologia: string; quantidade: string }[]>([]);
  const [saving, setSaving] = useState(false);

  // Histórico
  const [historicoOpen, setHistoricoOpen] = useState(false);
  const [historico, setHistorico] = useState<any[]>([]);

  // Auto-fill CRM on mount
  useEffect(() => {
    if (medicoCrm) {
      setEvolucao(prev => ({ ...prev, crm: medicoCrm }));
    }
  }, [medicoCrm]);

  // Auto-set specialty filter for doctors
  useEffect(() => {
    if (medicoEspecialidade) {
      setFiltroEsp(medicoEspecialidade);
    }
  }, [medicoEspecialidade]);

  const load = useCallback(async () => {
    setLoading(true);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let query = supabase
      .from('atendimentos' as any)
      .select('id, paciente_id, data_atendimento, tipo, status, especialidade, pacientes(nome, cpf, data_nascimento)')
      .gte('data_atendimento', today.toISOString())
      .in('status', ['aguardando_consulta', 'em_consulta'])
      .order('data_atendimento', { ascending: true }) as any;
    
    // If doctor has specialty, auto-filter
    if (medicoEspecialidade) {
      query = query.eq('especialidade', medicoEspecialidade);
    }
    
    const { data } = await query;
    setAtendimentos(data ?? []);
    setLoading(false);
  }, [medicoEspecialidade]);

  useEffect(() => { load(); }, [load]);

  const openConsulta = async (a: Atendimento) => {
    setSelected(a);
    // Load triagem
    const { data } = await supabase
      .from('triagens' as any)
      .select('pressao_arterial, temperatura, frequencia_cardiaca, saturacao, peso, altura, queixa_principal')
      .eq('atendimento_id', a.id)
      .order('created_at', { ascending: false })
      .limit(1) as any;
    setTriagem(data?.[0] ?? null);
    // Update status
    await supabase.from('atendimentos' as any).update({ status: 'em_consulta', profissional_id: user?.id } as any).eq('id', a.id);
  };

  const openHistorico = async (pacienteId: string) => {
    // First get atendimento IDs for this patient
    const { data: atendimentoIds } = await supabase
      .from('atendimentos' as any)
      .select('id')
      .eq('paciente_id', pacienteId) as any;
    
    if (!atendimentoIds?.length) {
      setHistorico([]);
      setHistoricoOpen(true);
      return;
    }

    const ids = atendimentoIds.map((a: any) => a.id);
    const { data } = await supabase
      .from('evolucoes_clinicas' as any)
      .select('*')
      .in('atendimento_id', ids)
      .order('created_at', { ascending: false })
      .limit(20) as any;
    setHistorico(data ?? []);
    setHistoricoOpen(true);
  };

  const addPrescricao = () => setPrescricoes(p => [...p, { tipo: 'medicamento', descricao: '', posologia: '', quantidade: '' }]);
  const removePrescricao = (i: number) => setPrescricoes(p => p.filter((_, idx) => idx !== i));
  const updatePrescricao = (i: number, f: string, v: string) => setPrescricoes(p => p.map((pr, idx) => idx === i ? { ...pr, [f]: v } : pr));

  const finalizarConsulta = async () => {
    if (!selected || !profile?.municipio_id) return;
    if (!evolucao.anamnese && !evolucao.hipotese_diagnostica) {
      toast({ title: 'Preencha a anamnese ou diagnóstico', variant: 'destructive' });
      return;
    }
    if (assinatura && !evolucao.crm) {
      toast({ title: 'Informe o CRM para assinar', variant: 'destructive' });
      return;
    }
    setSaving(true);

    const { error } = await supabase.from('evolucoes_clinicas' as any).insert({
      atendimento_id: selected.id,
      municipio_id: profile.municipio_id,
      anamnese: evolucao.anamnese || null,
      exame_fisico: evolucao.exame_fisico || null,
      hipotese_diagnostica: evolucao.hipotese_diagnostica || null,
      cid10: evolucao.cid10 || null,
      conduta: evolucao.conduta || null,
      profissional_id: user?.id || null,
      profissional_nome: profile.nome,
      profissional_crm: evolucao.crm || null,
      assinatura_digital: assinatura,
    } as any);

    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      setSaving(false);
      return;
    }

    // Prescriptions
    const valid = prescricoes.filter(p => p.descricao.trim());
    if (valid.length > 0) {
      await supabase.from('prescricoes' as any).insert(
        valid.map(p => ({
          atendimento_id: selected.id,
          municipio_id: profile.municipio_id,
          tipo: p.tipo,
          descricao: p.descricao,
          posologia: p.posologia || null,
          quantidade: p.quantidade || null,
          profissional_id: user?.id || null,
        })) as any
      );
    }

    await supabase.from('atendimentos' as any).update({ status: 'finalizado' } as any).eq('id', selected.id);

    setSaving(false);
    toast({ title: 'Consulta finalizada!' });
    setEvolucao({ anamnese: '', exame_fisico: '', hipotese_diagnostica: '', cid10: '', conduta: '', crm: medicoCrm ?? '' });
    setPrescricoes([]);
    setAssinatura(false);
    setSelected(null);
    setTriagem(null);
    load();
  };

  const esc = (s: string | null | undefined): string =>
    (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const imprimirAtendimento = (ev: any) => {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <html><head><title>Prontuário - Consulta</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; }
        h1 { font-size: 18px; border-bottom: 2px solid #333; padding-bottom: 8px; }
        h2 { font-size: 14px; color: #555; margin-top: 20px; }
        .field { margin-bottom: 12px; }
        .label { font-weight: bold; font-size: 12px; color: #666; text-transform: uppercase; }
        .value { font-size: 14px; margin-top: 2px; }
        .signature { margin-top: 40px; border-top: 1px solid #333; padding-top: 8px; text-align: center; }
        .footer { margin-top: 30px; font-size: 10px; color: #999; text-align: center; }
        @media print { body { padding: 20px; } }
      </style></head><body>
      <h1>Prontuário Eletrônico — Consulta Médica</h1>
      <p style="font-size:12px;color:#666;">Data: ${ev.created_at ? format(new Date(ev.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : 'N/A'}</p>
      ${ev.anamnese ? `<div class="field"><div class="label">Anamnese</div><div class="value">${esc(ev.anamnese)}</div></div>` : ''}
      ${ev.exame_fisico ? `<div class="field"><div class="label">Exame Físico</div><div class="value">${esc(ev.exame_fisico)}</div></div>` : ''}
      ${ev.hipotese_diagnostica ? `<div class="field"><div class="label">Hipótese Diagnóstica</div><div class="value">${esc(ev.hipotese_diagnostica)}${ev.cid10 ? ` (CID-10: ${esc(ev.cid10)})` : ''}</div></div>` : ''}
      ${ev.conduta ? `<div class="field"><div class="label">Conduta</div><div class="value">${esc(ev.conduta)}</div></div>` : ''}
      ${ev.assinatura_digital && ev.profissional_nome ? `
        <div class="signature">
          <p><strong>${esc(ev.profissional_nome)}</strong></p>
          <p>${esc(ev.profissional_crm ?? '')}</p>
          <p style="font-size:11px;color:#888;">Assinado digitalmente</p>
        </div>
      ` : ''}
      <div class="footer">RegulaSaúde — Prontuário gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</div>
      </body></html>
    `);
    win.document.close();
    win.print();
  };

  const filtered = atendimentos.filter(a => {
    if (filtroEsp !== 'todos' && a.especialidade !== filtroEsp) return false;
    if (busca) {
      const t = busca.toLowerCase();
      return (a.pacientes?.nome ?? '').toLowerCase().includes(t);
    }
    return true;
  });

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Stethoscope className="w-6 h-6 text-primary" /> Consulta Médica
        </h1>
        <p className="text-muted-foreground text-sm">Pacientes triados aguardando atendimento</p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Fila de Consulta ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Buscar paciente..." value={busca} onChange={e => setBusca(e.target.value)} />
            </div>
            <Select value={filtroEsp} onValueChange={setFiltroEsp}>
              <SelectTrigger className="w-full sm:w-52"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas Especialidades</SelectItem>
                {Object.entries(ESPECIALIDADES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <p className="text-center text-muted-foreground py-8">Carregando...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum paciente na fila de consulta.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((a, idx) => (
                <div key={a.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                      {idx + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{a.pacientes?.nome}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{format(new Date(a.data_atendimento), 'HH:mm', { locale: ptBR })}</span>
                        <Badge variant="outline" className="text-xs">{ESPECIALIDADES[a.especialidade] ?? a.especialidade}</Badge>
                        {a.status === 'em_consulta' && <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 text-xs">Em Consulta</Badge>}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openHistorico(a.paciente_id)}>
                      <History className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => openConsulta(a)}>
                      <UserCheck className="w-4 h-4 mr-1" /> Atender
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Consulta Dialog */}
      <Dialog open={!!selected} onOpenChange={v => { if (!v) { setSelected(null); setTriagem(null); } }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-primary" />
              {selected?.pacientes?.nome} — {ESPECIALIDADES[selected?.especialidade ?? ''] ?? selected?.especialidade}
            </DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="triagem" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="triagem">Triagem</TabsTrigger>
              <TabsTrigger value="evolucao">Evolução</TabsTrigger>
              <TabsTrigger value="prescricao">Prescrição</TabsTrigger>
            </TabsList>

            <TabsContent value="triagem" className="space-y-3 pt-2">
              {triagem ? (
                <div className="grid grid-cols-3 gap-3">
                  {triagem.pressao_arterial && <div className="flex items-center gap-2 p-3 rounded-lg bg-muted"><Heart className="w-4 h-4 text-destructive" /><div><p className="text-xs text-muted-foreground">PA</p><p className="font-semibold text-sm">{triagem.pressao_arterial}</p></div></div>}
                  {triagem.temperatura && <div className="flex items-center gap-2 p-3 rounded-lg bg-muted"><Thermometer className="w-4 h-4 text-orange-500" /><div><p className="text-xs text-muted-foreground">Temp</p><p className="font-semibold text-sm">{triagem.temperatura}°C</p></div></div>}
                  {triagem.frequencia_cardiaca && <div className="flex items-center gap-2 p-3 rounded-lg bg-muted"><Activity className="w-4 h-4 text-blue-500" /><div><p className="text-xs text-muted-foreground">FC</p><p className="font-semibold text-sm">{triagem.frequencia_cardiaca} bpm</p></div></div>}
                  {triagem.saturacao && <div className="p-3 rounded-lg bg-muted"><p className="text-xs text-muted-foreground">SpO₂</p><p className="font-semibold text-sm">{triagem.saturacao}%</p></div>}
                  {triagem.peso && <div className="p-3 rounded-lg bg-muted"><p className="text-xs text-muted-foreground">Peso</p><p className="font-semibold text-sm">{triagem.peso} kg</p></div>}
                  {triagem.altura && <div className="p-3 rounded-lg bg-muted"><p className="text-xs text-muted-foreground">Altura</p><p className="font-semibold text-sm">{triagem.altura} m</p></div>}
                  {triagem.queixa_principal && <div className="col-span-3 p-3 rounded-lg bg-muted"><p className="text-xs text-muted-foreground">Queixa Principal</p><p className="text-sm mt-1">{triagem.queixa_principal}</p></div>}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Triagem não realizada</p>
              )}
            </TabsContent>

            <TabsContent value="evolucao" className="space-y-4 pt-2">
              <div>
                <Label>Anamnese</Label>
                <Textarea className="mt-1" rows={3} value={evolucao.anamnese} onChange={e => setEvolucao(p => ({ ...p, anamnese: e.target.value }))} placeholder="Histórico, queixa, antecedentes..." />
              </div>
              <div>
                <Label>Exame Físico</Label>
                <Textarea className="mt-1" rows={3} value={evolucao.exame_fisico} onChange={e => setEvolucao(p => ({ ...p, exame_fisico: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Hipótese Diagnóstica</Label><Input className="mt-1" value={evolucao.hipotese_diagnostica} onChange={e => setEvolucao(p => ({ ...p, hipotese_diagnostica: e.target.value }))} /></div>
                <div><Label>CID-10</Label><Input className="mt-1" value={evolucao.cid10} onChange={e => setEvolucao(p => ({ ...p, cid10: e.target.value }))} placeholder="Ex: J06.9" /></div>
              </div>
              <div>
                <Label>Conduta</Label>
                <Textarea className="mt-1" rows={3} value={evolucao.conduta} onChange={e => setEvolucao(p => ({ ...p, conduta: e.target.value }))} placeholder="Plano terapêutico..." />
              </div>
              <div className="border-t pt-4 space-y-3">
                <h4 className="text-sm font-semibold flex items-center gap-2"><FileSignature className="w-4 h-4" /> Assinatura Médica</h4>
                <div className="flex items-center gap-3">
                  <div className="flex-1"><Label>CRM</Label><Input className="mt-1" value={evolucao.crm} onChange={e => setEvolucao(p => ({ ...p, crm: e.target.value }))} placeholder="CRM/UF 00000" /></div>
                  <div className="flex items-center gap-2 pt-5">
                    <Checkbox checked={assinatura} onCheckedChange={v => setAssinatura(!!v)} id="assinatura" />
                    <Label htmlFor="assinatura" className="text-sm cursor-pointer">Assinar</Label>
                  </div>
                </div>
                {assinatura && evolucao.crm && (
                  <div className="p-3 rounded-lg border-2 border-primary/20 bg-primary/5">
                    <p className="text-xs text-muted-foreground">Assinado por</p>
                    <p className="font-semibold text-sm">{profile?.nome}</p>
                    <p className="text-xs text-muted-foreground">{evolucao.crm}</p>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="prescricao" className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold">Prescrições</h4>
                <Button variant="outline" size="sm" onClick={addPrescricao}><Plus className="w-4 h-4 mr-1" /> Adicionar</Button>
              </div>
              {prescricoes.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Nenhuma prescrição.</p>}
              {prescricoes.map((p, i) => (
                <div key={i} className="border rounded-lg p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">#{i + 1}</Badge>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removePrescricao(i)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Tipo</Label>
                      <Select value={p.tipo} onValueChange={v => updatePrescricao(i, 'tipo', v)}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="medicamento">Medicamento</SelectItem>
                          <SelectItem value="exame">Exame</SelectItem>
                          <SelectItem value="procedimento">Procedimento</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label>Quantidade</Label><Input className="mt-1" value={p.quantidade} onChange={e => updatePrescricao(i, 'quantidade', e.target.value)} /></div>
                  </div>
                  <div><Label>Descrição</Label><Input className="mt-1" value={p.descricao} onChange={e => updatePrescricao(i, 'descricao', e.target.value)} placeholder="Nome do medicamento/exame..." /></div>
                  <div><Label>Posologia</Label><Input className="mt-1" value={p.posologia} onChange={e => updatePrescricao(i, 'posologia', e.target.value)} placeholder="Ex: 1cp a cada 8h" /></div>
                </div>
              ))}
            </TabsContent>
          </Tabs>

          <div className="pt-4 border-t">
            <Button onClick={finalizarConsulta} disabled={saving} className="w-full">
              {saving ? 'Finalizando...' : 'Finalizar Consulta'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Histórico Dialog */}
      <Dialog open={historicoOpen} onOpenChange={setHistoricoOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Histórico de Evoluções</DialogTitle></DialogHeader>
          {historico.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Nenhuma evolução encontrada.</p>
          ) : (
            <div className="space-y-3">
              {historico.map((ev: any) => (
                <div key={ev.id} className="border rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{format(new Date(ev.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</span>
                    <div className="flex items-center gap-2">
                      {ev.cid10 && <Badge variant="outline">{ev.cid10}</Badge>}
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => imprimirAtendimento(ev)}>
                        <Printer className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                  {ev.hipotese_diagnostica && <p className="text-sm"><span className="font-semibold">Diagnóstico:</span> {ev.hipotese_diagnostica}</p>}
                  {ev.anamnese && <p className="text-sm"><span className="font-semibold">Anamnese:</span> {ev.anamnese}</p>}
                  {ev.conduta && <p className="text-sm"><span className="font-semibold">Conduta:</span> {ev.conduta}</p>}
                  {ev.assinatura_digital && ev.profissional_nome && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground border-t pt-1">
                      <FileSignature className="w-3 h-3" /> {ev.profissional_nome} — {ev.profissional_crm}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
