import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { EvolucaoClinica, Prescricao, Triagem, STATUS_CONFIG } from './types';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { FileSignature, Pill, Stethoscope, Heart } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pacienteId: string | null;
  pacienteNome: string;
}

interface AtendimentoHistorico {
  id: string;
  data_atendimento: string;
  tipo: string;
  status: string;
  evolucoes: EvolucaoClinica[];
  prescricoes: Prescricao[];
  triagem: Triagem | null;
}

export function HistoricoPacienteDialog({ open, onOpenChange, pacienteId, pacienteNome }: Props) {
  const [historico, setHistorico] = useState<AtendimentoHistorico[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !pacienteId) return;
    loadHistorico();
  }, [open, pacienteId]);

  const loadHistorico = async () => {
    if (!pacienteId) return;
    setLoading(true);

    const { data: atendimentos } = await supabase
      .from('atendimentos' as any)
      .select('id, data_atendimento, tipo, status')
      .eq('paciente_id', pacienteId)
      .order('data_atendimento', { ascending: false })
      .limit(50) as any;

    if (!atendimentos?.length) {
      setHistorico([]);
      setLoading(false);
      return;
    }

    const ids = atendimentos.map((a: any) => a.id);

    const [evolRes, prescRes, triaRes] = await Promise.all([
      supabase.from('evolucoes_clinicas' as any).select('*').in('atendimento_id', ids).order('created_at', { ascending: false }) as any,
      supabase.from('prescricoes' as any).select('*').in('atendimento_id', ids).order('created_at', { ascending: true }) as any,
      supabase.from('triagens' as any).select('*').in('atendimento_id', ids).order('created_at', { ascending: false }) as any,
    ]);

    const result = atendimentos.map((a: any) => ({
      ...a,
      evolucoes: (evolRes.data ?? []).filter((e: any) => e.atendimento_id === a.id),
      prescricoes: (prescRes.data ?? []).filter((p: any) => p.atendimento_id === a.id),
      triagem: (triaRes.data ?? []).find((t: any) => t.atendimento_id === a.id) || null,
    }));

    setHistorico(result);
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Histórico — {pacienteNome}</DialogTitle>
        </DialogHeader>

        {loading && <p className="text-sm text-muted-foreground text-center py-8">Carregando...</p>}

        {!loading && historico.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhum atendimento encontrado.</p>
        )}

        <div className="space-y-4">
          {historico.map(h => {
            const statusConf = STATUS_CONFIG[h.status] ?? { label: h.status, color: 'bg-muted' };
            return (
              <div key={h.id} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-primary" />
                    <span className="font-semibold text-sm">
                      {format(new Date(h.data_atendimento), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                    </span>
                    <Badge variant="outline" className="capitalize">{h.tipo}</Badge>
                  </div>
                  <Badge className={statusConf.color}>{statusConf.label}</Badge>
                </div>

                {/* Triagem */}
                {h.triagem && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    {h.triagem.pressao_arterial && <span className="flex items-center gap-1 bg-muted px-2 py-1 rounded"><Heart className="w-3 h-3 text-red-500" /> PA: {h.triagem.pressao_arterial}</span>}
                    {h.triagem.temperatura && <span className="bg-muted px-2 py-1 rounded">Temp: {h.triagem.temperatura}°C</span>}
                    {h.triagem.peso && <span className="bg-muted px-2 py-1 rounded">Peso: {h.triagem.peso}kg</span>}
                    {h.triagem.queixa_principal && <span className="bg-muted px-2 py-1 rounded">Queixa: {h.triagem.queixa_principal}</span>}
                  </div>
                )}

                {/* Evoluções */}
                {h.evolucoes.map(ev => (
                  <div key={ev.id} className="bg-muted/50 rounded-lg p-3 space-y-2">
                    {ev.hipotese_diagnostica && (
                      <div><span className="text-xs font-semibold text-muted-foreground">Diagnóstico:</span> <span className="text-sm">{ev.hipotese_diagnostica} {ev.cid10 && <Badge variant="outline" className="ml-1 text-xs">{ev.cid10}</Badge>}</span></div>
                    )}
                    {ev.anamnese && <div><span className="text-xs font-semibold text-muted-foreground">Anamnese:</span> <p className="text-sm mt-0.5">{ev.anamnese}</p></div>}
                    {ev.conduta && <div><span className="text-xs font-semibold text-muted-foreground">Conduta:</span> <p className="text-sm mt-0.5">{ev.conduta}</p></div>}
                    {ev.assinatura_digital && ev.profissional_nome && (
                      <div className="flex items-center gap-2 pt-1 border-t text-xs text-muted-foreground">
                        <FileSignature className="w-3 h-3" />
                        <span>Assinado por {ev.profissional_nome} — {ev.profissional_crm}</span>
                      </div>
                    )}
                  </div>
                ))}

                {/* Prescrições */}
                {h.prescricoes.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1"><Pill className="w-3 h-3" /> Prescrições</p>
                    {h.prescricoes.map(pr => (
                      <div key={pr.id} className="text-sm flex gap-2">
                        <Badge variant="outline" className="text-xs capitalize">{pr.tipo}</Badge>
                        <span>{pr.descricao}</span>
                        {pr.posologia && <span className="text-muted-foreground">— {pr.posologia}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
