import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Atendimento, Triagem, Prescricao } from './types';
import { Plus, Trash2, FileSignature, Heart, Thermometer, Activity } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  atendimento: Atendimento | null;
  onSaved: () => void;
}

export function ConsultaMedicaDialog({ open, onOpenChange, atendimento, onSaved }: Props) {
  const { profile, user } = useAuth();
  const [triagem, setTriagem] = useState<Triagem | null>(null);
  const [evolucao, setEvolucao] = useState({
    anamnese: '',
    exame_fisico: '',
    hipotese_diagnostica: '',
    cid10: '',
    conduta: '',
    crm: '',
  });
  const [prescricoes, setPrescricoes] = useState<{ tipo: string; descricao: string; posologia: string; quantidade: string; observacoes: string }[]>([]);
  const [assinaturaDigital, setAssinaturaDigital] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !atendimento) return;
    // Load triagem data
    supabase.from('triagens' as any).select('*').eq('atendimento_id', atendimento.id).order('created_at', { ascending: false }).limit(1)
      .then(({ data }: any) => {
        if (data?.[0]) setTriagem(data[0]);
      });
  }, [open, atendimento]);

  const addPrescricao = () => {
    setPrescricoes(prev => [...prev, { tipo: 'medicamento', descricao: '', posologia: '', quantidade: '', observacoes: '' }]);
  };

  const removePrescricao = (idx: number) => {
    setPrescricoes(prev => prev.filter((_, i) => i !== idx));
  };

  const updatePrescricao = (idx: number, field: string, value: string) => {
    setPrescricoes(prev => prev.map((p, i) => i === idx ? { ...p, [field]: value } : p));
  };

  const handleSubmit = async () => {
    if (!atendimento || !profile?.municipio_id) return;
    if (!evolucao.anamnese && !evolucao.hipotese_diagnostica) {
      toast({ title: 'Preencha pelo menos a anamnese ou hipótese diagnóstica', variant: 'destructive' });
      return;
    }
    if (assinaturaDigital && !evolucao.crm) {
      toast({ title: 'Informe o CRM para assinar', variant: 'destructive' });
      return;
    }

    setLoading(true);

    // Update status to em_consulta
    await supabase.from('atendimentos' as any).update({ status: 'em_consulta', profissional_id: user?.id } as any).eq('id', atendimento.id);

    // Insert evolução
    const { error: evolError } = await supabase.from('evolucoes_clinicas' as any).insert({
      atendimento_id: atendimento.id,
      municipio_id: profile.municipio_id,
      anamnese: evolucao.anamnese || null,
      exame_fisico: evolucao.exame_fisico || null,
      hipotese_diagnostica: evolucao.hipotese_diagnostica || null,
      cid10: evolucao.cid10 || null,
      conduta: evolucao.conduta || null,
      profissional_id: user?.id || null,
      profissional_nome: profile.nome,
      profissional_crm: evolucao.crm || null,
      assinatura_digital: assinaturaDigital,
    } as any);

    if (evolError) {
      toast({ title: 'Erro ao salvar evolução', description: evolError.message, variant: 'destructive' });
      setLoading(false);
      return;
    }

    // Insert prescriptions
    const validPrescricoes = prescricoes.filter(p => p.descricao.trim());
    if (validPrescricoes.length > 0) {
      const { error: prescError } = await supabase.from('prescricoes' as any).insert(
        validPrescricoes.map(p => ({
          atendimento_id: atendimento.id,
          municipio_id: profile.municipio_id,
          tipo: p.tipo,
          descricao: p.descricao,
          posologia: p.posologia || null,
          quantidade: p.quantidade || null,
          observacoes: p.observacoes || null,
          profissional_id: user?.id || null,
        })) as any
      );
      if (prescError) {
        toast({ title: 'Erro nas prescrições', description: prescError.message, variant: 'destructive' });
      }
    }

    // Finalize
    await supabase.from('atendimentos' as any).update({ status: 'finalizado' } as any).eq('id', atendimento.id);

    setLoading(false);
    toast({ title: 'Consulta finalizada com sucesso!' });
    setEvolucao({ anamnese: '', exame_fisico: '', hipotese_diagnostica: '', cid10: '', conduta: '', crm: '' });
    setPrescricoes([]);
    setAssinaturaDigital(false);
    setTriagem(null);
    onOpenChange(false);
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="w-5 h-5 text-primary" />
            Consulta Médica — {atendimento?.pacientes?.nome}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="triagem" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="triagem">Triagem</TabsTrigger>
            <TabsTrigger value="evolucao">Evolução Clínica</TabsTrigger>
            <TabsTrigger value="prescricao">Prescrição</TabsTrigger>
          </TabsList>

          {/* Triagem (read-only) */}
          <TabsContent value="triagem" className="space-y-3">
            {triagem ? (
              <div className="grid grid-cols-3 gap-3">
                {triagem.pressao_arterial && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted">
                    <Heart className="w-4 h-4 text-red-500" />
                    <div><p className="text-xs text-muted-foreground">PA</p><p className="font-semibold text-sm">{triagem.pressao_arterial}</p></div>
                  </div>
                )}
                {triagem.temperatura && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted">
                    <Thermometer className="w-4 h-4 text-orange-500" />
                    <div><p className="text-xs text-muted-foreground">Temp</p><p className="font-semibold text-sm">{triagem.temperatura}°C</p></div>
                  </div>
                )}
                {triagem.frequencia_cardiaca && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted">
                    <Activity className="w-4 h-4 text-blue-500" />
                    <div><p className="text-xs text-muted-foreground">FC</p><p className="font-semibold text-sm">{triagem.frequencia_cardiaca} bpm</p></div>
                  </div>
                )}
                {triagem.saturacao && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted">
                    <div><p className="text-xs text-muted-foreground">SpO₂</p><p className="font-semibold text-sm">{triagem.saturacao}%</p></div>
                  </div>
                )}
                {triagem.peso && (
                  <div className="p-3 rounded-lg bg-muted">
                    <p className="text-xs text-muted-foreground">Peso</p><p className="font-semibold text-sm">{triagem.peso} kg</p>
                  </div>
                )}
                {triagem.altura && (
                  <div className="p-3 rounded-lg bg-muted">
                    <p className="text-xs text-muted-foreground">Altura</p><p className="font-semibold text-sm">{triagem.altura} m</p>
                  </div>
                )}
                {triagem.queixa_principal && (
                  <div className="col-span-3 p-3 rounded-lg bg-muted">
                    <p className="text-xs text-muted-foreground">Queixa Principal</p>
                    <p className="text-sm mt-1">{triagem.queixa_principal}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center">Triagem não realizada.</p>
            )}
          </TabsContent>

          {/* Evolução */}
          <TabsContent value="evolucao" className="space-y-4">
            <div>
              <Label>Anamnese</Label>
              <Textarea className="mt-1" rows={3} value={evolucao.anamnese} onChange={e => setEvolucao(p => ({ ...p, anamnese: e.target.value }))} placeholder="Histórico, queixa, antecedentes..." />
            </div>
            <div>
              <Label>Exame Físico</Label>
              <Textarea className="mt-1" rows={3} value={evolucao.exame_fisico} onChange={e => setEvolucao(p => ({ ...p, exame_fisico: e.target.value }))} placeholder="Achados do exame físico..." />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Hipótese Diagnóstica</Label>
                <Input className="mt-1" value={evolucao.hipotese_diagnostica} onChange={e => setEvolucao(p => ({ ...p, hipotese_diagnostica: e.target.value }))} />
              </div>
              <div>
                <Label>CID-10</Label>
                <Input className="mt-1" value={evolucao.cid10} onChange={e => setEvolucao(p => ({ ...p, cid10: e.target.value }))} placeholder="Ex: J06.9" />
              </div>
            </div>
            <div>
              <Label>Conduta</Label>
              <Textarea className="mt-1" rows={3} value={evolucao.conduta} onChange={e => setEvolucao(p => ({ ...p, conduta: e.target.value }))} placeholder="Plano terapêutico, orientações..." />
            </div>

            <div className="border-t pt-4 space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <FileSignature className="w-4 h-4" /> Assinatura Médica
              </h4>
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <Label>CRM</Label>
                  <Input className="mt-1" value={evolucao.crm} onChange={e => setEvolucao(p => ({ ...p, crm: e.target.value }))} placeholder="CRM/UF 00000" />
                </div>
                <div className="flex items-center gap-2 pt-5">
                  <Checkbox checked={assinaturaDigital} onCheckedChange={(v) => setAssinaturaDigital(!!v)} id="assinatura" />
                  <Label htmlFor="assinatura" className="text-sm cursor-pointer">Assinar digitalmente</Label>
                </div>
              </div>
              {assinaturaDigital && evolucao.crm && (
                <div className="p-3 rounded-lg border-2 border-primary/20 bg-primary/5">
                  <p className="text-xs text-muted-foreground">Assinado por</p>
                  <p className="font-semibold text-sm">{profile?.nome}</p>
                  <p className="text-xs text-muted-foreground">{evolucao.crm}</p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Prescrição */}
          <TabsContent value="prescricao" className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Prescrições</h4>
              <Button variant="outline" size="sm" onClick={addPrescricao}>
                <Plus className="w-4 h-4 mr-1" /> Adicionar
              </Button>
            </div>

            {prescricoes.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma prescrição adicionada.</p>
            )}

            {prescricoes.map((p, idx) => (
              <div key={idx} className="border rounded-lg p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">#{idx + 1}</Badge>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removePrescricao(idx)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Tipo</Label>
                    <Select value={p.tipo} onValueChange={v => updatePrescricao(idx, 'tipo', v)}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="medicamento">Medicamento</SelectItem>
                        <SelectItem value="exame">Exame</SelectItem>
                        <SelectItem value="procedimento">Procedimento</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Quantidade</Label>
                    <Input className="mt-1" value={p.quantidade} onChange={e => updatePrescricao(idx, 'quantidade', e.target.value)} />
                  </div>
                </div>
                <div>
                  <Label>Descrição</Label>
                  <Input className="mt-1" value={p.descricao} onChange={e => updatePrescricao(idx, 'descricao', e.target.value)} placeholder="Nome do medicamento/exame..." />
                </div>
                <div>
                  <Label>Posologia</Label>
                  <Input className="mt-1" value={p.posologia} onChange={e => updatePrescricao(idx, 'posologia', e.target.value)} placeholder="Ex: 1 comprimido a cada 8h" />
                </div>
              </div>
            ))}
          </TabsContent>
        </Tabs>

        <div className="pt-4 border-t">
          <Button onClick={handleSubmit} disabled={loading} className="w-full">
            {loading ? 'Finalizando...' : 'Finalizar Consulta e Assinar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
