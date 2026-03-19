import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { Atendimento } from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  atendimento: Atendimento | null;
  onSaved: () => void;
}

export function TriagemForm({ open, onOpenChange, atendimento, onSaved }: Props) {
  const { profile, user } = useAuth();
  const [form, setForm] = useState({
    pressao_arterial: '',
    temperatura: '',
    frequencia_cardiaca: '',
    saturacao: '',
    peso: '',
    altura: '',
    queixa_principal: '',
    observacoes: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!atendimento || !profile?.municipio_id) return;
    setLoading(true);

    // Insert triagem
    const { error: triagemError } = await supabase.from('triagens' as any).insert({
      atendimento_id: atendimento.id,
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

    if (triagemError) {
      toast({ title: 'Erro na triagem', description: triagemError.message, variant: 'destructive' });
      setLoading(false);
      return;
    }

    // Update status
    await supabase.from('atendimentos' as any).update({ status: 'aguardando_consulta' } as any).eq('id', atendimento.id);

    setLoading(false);
    toast({ title: 'Triagem registrada!' });
    setForm({ pressao_arterial: '', temperatura: '', frequencia_cardiaca: '', saturacao: '', peso: '', altura: '', queixa_principal: '', observacoes: '' });
    onOpenChange(false);
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Triagem — {atendimento?.pacientes?.nome}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Pressão Arterial</Label>
              <Input className="mt-1" placeholder="120/80" value={form.pressao_arterial} onChange={e => handleChange('pressao_arterial', e.target.value)} />
            </div>
            <div>
              <Label>Temperatura (°C)</Label>
              <Input className="mt-1" type="number" step="0.1" placeholder="36.5" value={form.temperatura} onChange={e => handleChange('temperatura', e.target.value)} />
            </div>
            <div>
              <Label>Freq. Cardíaca (bpm)</Label>
              <Input className="mt-1" type="number" placeholder="80" value={form.frequencia_cardiaca} onChange={e => handleChange('frequencia_cardiaca', e.target.value)} />
            </div>
            <div>
              <Label>Saturação (%)</Label>
              <Input className="mt-1" type="number" placeholder="98" value={form.saturacao} onChange={e => handleChange('saturacao', e.target.value)} />
            </div>
            <div>
              <Label>Peso (kg)</Label>
              <Input className="mt-1" type="number" step="0.01" placeholder="70.00" value={form.peso} onChange={e => handleChange('peso', e.target.value)} />
            </div>
            <div>
              <Label>Altura (m)</Label>
              <Input className="mt-1" type="number" step="0.01" placeholder="1.70" value={form.altura} onChange={e => handleChange('altura', e.target.value)} />
            </div>
          </div>

          <div>
            <Label>Queixa Principal</Label>
            <Textarea className="mt-1" rows={2} value={form.queixa_principal} onChange={e => handleChange('queixa_principal', e.target.value)} />
          </div>

          <div>
            <Label>Observações</Label>
            <Textarea className="mt-1" rows={2} value={form.observacoes} onChange={e => handleChange('observacoes', e.target.value)} />
          </div>

          <Button onClick={handleSubmit} disabled={loading} className="w-full">
            {loading ? 'Salvando...' : 'Registrar Triagem'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
