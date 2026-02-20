import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Calendar, RefreshCw, Printer, Sun, Moon, Loader2 } from 'lucide-react';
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
}

export default function ProgramacaoViagem() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const printRef = useRef<HTMLDivElement>(null);

  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoViagem[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataSelecionada, setDataSelecionada] = useState<string>(new Date().toISOString().slice(0, 10));

  const fetchSolicitacoes = async (data?: string) => {
    setLoading(true);
    const dia = data ?? dataSelecionada;
    const { data: rows } = await supabase
      .from('viagens')
      .select('id, nome_paciente, destino, cidade_destino, local_embarque, horario_consulta, data_saida')
      .gte('data_saida', `${dia}T00:00:00`)
      .lte('data_saida', `${dia}T23:59:59`)
      .order('horario_consulta', { ascending: true });
    setSolicitacoes((rows ?? []) as SolicitacaoViagem[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchSolicitacoes(dataSelecionada);
  }, []);

  const handleDataChange = (v: string) => {
    setDataSelecionada(v);
    fetchSolicitacoes(v);
  };

  const manha = solicitacoes.filter(s => (s.horario_consulta ?? '00:00') < '12:00');
  const tarde = solicitacoes.filter(s => (s.horario_consulta ?? '00:00') >= '12:00');

  const dataBR = (iso: string) => {
    try { return format(parseISO(iso), "dd/MM/yyyy", { locale: ptBR }); } catch { return iso; }
  };

  const municipioNome = (profile as any)?.municipio?.nome ?? '';

  const TabelaViagens = ({ items, empty }: { items: SolicitacaoViagem[]; empty: string }) => (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/40 print:bg-gray-100">
          <TableHead className="print:text-black">Paciente</TableHead>
          <TableHead className="print:text-black">Local de Embarque</TableHead>
          <TableHead className="print:text-black">Destino / Hospital</TableHead>
          <TableHead className="print:text-black">Cidade</TableHead>
          <TableHead className="text-center print:text-black">Horário Consulta</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.length === 0 ? (
          <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground text-sm print:text-black">
            {empty}
          </TableCell></TableRow>
        ) : items.map(s => (
          <TableRow key={s.id} className="hover:bg-muted/30 print:hover:bg-transparent">
            <TableCell className="font-medium print:text-black">{s.nome_paciente ?? '—'}</TableCell>
            <TableCell className="text-sm print:text-black">{s.local_embarque ?? '—'}</TableCell>
            <TableCell className="text-sm print:text-black">{s.destino}</TableCell>
            <TableCell className="text-sm print:text-black">{s.cidade_destino ?? '—'}</TableCell>
            <TableCell className="text-center font-bold print:text-black">{s.horario_consulta ?? '—'}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2 print:hidden">
            <Calendar className="w-6 h-6 text-primary" />Programação de Viagem
          </h1>
          <p className="text-muted-foreground mt-1 print:hidden">Visualize e imprima a programação diária de transporte</p>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap print:hidden">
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
        <Button onClick={() => window.print()} className="gap-2 ml-auto">
          <Printer className="w-4 h-4" />Imprimir PDF
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 print:hidden">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div ref={printRef} id="area-impressao" className="space-y-6">
          {/* Cabeçalho de impressão */}
          <div className="hidden print:block text-center border-b pb-3 mb-4">
            <h1 className="text-xl font-bold uppercase">Programação de Viagens</h1>
            {municipioNome && <p className="text-sm font-semibold">{municipioNome}</p>}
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
              <TabelaViagens items={manha} empty="Nenhuma viagem no período da manhã." />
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
              <TabelaViagens items={tarde} empty="Nenhuma viagem no período da tarde." />
            </CardContent>
          </Card>

          {/* Rodapé de impressão */}
          <div className="hidden print:block text-center text-xs text-gray-500 border-t pt-2 mt-4">
            <p>Impresso em {format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })} — RegulaSaúde</p>
          </div>
        </div>
      )}
    </div>
  );
}
