import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  FileBarChart, Users, ClipboardList, ListOrdered, Syringe, Pill, Package,
  Download, FileText, Loader2, Calendar
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { fmtDate } from '@/lib/dateUtils';

type ReportKey = 'pacientes' | 'solicitacoes' | 'vacinas' | 'dispensacoes' | 'transferencias';

interface ReportDef {
  key: ReportKey;
  titulo: string;
  descricao: string;
  icon: any;
  color: string;
  bg: string;
  hasDateFilter: boolean;
}

const REPORTS: ReportDef[] = [
  { key: 'pacientes', titulo: 'Pacientes Ativos', descricao: 'Lista completa de pacientes cadastrados', icon: Users, color: 'text-primary', bg: 'bg-primary/10', hasDateFilter: false },
  { key: 'solicitacoes', titulo: 'Solicitações de Regulação', descricao: 'Solicitações com status, prioridade e procedimento', icon: ClipboardList, color: 'text-orange-500', bg: 'bg-orange-50', hasDateFilter: true },
  { key: 'vacinas', titulo: 'Aplicações de Vacinas', descricao: 'Histórico de vacinação por período', icon: Syringe, color: 'text-green-500', bg: 'bg-green-50', hasDateFilter: true },
  { key: 'dispensacoes', titulo: 'Dispensações Farmácia', descricao: 'Medicamentos dispensados por período', icon: Pill, color: 'text-purple-500', bg: 'bg-purple-50', hasDateFilter: true },
  { key: 'transferencias', titulo: 'Transferências', descricao: 'Transferências entre postos por status', icon: Package, color: 'text-yellow-600', bg: 'bg-yellow-50', hasDateFilter: true },
];

interface Resumo { pacientes: number; solicitacoes: number; vacinas: number; dispensacoes: number; transferencias: number; }

function downloadCSV(filename: string, headers: string[], rows: string[][]) {
  const bom = '\uFEFF';
  const csv = bom + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

async function downloadPDF(title: string, headers: string[], rows: string[][]) {
  const { default: jsPDF } = await import('jspdf');
  await import('jspdf-autotable');
  const doc = new jsPDF({ orientation: rows[0]?.length > 5 ? 'landscape' : 'portrait' });
  doc.setFontSize(16);
  doc.text(title, 14, 18);
  doc.setFontSize(9);
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 25);
  (doc as any).autoTable({
    head: [headers],
    body: rows,
    startY: 30,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [59, 130, 246], textColor: 255 },
  });
  doc.save(`${title.replace(/\s+/g, '_')}.pdf`);
}

export default function Relatorios() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [resumo, setResumo] = useState<Resumo>({ pacientes: 0, solicitacoes: 0, vacinas: 0, dispensacoes: 0, transferencias: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<ReportKey | null>(null);
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [previewData, setPreviewData] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const [pac, sol, vac, disp, trans] = await Promise.all([
        supabase.from('pacientes').select('id', { count: 'exact', head: true }).eq('ativo', true),
        supabase.from('solicitacoes').select('id', { count: 'exact', head: true }),
        supabase.from('aplicacoes_vacinacao').select('id', { count: 'exact', head: true }),
        supabase.from('dispensacoes').select('id', { count: 'exact', head: true }),
        supabase.from('transferencias').select('id', { count: 'exact', head: true }),
      ]);
      setResumo({
        pacientes: pac.count ?? 0, solicitacoes: sol.count ?? 0,
        vacinas: vac.count ?? 0, dispensacoes: disp.count ?? 0, transferencias: trans.count ?? 0,
      });
      setLoading(false);
    };
    fetch();
  }, []);

  const gerarRelatorio = async () => {
    if (!selectedReport) return;
    setGenerating(true);
    setPreviewData(null);

    try {
      let headers: string[] = [];
      let rows: string[][] = [];

      if (selectedReport === 'pacientes') {
        headers = ['Nome', 'CPF', 'CNS', 'Nascimento', 'Sexo', 'Telefone', 'Cidade', 'Bairro'];
        const { data } = await supabase.from('pacientes').select('nome, cpf, cns, data_nascimento, sexo, telefone, cidade, bairro')
          .eq('ativo', true).order('nome').limit(1000);
        rows = (data ?? []).map(p => [
          p.nome, p.cpf ?? '', p.cns ?? '', fmtDate(p.data_nascimento) ?? '', p.sexo ?? '',
          p.telefone ?? '', p.cidade ?? '', p.bairro ?? '',
        ]);
      } else if (selectedReport === 'solicitacoes') {
        headers = ['Protocolo', 'Paciente', 'Procedimento', 'Prioridade', 'Status', 'Data Solicitação', 'Agendamento'];
        let q = supabase.from('solicitacoes')
          .select('protocolo, prioridade, status, data_solicitacao, data_agendamento, pacientes(nome), procedimentos(descricao)')
          .order('data_solicitacao', { ascending: false }).limit(1000);
        if (dataInicio) q = q.gte('data_solicitacao', dataInicio);
        if (dataFim) q = q.lte('data_solicitacao', dataFim + 'T23:59:59');
        const { data } = await q;
        rows = (data ?? []).map((s: any) => [
          s.protocolo ?? '', s.pacientes?.nome ?? '', s.procedimentos?.descricao ?? '',
          s.prioridade, s.status, fmtDate(s.data_solicitacao) ?? '', fmtDate(s.data_agendamento) ?? '',
        ]);
      } else if (selectedReport === 'vacinas') {
        headers = ['Paciente', 'Vacina', 'Dose', 'Data Aplicação', 'Observações'];
        let q = supabase.from('aplicacoes_vacinacao')
          .select('dose, data_aplicacao, observacoes, pacientes(nome), vacinas(nome)')
          .order('data_aplicacao', { ascending: false }).limit(1000);
        if (dataInicio) q = q.gte('data_aplicacao', dataInicio);
        if (dataFim) q = q.lte('data_aplicacao', dataFim + 'T23:59:59');
        const { data } = await q;
        rows = (data ?? []).map((v: any) => [
          v.pacientes?.nome ?? '', v.vacinas?.nome ?? '', v.dose ?? '',
          fmtDate(v.data_aplicacao) ?? '', v.observacoes ?? '',
        ]);
      } else if (selectedReport === 'dispensacoes') {
        headers = ['Paciente', 'Medicamento', 'Quantidade', 'Data Dispensação', 'Observações'];
        let q = supabase.from('dispensacoes')
          .select('quantidade, data_dispensacao, observacoes, pacientes(nome), medicamentos(nome)')
          .order('data_dispensacao', { ascending: false }).limit(1000);
        if (dataInicio) q = q.gte('data_dispensacao', dataInicio);
        if (dataFim) q = q.lte('data_dispensacao', dataFim + 'T23:59:59');
        const { data } = await q;
        rows = (data ?? []).map((d: any) => [
          d.pacientes?.nome ?? '', d.medicamentos?.nome ?? '', String(d.quantidade),
          fmtDate(d.data_dispensacao) ?? '', d.observacoes ?? '',
        ]);
      } else if (selectedReport === 'transferencias') {
        headers = ['Paciente', 'Posto Origem', 'Posto Destino', 'Motivo', 'Status', 'Data'];
        let q = supabase.from('transferencias')
          .select('motivo, status, data_transferencia, pacientes(nome), posto_origem:postos_saude!transferencias_posto_origem_id_fkey(nome), posto_destino:postos_saude!transferencias_posto_destino_id_fkey(nome)')
          .order('data_transferencia', { ascending: false }).limit(1000);
        if (dataInicio) q = q.gte('data_transferencia', dataInicio);
        if (dataFim) q = q.lte('data_transferencia', dataFim + 'T23:59:59');
        const { data } = await q;
        rows = (data ?? []).map((t: any) => [
          t.pacientes?.nome ?? '', t.posto_origem?.nome ?? '', t.posto_destino?.nome ?? '',
          t.motivo ?? '', t.status ?? '', fmtDate(t.data_transferencia) ?? '',
        ]);
      }

      setPreviewData({ headers, rows });
    } catch (err) {
      toast({ title: 'Erro', description: 'Não foi possível gerar o relatório.', variant: 'destructive' });
    }
    setGenerating(false);
  };

  const report = REPORTS.find(r => r.key === selectedReport);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <FileBarChart className="w-6 h-6 text-primary" />Relatórios
        </h1>
        <p className="text-muted-foreground mt-1">Exporte dados consolidados em CSV ou PDF</p>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {REPORTS.map(r => {
          const Icon = r.icon;
          const val = resumo[r.key];
          return (
            <button
              key={r.key}
              onClick={() => { setSelectedReport(r.key); setPreviewData(null); }}
              className={`text-left rounded-xl border-2 p-4 transition-all ${
                selectedReport === r.key
                  ? 'border-primary bg-primary/5 shadow-md'
                  : 'border-border bg-card hover:border-primary/40'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <div className={`p-1.5 rounded-lg ${r.bg}`}><Icon className={`w-4 h-4 ${r.color}`} /></div>
                <span className={`text-xl font-bold ${r.color}`}>{loading ? '—' : val.toLocaleString('pt-BR')}</span>
              </div>
              <p className="text-xs font-semibold text-foreground">{r.titulo}</p>
            </button>
          );
        })}
      </div>

      {/* Filtros e ações */}
      {selectedReport && (
        <Card className="shadow-card border-border">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              {(() => { const Icon = report!.icon; return (
                <div className={`p-2 rounded-lg ${report!.bg}`}>
                  <Icon className={`w-5 h-5 ${report!.color}`} />
                </div>
              ); })()}
              <div className="flex-1 min-w-[200px]">
                <p className="font-semibold text-foreground">{report!.titulo}</p>
                <p className="text-xs text-muted-foreground">{report!.descricao}</p>
              </div>
            </div>

            {report!.hasDateFilter && (
              <div className="flex items-end gap-3 flex-wrap">
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1"><Calendar className="w-3 h-3" />Data Início</Label>
                  <Input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} className="w-40" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1"><Calendar className="w-3 h-3" />Data Fim</Label>
                  <Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} className="w-40" />
                </div>
              </div>
            )}

            <div className="flex gap-2 flex-wrap">
              <Button onClick={gerarRelatorio} disabled={generating} className="gap-2">
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileBarChart className="w-4 h-4" />}
                Gerar Relatório
              </Button>
              {previewData && previewData.rows.length > 0 && (
                <>
                  <Button variant="outline" onClick={() => downloadCSV(`${report!.titulo}.csv`, previewData.headers, previewData.rows)} className="gap-2">
                    <Download className="w-4 h-4" />CSV
                  </Button>
                  <Button variant="outline" onClick={() => downloadPDF(report!.titulo, previewData.headers, previewData.rows)} className="gap-2">
                    <FileText className="w-4 h-4" />PDF
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Preview */}
      {previewData && (
        <Card className="shadow-card border-border">
          <CardContent className="p-0">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">
                Pré-visualização · {previewData.rows.length} registro(s)
              </p>
            </div>
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    {previewData.headers.map(h => <TableHead key={h}>{h}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewData.rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={previewData.headers.length} className="text-center py-8 text-muted-foreground">
                        Nenhum registro encontrado para os filtros selecionados.
                      </TableCell>
                    </TableRow>
                  ) : previewData.rows.slice(0, 100).map((row, i) => (
                    <TableRow key={i} className="hover:bg-muted/30">
                      {row.map((cell, j) => (
                        <TableCell key={j} className="text-sm">{cell}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {previewData.rows.length > 100 && (
              <div className="px-5 py-2 border-t border-border">
                <p className="text-xs text-muted-foreground">Mostrando 100 de {previewData.rows.length} registros. Exporte para ver todos.</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
