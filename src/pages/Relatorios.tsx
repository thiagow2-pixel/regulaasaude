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
  FileBarChart, Users, ClipboardList, Syringe, Pill, Package,
  Download, FileText, Loader2, Calendar, Bus
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { fmtDate } from '@/lib/dateUtils';
import { useQuery } from '@tanstack/react-query';

type ReportKey = 'pacientes' | 'solicitacoes' | 'vacinas' | 'dispensacoes' | 'transferencias' | 'viagens';

interface ReportDef {
  key: ReportKey;
  titulo: string;
  descricao: string;
  icon: any;
  color: string;
  bg: string;
  hasDateFilter: boolean;
  modulos: string[]; // módulos do sistema que liberam este relatório
}

const REPORTS: ReportDef[] = [
  { key: 'pacientes', titulo: 'Pacientes Ativos', descricao: 'Lista completa de pacientes cadastrados', icon: Users, color: 'text-primary', bg: 'bg-primary/10', hasDateFilter: false, modulos: ['pacientes'] },
  { key: 'solicitacoes', titulo: 'Solicitações de Regulação', descricao: 'Solicitações com status, prioridade e procedimento', icon: ClipboardList, color: 'text-orange-500', bg: 'bg-orange-50', hasDateFilter: true, modulos: ['solicitacoes', 'fila_regulacao'] },
  { key: 'viagens', titulo: 'Viagens', descricao: 'Viagens completas ou resumo por cidade destino', icon: Bus, color: 'text-blue-500', bg: 'bg-blue-50', hasDateFilter: true, modulos: ['viagens', 'transporte', 'solicitacao_viagem', 'programacao_viagem'] },
  { key: 'vacinas', titulo: 'Aplicações de Vacinas', descricao: 'Histórico de vacinação por período', icon: Syringe, color: 'text-green-500', bg: 'bg-green-50', hasDateFilter: true, modulos: ['vacinacao'] },
  { key: 'dispensacoes', titulo: 'Dispensações Farmácia', descricao: 'Medicamentos dispensados por período', icon: Pill, color: 'text-purple-500', bg: 'bg-purple-50', hasDateFilter: true, modulos: ['farmacia'] },
  { key: 'transferencias', titulo: 'Transferências', descricao: 'Transferências entre postos por status', icon: Package, color: 'text-yellow-600', bg: 'bg-yellow-50', hasDateFilter: true, modulos: ['transferencias'] },
];

interface CabecalhoConfig {
  nome_prefeitura?: string | null;
  endereco?: string | null;
  telefone?: string | null;
  email?: string | null;
  cnpj?: string | null;
  logo_url?: string | null;
  info_adicional?: string | null;
}

function buildFilterText(filters: Record<string, string>) {
  const labels: Record<string, string> = {
    status: 'Status', prioridade: 'Prioridade', retorno: 'Retorno',
    faixa_etaria: 'Faixa Etária', data_inicio: 'Data Início', data_fim: 'Data Fim',
  };
  const parts = Object.entries(filters)
    .filter(([, v]) => v && v !== 'todos')
    .map(([k, v]) => `${labels[k] || k}: ${v}`);
  return parts.length > 0 ? parts.join(' | ') : '';
}

function downloadCSV(filename: string, headers: string[], rows: string[][], cabecalho?: CabecalhoConfig | null, userName?: string, filterText?: string) {
  const bom = '\uFEFF';
  const metaLines: string[] = [];
  if (cabecalho?.nome_prefeitura) metaLines.push(cabecalho.nome_prefeitura);
  if (cabecalho?.endereco) metaLines.push(cabecalho.endereco);
  if (cabecalho?.cnpj) metaLines.push(`CNPJ: ${cabecalho.cnpj}`);
  if (cabecalho?.telefone) metaLines.push(`Tel: ${cabecalho.telefone}`);
  if (cabecalho?.email) metaLines.push(`Email: ${cabecalho.email}`);
  if (cabecalho?.info_adicional) metaLines.push(cabecalho.info_adicional);
  metaLines.push('');
  metaLines.push(`Relatório: ${filename.replace('.csv', '')}`);
  metaLines.push(`Gerado por: ${userName ?? 'Usuário'} em ${new Date().toLocaleString('pt-BR')}`);
  if (filterText) metaLines.push(`Filtros: ${filterText}`);
  metaLines.push('');

  const csvContent = [
    ...metaLines.map(l => `"${l}"`),
    headers.join(';'),
    ...rows.map(r => r.map(c => `"${(c ?? '').replace(/"/g, '""')}"`).join(';')),
  ].join('\n');
  const csv = bom + csvContent;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function downloadPDF(title: string, headers: string[], rows: string[][], cabecalho?: CabecalhoConfig | null, userName?: string, filterText?: string) {
  try {
    const { jsPDF } = await import('jspdf');
    const autoTableModule = await import('jspdf-autotable');
    const doc = new jsPDF({ orientation: headers.length > 5 ? 'landscape' : 'portrait' });
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 12;

    // Logo
    if (cabecalho?.logo_url) {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject();
          img.src = cabecalho.logo_url!;
        });
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const imgData = canvas.toDataURL('image/png');
        const logoH = 18;
        const logoW = (img.width / img.height) * logoH;
        doc.addImage(imgData, 'PNG', 14, y, logoW, logoH);
        y += logoH + 3;
      } catch { /* logo não carregou, continua sem */ }
    }

    // Dados da prefeitura
    if (cabecalho?.nome_prefeitura) {
      doc.setFontSize(13);
      doc.setFont(undefined as any, 'bold');
      doc.text(cabecalho.nome_prefeitura, pageWidth / 2, y, { align: 'center' });
      y += 5;
    }
    doc.setFont(undefined as any, 'normal');
    doc.setFontSize(8);
    const infoLines: string[] = [];
    if (cabecalho?.endereco) infoLines.push(cabecalho.endereco);
    const contactParts: string[] = [];
    if (cabecalho?.cnpj) contactParts.push(`CNPJ: ${cabecalho.cnpj}`);
    if (cabecalho?.telefone) contactParts.push(`Tel: ${cabecalho.telefone}`);
    if (cabecalho?.email) contactParts.push(cabecalho.email);
    if (contactParts.length) infoLines.push(contactParts.join(' · '));
    if (cabecalho?.info_adicional) infoLines.push(cabecalho.info_adicional);
    for (const line of infoLines) {
      doc.text(line, pageWidth / 2, y, { align: 'center' });
      y += 4;
    }

    // Linha separadora
    y += 2;
    doc.setDrawColor(59, 130, 246);
    doc.setLineWidth(0.5);
    doc.line(14, y, pageWidth - 14, y);
    y += 5;

    // Título do relatório
    doc.setFontSize(14);
    doc.setFont(undefined as any, 'bold');
    doc.text(title, pageWidth / 2, y, { align: 'center' });
    y += 5;

    // Gerado por
    doc.setFontSize(8);
    doc.setFont(undefined as any, 'normal');
    doc.text(`Gerado por: ${userName ?? 'Usuário'} · ${new Date().toLocaleString('pt-BR')}`, pageWidth / 2, y, { align: 'center' });
    y += 4;

    // Filtros aplicados
    if (filterText) {
      doc.text(`Filtros: ${filterText}`, pageWidth / 2, y, { align: 'center' });
      y += 4;
    }
    y += 2;

    // Tabela
    const autoTableFn = typeof (doc as any).autoTable === 'function'
      ? (opts: any) => (doc as any).autoTable(opts)
      : autoTableModule.default
        ? (opts: any) => autoTableModule.default(doc, opts)
        : null;

    if (autoTableFn) {
      autoTableFn({
        head: [headers],
        body: rows,
        startY: y,
        styles: { fontSize: 7, cellPadding: 2 },
        headStyles: { fillColor: [59, 130, 246], textColor: 255 },
        margin: { left: 10, right: 10 },
      });
    }

    doc.save(`${title.replace(/\s+/g, '_')}.pdf`);
  } catch (err) {
    console.error('Erro ao gerar PDF:', err);
    alert('Erro ao gerar PDF. Tente novamente.');
  }
}

export default function Relatorios() {
  const { profile, isAdmin, isEnfermeiro, user } = useAuth();
  const { toast } = useToast();
  const [selectedReport, setSelectedReport] = useState<ReportKey | null>(null);
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [previewData, setPreviewData] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [generating, setGenerating] = useState(false);
  // Filtros específicos de solicitações
  const [filtroStatus, setFiltroStatus] = useState<string>('todos');
  const [filtroPrioridade, setFiltroPrioridade] = useState<string>('todos');
  const [filtroRetorno, setFiltroRetorno] = useState<string>('todos');
  const [filtroIdade, setFiltroIdade] = useState<string>('todos');
  // Filtros de Viagens
  const [viagensModo, setViagensModo] = useState<'completo' | 'resumido'>('completo');
  const [periodoTipo, setPeriodoTipo] = useState<'intervalo' | 'dia' | 'mes' | 'ano'>('intervalo');
  const [periodoValor, setPeriodoValor] = useState<string>('');

  // Aplica período rápido a dataInicio/dataFim
  useEffect(() => {
    if (periodoTipo === 'intervalo' || !periodoValor) return;
    if (periodoTipo === 'dia') {
      setDataInicio(periodoValor);
      setDataFim(periodoValor);
    } else if (periodoTipo === 'mes') {
      // periodoValor = YYYY-MM
      const [y, m] = periodoValor.split('-').map(Number);
      const last = new Date(y, m, 0).getDate();
      setDataInicio(`${periodoValor}-01`);
      setDataFim(`${periodoValor}-${String(last).padStart(2, '0')}`);
    } else if (periodoTipo === 'ano') {
      setDataInicio(`${periodoValor}-01-01`);
      setDataFim(`${periodoValor}-12-31`);
    }
  }, [periodoTipo, periodoValor]);

  // Buscar permissões do usuário
  const { data: modulosPermitidos } = useQuery({
    queryKey: ['permissoes-relatorios', user?.id],
    queryFn: async () => {
      if (!user) return null;
      if (isAdmin) return [] as string[]; // admin vê tudo
      const { data } = await supabase
        .from('permissoes_usuario')
        .select('modulos')
        .eq('user_id', user.id)
        .maybeSingle();
      return data?.modulos ?? [];
    },
    enabled: !!user,
  });

  // Buscar postos para nomes
  const { data: postos } = useQuery({
    queryKey: ['postos-nomes'],
    queryFn: async () => {
      const { data } = await supabase.from('postos_saude').select('id, nome');
      return new Map((data ?? []).map(p => [p.id, p.nome]));
    },
  });

  // Buscar config de cabeçalho
  const { data: cabecalho } = useQuery({
    queryKey: ['config-cabecalho'],
    queryFn: async () => {
      const { data } = await supabase.from('config_cabecalho').select('*').maybeSingle();
      return data as CabecalhoConfig | null;
    },
  });

  const isReportAllowed = (r: ReportDef) => {
    if (isAdmin) return true;
    if (modulosPermitidos === null || modulosPermitidos === undefined) return false;
    return r.modulos.some(m => modulosPermitidos.includes(m));
  };

  const allowedReports = REPORTS.filter(isReportAllowed);

  // Resumo de contagens
  const { data: resumo, isLoading: loadingResumo } = useQuery({
    queryKey: ['relatorio-resumo', allowedReports.map(r => r.key).join(',')],
    queryFn: async () => {
      const result: Record<ReportKey, number> = { pacientes: 0, solicitacoes: 0, vacinas: 0, dispensacoes: 0, transferencias: 0, viagens: 0 };
      const promises: (() => Promise<void>)[] = [];
      for (const r of allowedReports) {
        if (r.key === 'pacientes') promises.push(async () => { const res = await supabase.from('pacientes').select('id', { count: 'exact', head: true }).eq('ativo', true); result.pacientes = res.count ?? 0; });
        if (r.key === 'solicitacoes') promises.push(async () => { const res = await supabase.from('solicitacoes').select('id', { count: 'exact', head: true }); result.solicitacoes = res.count ?? 0; });
        if (r.key === 'viagens') promises.push(async () => { const res = await supabase.from('viagens').select('id', { count: 'exact', head: true }); result.viagens = res.count ?? 0; });
        if (r.key === 'vacinas') promises.push(async () => { const res = await supabase.from('aplicacoes_vacinacao').select('id', { count: 'exact', head: true }); result.vacinas = res.count ?? 0; });
        if (r.key === 'dispensacoes') promises.push(async () => { const res = await supabase.from('dispensacoes').select('id', { count: 'exact', head: true }); result.dispensacoes = res.count ?? 0; });
        if (r.key === 'transferencias') promises.push(async () => { const res = await supabase.from('transferencias').select('id', { count: 'exact', head: true }); result.transferencias = res.count ?? 0; });
      }
      await Promise.all(promises.map(fn => fn()));
      return result;
    },
    enabled: allowedReports.length > 0,
  });

  const getPostoNome = (id: string | null) => (id && postos?.get(id)) || '';

  const gerarRelatorio = async () => {
    if (!selectedReport) return;
    setGenerating(true);
    setPreviewData(null);

    try {
      let headers: string[] = [];
      let rows: string[][] = [];

      if (selectedReport === 'pacientes') {
        headers = ['Nome', 'CPF', 'CNS', 'Nascimento', 'Idade', 'Sexo', 'Telefone', 'Cidade', 'Bairro', 'Posto de Saúde'];
        const { data } = await supabase.from('pacientes')
          .select('nome, cpf, cns, data_nascimento, sexo, telefone, cidade, bairro, posto_id')
          .eq('ativo', true).order('nome').limit(1000);
        const calcIdadePac = (dn: string | null) => {
          if (!dn) return null;
          const hoje = new Date();
          const nasc = new Date(dn);
          let idade = hoje.getFullYear() - nasc.getFullYear();
          if (hoje.getMonth() < nasc.getMonth() || (hoje.getMonth() === nasc.getMonth() && hoje.getDate() < nasc.getDate())) idade--;
          return idade;
        };
        const faixaOkPac = (dn: string | null) => {
          if (filtroIdade === 'todos') return true;
          const idade = calcIdadePac(dn);
          if (idade === null) return false;
          if (filtroIdade === 'crianca') return idade <= 11;
          if (filtroIdade === 'jovem_adulto') return idade >= 12 && idade <= 59;
          if (filtroIdade === 'idoso') return idade >= 60;
          return true;
        };
        rows = (data ?? []).filter(p => faixaOkPac(p.data_nascimento)).map(p => {
          const idade = calcIdadePac(p.data_nascimento);
          return [
            p.nome, p.cpf ?? '', p.cns ?? '', fmtDate(p.data_nascimento) ?? '',
            idade !== null ? `${idade} anos` : '', p.sexo ?? '',
            p.telefone ?? '', p.cidade ?? '', p.bairro ?? '', getPostoNome(p.posto_id),
          ];
        });
      } else if (selectedReport === 'solicitacoes') {
        headers = ['Protocolo', 'Paciente', 'Idade', 'Procedimento', 'Prioridade', 'Status', 'Retorno', 'Data Solicitação', 'Agendamento', 'Posto Origem'];
        let q = supabase.from('solicitacoes')
          .select('protocolo, prioridade, status, retorno, data_solicitacao, data_agendamento, posto_origem_id, pacientes(nome, data_nascimento), procedimentos(descricao)')
          .order('data_solicitacao', { ascending: false }).limit(1000);
        if (dataInicio) q = q.gte('data_solicitacao', dataInicio);
        if (dataFim) q = q.lte('data_solicitacao', dataFim + 'T23:59:59');
        if (filtroStatus === 'na_fila') q = q.in('status', ['pendente', 'em_analise'] as any);
        else if (filtroStatus !== 'todos') q = q.eq('status', filtroStatus as any);
        if (filtroPrioridade !== 'todos') q = q.eq('prioridade', filtroPrioridade as any);
        if (filtroRetorno === 'sim') q = q.eq('retorno', true);
        else if (filtroRetorno === 'nao') q = q.eq('retorno', false);
        const { data } = await q;
        const calcIdade = (dn: string | null) => {
          if (!dn) return null;
          const hoje = new Date();
          const nasc = new Date(dn);
          let idade = hoje.getFullYear() - nasc.getFullYear();
          if (hoje.getMonth() < nasc.getMonth() || (hoje.getMonth() === nasc.getMonth() && hoje.getDate() < nasc.getDate())) idade--;
          return idade;
        };
        const faixaOk = (dn: string | null) => {
          if (filtroIdade === 'todos') return true;
          const idade = calcIdade(dn);
          if (idade === null) return filtroIdade === 'todos';
          if (filtroIdade === 'crianca') return idade <= 11;
          if (filtroIdade === 'jovem_adulto') return idade >= 12 && idade <= 59;
          if (filtroIdade === 'idoso') return idade >= 60;
          return true;
        };
        rows = (data ?? []).filter((s: any) => faixaOk(s.pacientes?.data_nascimento)).map((s: any) => {
          const idade = calcIdade(s.pacientes?.data_nascimento);
          return [
            s.protocolo ?? '', s.pacientes?.nome ?? '', idade !== null ? `${idade} anos` : '',
            s.procedimentos?.descricao ?? '',
            s.prioridade, s.status, s.retorno ? 'Sim' : 'Não',
            fmtDate(s.data_solicitacao) ?? '', fmtDate(s.data_agendamento) ?? '',
            getPostoNome(s.posto_origem_id),
          ];
        });
      } else if (selectedReport === 'vacinas') {
        headers = ['Paciente', 'Vacina', 'Dose', 'Data Aplicação', 'Posto', 'Observações'];
        let q = supabase.from('aplicacoes_vacinacao')
          .select('dose, data_aplicacao, observacoes, posto_id, pacientes(nome), vacinas(nome)')
          .order('data_aplicacao', { ascending: false }).limit(1000);
        if (dataInicio) q = q.gte('data_aplicacao', dataInicio);
        if (dataFim) q = q.lte('data_aplicacao', dataFim + 'T23:59:59');
        const { data } = await q;
        rows = (data ?? []).map((v: any) => [
          v.pacientes?.nome ?? '', v.vacinas?.nome ?? '', v.dose ?? '',
          fmtDate(v.data_aplicacao) ?? '', getPostoNome(v.posto_id), v.observacoes ?? '',
        ]);
      } else if (selectedReport === 'dispensacoes') {
        headers = ['Paciente', 'Medicamento', 'Quantidade', 'Data Dispensação', 'Posto', 'Observações'];
        let q = supabase.from('dispensacoes')
          .select('quantidade, data_dispensacao, observacoes, posto_id, pacientes(nome), medicamentos(nome)')
          .order('data_dispensacao', { ascending: false }).limit(1000);
        if (dataInicio) q = q.gte('data_dispensacao', dataInicio);
        if (dataFim) q = q.lte('data_dispensacao', dataFim + 'T23:59:59');
        const { data } = await q;
        rows = (data ?? []).map((d: any) => [
          d.pacientes?.nome ?? '', d.medicamentos?.nome ?? '', String(d.quantidade),
          fmtDate(d.data_dispensacao) ?? '', getPostoNome(d.posto_id), d.observacoes ?? '',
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
      } else if (selectedReport === 'viagens') {
        let q = supabase.from('viagens')
          .select('destino, cidade_destino, data_saida, data_retorno, status, motorista_nome, nome_paciente, acompanhante, tipo_veiculo, motivo, horario_consulta, local_embarque, telefone_paciente')
          .order('data_saida', { ascending: false }).limit(2000);
        if (dataInicio) q = q.gte('data_saida', dataInicio);
        if (dataFim) q = q.lte('data_saida', dataFim + 'T23:59:59');
        const { data } = await q;
        const list = data ?? [];
        if (viagensModo === 'resumido') {
          headers = ['Cidade Destino', 'Pacientes + Acompanhantes', 'Nº de Carros', 'Nº de Viagens (dias)'];
          const grupo = new Map<string, { dias: Set<string>; carros: Set<string>; pessoas: number }>();
          let totPessoas = 0;
          const diasGlobais = new Set<string>();
          const carrosGlobais = new Set<string>();
          for (const v of list as any[]) {
            const cidade = (v.cidade_destino || v.destino || 'Não informado').trim();
            const dia = (v.data_saida || '').slice(0, 10);
            const carro = (v.tipo_veiculo || '').trim().toLowerCase();
            const g = grupo.get(cidade) ?? { dias: new Set<string>(), carros: new Set<string>(), pessoas: 0 };
            if (dia) g.dias.add(dia);
            if (carro) g.carros.add(carro);
            if (dia) diasGlobais.add(`${cidade}|${dia}`);
            if (carro) carrosGlobais.add(carro);
            const pessoas = (v.nome_paciente ? 1 : 0) + (v.acompanhante && String(v.acompanhante).trim() ? 1 : 0);
            g.pessoas += pessoas;
            totPessoas += pessoas;
            grupo.set(cidade, g);
          }
          rows = Array.from(grupo.entries())
            .sort((a, b) => b[1].dias.size - a[1].dias.size)
            .map(([cidade, g]) => [cidade, String(g.pessoas), String(g.carros.size), String(g.dias.size)]);
          rows.push(['TOTAL', String(totPessoas), String(carrosGlobais.size), String(diasGlobais.size)]);
        } else {
          headers = ['Data Saída', 'Paciente', 'Acompanhante', 'Cidade Destino', 'Destino/Local', 'Horário', 'Motorista', 'Veículo', 'Motivo', 'Status'];
          rows = (list as any[]).map(v => [
            fmtDate(v.data_saida) ?? '',
            v.nome_paciente ?? '',
            v.acompanhante ?? '',
            v.cidade_destino ?? '',
            v.destino ?? '',
            v.horario_consulta ?? '',
            v.motorista_nome ?? '',
            v.tipo_veiculo ?? '',
            v.motivo ?? '',
            v.status ?? '',
          ]);
        }
      }

      setPreviewData({ headers, rows });
    } catch (err) {
      toast({ title: 'Erro', description: 'Não foi possível gerar o relatório.', variant: 'destructive' });
    }
    setGenerating(false);
  };

  const report = REPORTS.find(r => r.key === selectedReport);

  if (modulosPermitidos === undefined || modulosPermitidos === null && !isAdmin) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[40vh]">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <FileBarChart className="w-6 h-6 text-primary" />Relatórios
        </h1>
        <p className="text-muted-foreground mt-1">Exporte dados consolidados em CSV ou PDF</p>
        {isEnfermeiro && (
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <Users className="w-3 h-3" />Os dados são filtrados para o seu posto de saúde.
          </p>
        )}
      </div>

      {allowedReports.length === 0 ? (
        <Card className="shadow-card border-border">
          <CardContent className="p-8 text-center text-muted-foreground">
            <FileBarChart className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-semibold">Nenhum relatório disponível</p>
            <p className="text-sm mt-1">Você não tem permissão para acessar relatórios. Solicite ao administrador.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Resumo */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {allowedReports.map(r => {
              const Icon = r.icon;
              const val = resumo?.[r.key] ?? 0;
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
                    <span className={`text-xl font-bold ${r.color}`}>{loadingResumo ? '—' : val.toLocaleString('pt-BR')}</span>
                  </div>
                  <p className="text-xs font-semibold text-foreground">{r.titulo}</p>
                </button>
              );
            })}
          </div>

          {/* Filtros e ações */}
          {selectedReport && report && (
            <Card className="shadow-card border-border">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center gap-3 flex-wrap">
                  {(() => { const Icon = report.icon; return (
                    <div className={`p-2 rounded-lg ${report.bg}`}>
                      <Icon className={`w-5 h-5 ${report.color}`} />
                    </div>
                  ); })()}
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-semibold text-foreground">{report.titulo}</p>
                    <p className="text-xs text-muted-foreground">{report.descricao}</p>
                  </div>
                </div>

                {report.hasDateFilter && (
                  <div className="flex items-end gap-3 flex-wrap">
                    {selectedReport === 'viagens' && (
                      <>
                        <div className="space-y-1">
                          <Label className="text-xs">Buscar por</Label>
                          <Select value={periodoTipo} onValueChange={(v: any) => { setPeriodoTipo(v); setPeriodoValor(''); if (v !== 'intervalo') { setDataInicio(''); setDataFim(''); } }}>
                            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="intervalo">Intervalo</SelectItem>
                              <SelectItem value="dia">Dia</SelectItem>
                              <SelectItem value="mes">Mês</SelectItem>
                              <SelectItem value="ano">Ano</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {periodoTipo === 'dia' && (
                          <div className="space-y-1">
                            <Label className="text-xs">Dia</Label>
                            <Input type="date" value={periodoValor} onChange={e => setPeriodoValor(e.target.value)} className="w-40" />
                          </div>
                        )}
                        {periodoTipo === 'mes' && (
                          <div className="space-y-1">
                            <Label className="text-xs">Mês</Label>
                            <Input type="month" value={periodoValor} onChange={e => setPeriodoValor(e.target.value)} className="w-40" />
                          </div>
                        )}
                        {periodoTipo === 'ano' && (
                          <div className="space-y-1">
                            <Label className="text-xs">Ano</Label>
                            <Input type="number" min="2000" max="2100" placeholder="2026" value={periodoValor} onChange={e => setPeriodoValor(e.target.value)} className="w-32" />
                          </div>
                        )}
                      </>
                    )}
                    {(selectedReport !== 'viagens' || periodoTipo === 'intervalo') && (
                      <>
                        <div className="space-y-1">
                          <Label className="text-xs flex items-center gap-1"><Calendar className="w-3 h-3" />Data Início</Label>
                          <Input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} className="w-40" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs flex items-center gap-1"><Calendar className="w-3 h-3" />Data Fim</Label>
                          <Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} className="w-40" />
                        </div>
                      </>
                    )}
                    {selectedReport === 'viagens' && (
                      <div className="space-y-1">
                        <Label className="text-xs">Formato</Label>
                        <Select value={viagensModo} onValueChange={(v: any) => setViagensModo(v)}>
                          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="completo">Completo (todos os dados)</SelectItem>
                            <SelectItem value="resumido">Resumido por cidade</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                )}

                {/* Filtro de faixa etária para Pacientes */}
                {selectedReport === 'pacientes' && (
                  <div className="flex items-end gap-3 flex-wrap">
                    <div className="space-y-1">
                      <Label className="text-xs">Faixa Etária</Label>
                      <Select value={filtroIdade} onValueChange={setFiltroIdade}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todos">Todas</SelectItem>
                          <SelectItem value="crianca">Criança (0-11)</SelectItem>
                          <SelectItem value="jovem_adulto">Jovem/Adulto (12-59)</SelectItem>
                          <SelectItem value="idoso">Idoso (60+)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {/* Filtros específicos de Solicitações */}
                {selectedReport === 'solicitacoes' && (
                  <div className="flex items-end gap-3 flex-wrap">
                    <div className="space-y-1">
                      <Label className="text-xs">Status</Label>
                      <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todos">Todos</SelectItem>
                          <SelectItem value="na_fila">Na Fila (Pendente/Análise)</SelectItem>
                          <SelectItem value="agendada">Agendada</SelectItem>
                          <SelectItem value="realizada">Realizada</SelectItem>
                          <SelectItem value="cancelada">Cancelada</SelectItem>
                          <SelectItem value="negada">Negada</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Prioridade</Label>
                      <Select value={filtroPrioridade} onValueChange={setFiltroPrioridade}>
                        <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todos">Todas</SelectItem>
                          <SelectItem value="urgente">Urgente</SelectItem>
                          <SelectItem value="prioritario">Prioritário</SelectItem>
                          <SelectItem value="eletivo">Eletivo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Retorno</Label>
                      <Select value={filtroRetorno} onValueChange={setFiltroRetorno}>
                        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todos">Todos</SelectItem>
                          <SelectItem value="sim">Somente retornos</SelectItem>
                          <SelectItem value="nao">Somente novos</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Faixa Etária</Label>
                      <Select value={filtroIdade} onValueChange={setFiltroIdade}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todos">Todas</SelectItem>
                          <SelectItem value="crianca">Criança (0-11)</SelectItem>
                          <SelectItem value="jovem_adulto">Jovem/Adulto (12-59)</SelectItem>
                          <SelectItem value="idoso">Idoso (60+)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                <div className="flex gap-2 flex-wrap">
                  <Button onClick={gerarRelatorio} disabled={generating} className="gap-2">
                    {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileBarChart className="w-4 h-4" />}
                    Gerar Relatório
                  </Button>
                  {previewData && previewData.rows.length > 0 && (() => {
                    const activeFilters: Record<string, string> = {};
                    if (dataInicio) activeFilters.data_inicio = fmtDate(dataInicio);
                    if (dataFim) activeFilters.data_fim = fmtDate(dataFim);
                    if (selectedReport === 'solicitacoes') {
                      if (filtroStatus !== 'todos') activeFilters.status = filtroStatus === 'na_fila' ? 'Na Fila' : filtroStatus;
                      if (filtroPrioridade !== 'todos') activeFilters.prioridade = filtroPrioridade;
                      if (filtroRetorno !== 'todos') activeFilters.retorno = filtroRetorno === 'sim' ? 'Retornos' : 'Novos';
                    }
                    if (filtroIdade !== 'todos') {
                      const faixaLabels: Record<string, string> = { crianca: 'Criança (0-11)', jovem_adulto: 'Jovem/Adulto (12-59)', idoso: 'Idoso (60+)' };
                      activeFilters.faixa_etaria = faixaLabels[filtroIdade] || filtroIdade;
                    }
                    const ft = buildFilterText(activeFilters);
                    const userName = profile?.nome ?? 'Usuário';
                    return (
                      <>
                        <Button variant="outline" onClick={() => downloadCSV(`${report.titulo}.csv`, previewData.headers, previewData.rows, cabecalho, userName, ft)} className="gap-2">
                          <Download className="w-4 h-4" />CSV
                        </Button>
                        <Button variant="outline" onClick={() => downloadPDF(report.titulo, previewData.headers, previewData.rows, cabecalho, userName, ft)} className="gap-2">
                          <FileText className="w-4 h-4" />PDF
                        </Button>
                      </>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Preview */}
          {previewData && (
            <Card className="shadow-card border-border">
              <CardContent className="p-0">
                <div className="px-5 py-3 border-b border-border">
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
        </>
      )}
    </div>
  );
}
