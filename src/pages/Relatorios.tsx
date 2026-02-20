import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileBarChart, Users, ClipboardList, ListOrdered, Syringe, Pill, Package, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Resumo { pacientes: number; solicitacoes: number; fila: number; vacinas_aplicadas: number; dispensacoes: number; transferencias: number; }

export default function Relatorios() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [resumo, setResumo] = useState<Resumo>({ pacientes: 0, solicitacoes: 0, fila: 0, vacinas_aplicadas: 0, dispensacoes: 0, transferencias: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const [pac, sol, fila, vac, disp, trans] = await Promise.all([
        supabase.from('pacientes').select('id', { count: 'exact', head: true }).eq('ativo', true),
        supabase.from('solicitacoes').select('id', { count: 'exact', head: true }),
        supabase.from('fila_regulacao').select('id', { count: 'exact', head: true }),
        supabase.from('aplicacoes_vacinacao').select('id', { count: 'exact', head: true }),
        supabase.from('dispensacoes').select('id', { count: 'exact', head: true }),
        supabase.from('transferencias').select('id', { count: 'exact', head: true }),
      ]);
      setResumo({
        pacientes: pac.count ?? 0, solicitacoes: sol.count ?? 0, fila: fila.count ?? 0,
        vacinas_aplicadas: vac.count ?? 0, dispensacoes: disp.count ?? 0, transferencias: trans.count ?? 0,
      });
      setLoading(false);
    };
    fetch();
  }, []);

  const relatorios = [
    { titulo: 'Pacientes Ativos', descricao: 'Lista completa de pacientes cadastrados e ativos', icon: Users, valor: resumo.pacientes, color: 'text-primary', bg: 'bg-primary/10' },
    { titulo: 'Solicitações de Regulação', descricao: 'Todas as solicitações com status e prioridade', icon: ClipboardList, valor: resumo.solicitacoes, color: 'text-orange-500', bg: 'bg-orange-50' },
    { titulo: 'Fila de Regulação', descricao: 'Pacientes na fila por prioridade e tempo de espera', icon: ListOrdered, valor: resumo.fila, color: 'text-blue-500', bg: 'bg-blue-50' },
    { titulo: 'Aplicações de Vacinas', descricao: 'Histórico de vacinação por campanha e período', icon: Syringe, valor: resumo.vacinas_aplicadas, color: 'text-green-500', bg: 'bg-green-50' },
    { titulo: 'Dispensações Farmácia', descricao: 'Medicamentos dispensados por paciente e período', icon: Pill, valor: resumo.dispensacoes, color: 'text-purple-500', bg: 'bg-purple-50' },
    { titulo: 'Transferências', descricao: 'Transferências entre postos por status', icon: Package, valor: resumo.transferencias, color: 'text-yellow-600', bg: 'bg-yellow-50' },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><FileBarChart className="w-6 h-6 text-primary" />Relatórios</h1>
          <p className="text-muted-foreground mt-1">Visão consolidada dos dados do município</p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {relatorios.map(r => {
          const Icon = r.icon;
          return (
            <Card key={r.titulo} className="shadow-card border-border hover:shadow-panel transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className={`p-2.5 rounded-xl ${r.bg}`}><Icon className={`w-5 h-5 ${r.color}`} /></div>
                  <span className={`text-3xl font-bold ${r.color}`}>{loading ? '—' : r.valor.toLocaleString('pt-BR')}</span>
                </div>
                <p className="font-semibold text-sm text-foreground">{r.titulo}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{r.descricao}</p>
                <Button variant="outline" size="sm" className="mt-3 w-full gap-2 text-xs" onClick={() => toast({ title: 'Exportação em breve', description: 'A exportação PDF/Excel será implementada em breve.' })}>
                  <Download className="w-3.5 h-3.5" />Exportar Relatório
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="shadow-card border-border bg-primary/5 border-primary/20">
        <CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-primary/10"><FileBarChart className="w-6 h-6 text-primary" /></div>
          <div>
            <p className="font-semibold text-foreground">Exportação PDF e Excel</p>
            <p className="text-sm text-muted-foreground mt-0.5">A geração de relatórios em PDF e Excel estará disponível em breve. Os dados já estão sendo coletados e consolidados.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
