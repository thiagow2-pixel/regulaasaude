import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { Search } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

export function NovoAtendimentoDialog({ open, onOpenChange, onCreated }: Props) {
  const { profile } = useAuth();
  const [busca, setBusca] = useState('');
  const [pacientes, setPacientes] = useState<any[]>([]);
  const [pacienteId, setPacienteId] = useState('');
  const [postos, setPostos] = useState<any[]>([]);
  const [postoId, setPostoId] = useState('');
  const [tipo, setTipo] = useState('consulta');
  const [observacoes, setObservacoes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !profile?.municipio_id) return;
    supabase.from('postos_saude').select('id, nome').eq('municipio_id', profile.municipio_id).eq('ativo', true)
      .then(({ data }) => setPostos(data ?? []));
  }, [open, profile?.municipio_id]);

  const buscarPacientes = async () => {
    if (busca.length < 2) return;
    const { data } = await supabase
      .from('pacientes')
      .select('id, nome, cpf, cns')
      .or(`nome.ilike.%${busca}%,cpf.ilike.%${busca}%,cns.ilike.%${busca}%`)
      .limit(10);
    setPacientes(data ?? []);
  };

  const handleSubmit = async () => {
    if (!pacienteId || !profile?.municipio_id) {
      toast({ title: 'Selecione um paciente', variant: 'destructive' });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from('atendimentos' as any).insert({
      municipio_id: profile.municipio_id,
      paciente_id: pacienteId,
      posto_id: postoId || null,
      tipo,
      observacoes: observacoes || null,
      status: 'aguardando_triagem',
    } as any);
    setLoading(false);
    if (error) {
      toast({ title: 'Erro ao criar atendimento', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Atendimento criado com sucesso!' });
    setPacienteId('');
    setBusca('');
    setObservacoes('');
    setPacientes([]);
    onOpenChange(false);
    onCreated();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo Atendimento</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Buscar Paciente</Label>
            <div className="flex gap-2 mt-1">
              <Input
                placeholder="Nome, CPF ou CNS..."
                value={busca}
                onChange={e => setBusca(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && buscarPacientes()}
              />
              <Button variant="outline" size="icon" onClick={buscarPacientes}>
                <Search className="w-4 h-4" />
              </Button>
            </div>
            {pacientes.length > 0 && (
              <div className="mt-2 border rounded-lg max-h-40 overflow-y-auto">
                {pacientes.map(p => (
                  <button
                    key={p.id}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors ${pacienteId === p.id ? 'bg-primary/10 font-medium' : ''}`}
                    onClick={() => setPacienteId(p.id)}
                  >
                    <span className="font-medium">{p.nome}</span>
                    {p.cpf && <span className="text-muted-foreground ml-2">CPF: {p.cpf}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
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
            <div>
              <Label>Unidade</Label>
              <Select value={postoId} onValueChange={setPostoId}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {postos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Observações</Label>
            <Textarea className="mt-1" value={observacoes} onChange={e => setObservacoes(e.target.value)} rows={2} />
          </div>

          <Button onClick={handleSubmit} disabled={loading || !pacienteId} className="w-full">
            {loading ? 'Criando...' : 'Criar Atendimento'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
