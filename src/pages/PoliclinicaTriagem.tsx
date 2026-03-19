import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ClipboardCheck, Search, Heart, Thermometer, Activity } from 'lucide-react';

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

export default function PoliclinicaTriagem() {
  const { profile, user } = useAuth();
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Atendimento | null>(null);
  const [busca, setBusca] = useState('');

  const [form, setForm] = useState({
    pressao_arterial: '', temperatura: '', frequencia_cardiaca: '',
    saturacao: '', peso: '', altura: '', queixa_principal: '', observacoes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const { data } = await supabase
      .from('atendimentos' as any)
      .select('id, paciente_id, data_atendimento, tipo, status, especialidade, pacientes(nome, cpf, data_nascimento)')
      .gte('data_atendimento', today.toISOString())
      .eq('status', 'aguardando_triagem')
      .order('data_atendimento', { ascending: true }) as any;
    setAtendimentos(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleTriagem = async () => {
    if (!selected || !profile?.municipio_id) return;
    setSaving(true);

    await supabase.from('atendimentos' as any).update({ status: 'em_triagem' } as any).eq('id', selected.id);

    const { error } = await supabase.from('triagens' as any).insert({
      atendimento_id: selected.id,
      municipio_id: profile.municipio_id,
      pressao_arterial: form.pressao_arterial || null,
      temperatura: form.temperatura ? parseFloat(form.temperatura) : null,
      frequencia_cardiaca: form.frequencia_cardiaca ? parseInt(form.frequencia_cardiaca) : null,
      saturacao: form.saturacao ? parseInt(form.saturacao) : null,
      peso: form.peso ? parseFloat(form.peso) : null,
      altura: form.altura ? parseFloat(form.altura) : null,
      queixa_principal: form.queixa_principal || null,
      observacoes: form.observacoes || null,
      enfermeiro_id: user?.id || null,
    } as any);

    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      setSaving(false);
      return;
    }

    await supabase.from('atendimentos' as any).update({ status: 'aguardando_consulta' } as any).eq('id', selected.id);

    setSaving(false);
    toast({ title: 'Triagem concluída!' });
    setForm({ pressao_arterial: '', temperatura: '', frequencia_cardiaca: '', saturacao: '', peso: '', altura: '', queixa_principal: '', observacoes: '' });
    setSelected(null);
    load();
  };

  const filtered = atendimentos.filter(a => {
    if (!busca) return true;
    const t = busca.toLowerCase();
    return (a.pacientes?.nome ?? '').toLowerCase().includes(t);
  });

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardCheck className="w-6 h-6 text-primary" /> Triagem
        </h1>
        <p className="text-muted-foreground text-sm">Pacientes aguardando triagem</p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Fila de Triagem ({filtered.length})</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar paciente..." value={busca} onChange={e => setBusca(e.target.value)} />
          </div>

          {loading ? (
            <p className="text-center text-muted-foreground py-8">Carregando...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum paciente aguardando triagem.</p>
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
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setSelected(a)}>
                    <ClipboardCheck className="w-4 h-4 mr-1" /> Triar
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Triagem */}
      <Dialog open={!!selected} onOpenChange={v => !v && setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-primary" />
              Triagem — {selected?.pacientes?.nome}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="flex items-center gap-1"><Heart className="w-3 h-3 text-destructive" /> Pressão Arterial</Label>
                <Input className="mt-1" placeholder="120/80" value={form.pressao_arterial} onChange={e => setForm(p => ({ ...p, pressao_arterial: e.target.value }))} />
              </div>
              <div>
                <Label className="flex items-center gap-1"><Thermometer className="w-3 h-3 text-orange-500" /> Temperatura (°C)</Label>
                <Input className="mt-1" type="number" step="0.1" placeholder="36.5" value={form.temperatura} onChange={e => setForm(p => ({ ...p, temperatura: e.target.value }))} />
              </div>
              <div>
                <Label className="flex items-center gap-1"><Activity className="w-3 h-3 text-blue-500" /> FC (bpm)</Label>
                <Input className="mt-1" type="number" placeholder="80" value={form.frequencia_cardiaca} onChange={e => setForm(p => ({ ...p, frequencia_cardiaca: e.target.value }))} />
              </div>
              <div>
                <Label>SpO₂ (%)</Label>
                <Input className="mt-1" type="number" placeholder="98" value={form.saturacao} onChange={e => setForm(p => ({ ...p, saturacao: e.target.value }))} />
              </div>
              <div>
                <Label>Peso (kg)</Label>
                <Input className="mt-1" type="number" step="0.01" placeholder="70.00" value={form.peso} onChange={e => setForm(p => ({ ...p, peso: e.target.value }))} />
              </div>
              <div>
                <Label>Altura (m)</Label>
                <Input className="mt-1" type="number" step="0.01" placeholder="1.70" value={form.altura} onChange={e => setForm(p => ({ ...p, altura: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>Queixa Principal</Label>
              <Textarea className="mt-1" rows={2} value={form.queixa_principal} onChange={e => setForm(p => ({ ...p, queixa_principal: e.target.value }))} />
            </div>
            <div>
              <Label>Observações</Label>
              <Textarea className="mt-1" rows={2} value={form.observacoes} onChange={e => setForm(p => ({ ...p, observacoes: e.target.value }))} />
            </div>
            <Button onClick={handleTriagem} disabled={saving} className="w-full">
              {saving ? 'Salvando...' : 'Concluir Triagem'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
