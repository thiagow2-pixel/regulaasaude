import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Calendar, RefreshCw, Printer, Sun, Moon, Loader2, Download, Info } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface SolicitacaoViagem {
  id: string;
  nome_paciente: string | null;
  acompanhante: string | null;
  destino: string;
  cidade_destino: string | null;
  local_embarque: string | null;
  horario_consulta: string | null;
  data_saida: string | null;
  sia_exportado: boolean | null;
  sia_cns_paciente: string | null;
  sia_cns_acompanhante: string | null;
  sia_cid10: string | null;
  sia_procedimento: string | null;
  telefone_paciente: string | null;
  cpf_acompanhante: string | null;
}

export default function ProgramacaoViagem() {
  const { profile } = useAuth();
  const { toast } = useToast();

  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoViagem[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataSelecionada, setDataSelecionada] = useState<string>(new Date().toISOString().slice(0, 10));
  const [abaAtiva, setAbaAtiva] = useState<'programacao' | 'exportar-sia'>('programacao');
  const [cidadeFiltro, setCidadeFiltro] = useState<string>('todas');

  const fetchSolicitacoes = async (data?: string) => {
    setLoading(true);
    const dia = data ?? dataSelecionada;
    const { data: rows } = await supabase
      .from('viagens')
      .select('id, nome_paciente, acompanhante, destino, cidade_destino, local_embarque, horario_consulta, data_saida, sia_exportado, sia_cns_paciente, sia_cns_acompanhante, sia_cid10, sia_procedimento, telefone_paciente, cpf_acompanhante')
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
    setCidadeFiltro('todas');
    fetchSolicitacoes(v);
  };

  // Cidades únicas do dia para o filtro
  const cidadesUnicasFiltro = ['todas', ...Array.from(new Set(solicitacoes.map(s => s.cidade_destino ?? 'Sem cidade')))];

  // Solicitações filtradas pela cidade selecionada
  const solicitacoesFiltradas = cidadeFiltro === 'todas'
    ? solicitacoes
    : solicitacoes.filter(s => (s.cidade_destino ?? 'Sem cidade') === cidadeFiltro);

  const manha = solicitacoesFiltradas.filter(s => (s.horario_consulta ?? '00:00') < '12:00');
  const tarde = solicitacoesFiltradas.filter(s => (s.horario_consulta ?? '00:00') >= '12:00');

  const dataBR = (iso: string) => {
    try { return format(parseISO(iso), "dd/MM/yyyy", { locale: ptBR }); } catch { return iso; }
  };

  const municipioNome = (profile as any)?.municipio?.nome ?? '';

  // ─── Exportação SIA/BPA-I (estrutura preparada para futuro Transporta SUS) ───
  const gerarBPA = () => {
    const competencia = dataSelecionada.replace(/-/g, '').slice(0, 6); // AAAAMM
    const cnes = '0000000'; // TODO: pegar CNES do município nas configurações
    const linhas: string[] = [];

    // Cabeçalho BPA
    // Formato: 01 linha de cabeçalho (fixo) — a implementar com CNES real
    linhas.push(
      `#BPA#${competencia}${String(solicitacoes.length).padStart(6, '0')}${''.padEnd(6, ' ')}${'Transporta SUS'.padEnd(30, ' ')}${''.padEnd(6, ' ')}${'1'.padEnd(1, ' ')}##`
    );

    // Linhas de produção (BPA-I)
    solicitacoes.forEach((s, idx) => {
      const cns = (s.sia_cns_paciente ?? '').padEnd(15, ' ');
      const procedimento = (s.sia_procedimento ?? '0301100012').padEnd(10, ' '); // cód. transporte sanitário
      const cid10 = (s.sia_cid10 ?? 'Z753').padEnd(4, ' ');
      const qtd = s.acompanhante ? '2' : '1'; // 1 paciente + acompanhante se houver
      const seq = String(idx + 1).padStart(3, '0');

      // Estrutura BPA-I simplificada (será refinada na integração real)
      linhas.push(
        `02${cnes}${competencia}${seq}${procedimento}${cns}${cid10}${qtd.padStart(6, '0')}${(s.nome_paciente ?? '').slice(0, 30).padEnd(30, ' ')}`
      );
    });

    const conteudo = linhas.join('\r\n');
    const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BPA_${competencia}_transporte.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Arquivo BPA gerado!', description: 'Revise o arquivo antes de enviar ao SIA.' });
  };

  const TabelaViagens = ({ items, empty }: { items: SolicitacaoViagem[]; empty: string }) => (
    <Table>
      <TableHeader>
        <TableRow style={{ backgroundColor: '#f3f4f6' }}>
          <TableHead style={{ color: '#111' }}>Paciente</TableHead>
          <TableHead style={{ color: '#111' }}>Acompanhante</TableHead>
          <TableHead style={{ color: '#111' }}>Local de Embarque</TableHead>
          <TableHead style={{ color: '#111' }}>Destino / Hospital</TableHead>
          <TableHead className="text-center" style={{ color: '#111' }}>Horário</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.length === 0 ? (
          <TableRow><TableCell colSpan={5} className="text-center py-6 text-sm" style={{ color: '#555' }}>
            {empty}
          </TableCell></TableRow>
        ) : items.map(s => (
          <TableRow key={s.id}>
            <TableCell className="font-medium" style={{ color: '#111' }}>{s.nome_paciente ?? '—'}</TableCell>
            <TableCell className="text-sm" style={{ color: '#444' }}>{s.acompanhante ?? '—'}</TableCell>
            <TableCell className="text-sm" style={{ color: '#111' }}>{s.local_embarque ?? '—'}</TableCell>
            <TableCell className="text-sm" style={{ color: '#111' }}>{s.destino}</TableCell>
            <TableCell className="text-center font-bold" style={{ color: '#111' }}>{s.horario_consulta ?? '—'}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  // Agrupa solicitações por cidade destino
  const cidadesUnicas = Array.from(new Set(solicitacoes.map(s => s.cidade_destino ?? 'Sem cidade')));
  const porCidade = cidadesUnicas.map(cidade => ({
    cidade,
    items: solicitacoes.filter(s => (s.cidade_destino ?? 'Sem cidade') === cidade).sort((a, b) =>
      (a.horario_consulta ?? '').localeCompare(b.horario_consulta ?? '')
    ),
  }));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Calendar className="w-6 h-6 text-primary" />Programação de Viagem
          </h1>
          <p className="text-muted-foreground mt-1">Visualize, imprima e exporte a programação de transporte</p>
        </div>
      </div>

      {/* Abas */}
      <div className="flex gap-3 print:hidden">
        {([
          { id: 'programacao', label: 'Programação do Dia', icon: Calendar },
          { id: 'exportar-sia', label: 'Exportar SIA', icon: Download },
        ] as const).map(a => (
          <button
            key={a.id}
            onClick={() => setAbaAtiva(a.id)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 font-semibold text-sm transition-all ${
              abaAtiva === a.id
                ? 'bg-primary text-primary-foreground border-primary shadow-md'
                : 'bg-card text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
            }`}
          >
            <a.icon className="w-4 h-4" />{a.label}
            {a.id === 'exportar-sia' && (
              <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium ml-1">Beta</span>
            )}
          </button>
        ))}
      </div>

      {/* ─── ABA: PROGRAMAÇÃO ─── */}
      {abaAtiva === 'programacao' && (
        <>
          <div className="flex items-center gap-3 flex-wrap print:hidden">
            <Label className="text-sm font-medium">Data da programação:</Label>
            <Input type="date" value={dataSelecionada} onChange={e => handleDataChange(e.target.value)} className="w-44" />
            <Button variant="outline" size="sm" onClick={() => fetchSolicitacoes(dataSelecionada)} className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />Atualizar
            </Button>
            {/* Filtro por cidade */}
            {cidadesUnicasFiltro.length > 1 && (
              <div className="flex items-center gap-2">
                <Label className="text-sm font-medium">Cidade:</Label>
                <select
                  value={cidadeFiltro}
                  onChange={e => setCidadeFiltro(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {cidadesUnicasFiltro.map(c => (
                    <option key={c} value={c}>{c === 'todas' ? 'Todas as cidades' : c}</option>
                  ))}
                </select>
              </div>
            )}
            <Button onClick={() => window.print()} className="gap-2 ml-auto">
              <Printer className="w-4 h-4" />Imprimir PDF
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 print:hidden">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {/* Prévia na tela — tabela normal */}
              <div className="print:hidden space-y-6">
                {solicitacoes.length === 0 ? (
                  <Card className="shadow-card border-border">
                    <CardContent className="py-16 text-center text-muted-foreground">Nenhuma viagem para esta data.</CardContent>
                  </Card>
                ) : (
                  <>
                    <Card className="shadow-card border-border">
                      <CardHeader className="pb-2 bg-blue-50">
                        <CardTitle className="text-sm flex items-center gap-2 text-blue-700">
                          <Sun className="w-4 h-4" />PERÍODO DA MANHÃ — até 11:59
                          <span className="ml-auto text-xs font-normal text-muted-foreground">{manha.length} paciente(s)</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <TabelaViagens items={manha} empty="Nenhuma viagem no período da manhã." />
                      </CardContent>
                    </Card>
                    <Card className="shadow-card border-border">
                      <CardHeader className="pb-2 bg-orange-50">
                        <CardTitle className="text-sm flex items-center gap-2 text-orange-700">
                          <Moon className="w-4 h-4" />PERÍODO DA TARDE — a partir de 12:00
                          <span className="ml-auto text-xs font-normal text-muted-foreground">{tarde.length} paciente(s)</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <TabelaViagens items={tarde} empty="Nenhuma viagem no período da tarde." />
                      </CardContent>
                    </Card>
                  </>
                )}
              </div>

              {/* Área exclusiva de impressão — uma cidade por folha */}
              <div id="area-impressao" className="hidden print:block">
                {porCidade.length === 0 ? (
                  <p style={{ textAlign: 'center', color: '#555', marginTop: '40px' }}>Nenhuma viagem para esta data.</p>
                ) : porCidade.map((grupo, idx) => (
                  <div
                    key={grupo.cidade}
                    style={{
                      pageBreakBefore: idx === 0 ? 'auto' : 'always',
                      breakBefore: idx === 0 ? 'auto' : 'page',
                      paddingTop: idx === 0 ? 0 : '8mm',
                    }}
                  >
                    {/* Cabeçalho de cada folha */}
                    <div style={{ textAlign: 'center', borderBottom: '3px solid #1a56a0', paddingBottom: '10px', marginBottom: '14px' }}>
                      <h1 style={{ fontSize: '20px', fontWeight: 'bold', textTransform: 'uppercase', margin: '0 0 2px' }}>
                        Programação de Viagens
                      </h1>
                      {municipioNome && (
                        <p style={{ fontSize: '13px', fontWeight: '600', margin: '2px 0', color: '#444' }}>{municipioNome}</p>
                      )}
                      {/* Data em destaque */}
                      <div style={{
                        display: 'inline-block',
                        background: '#1a56a0',
                        color: '#fff',
                        borderRadius: '6px',
                        padding: '3px 16px',
                        fontSize: '14px',
                        fontWeight: 'bold',
                        margin: '6px 0',
                        letterSpacing: '0.5px',
                      }}>
                        {dataSelecionada ? dataBR(dataSelecionada + 'T00:00:00') : ''}
                      </div>
                      {/* Cidade em destaque */}
                      <div style={{
                        marginTop: '6px',
                        fontSize: '18px',
                        fontWeight: '800',
                        color: '#1a3a6e',
                        textTransform: 'uppercase',
                        letterSpacing: '1px',
                        borderTop: '1px solid #c7d8f0',
                        paddingTop: '6px',
                      }}>
                        📍 {grupo.cidade}
                      </div>
                      <p style={{ fontSize: '11px', color: '#666', margin: '3px 0 0' }}>
                        {grupo.items.length} passageiro(s)
                      </p>
                    </div>

                    {/* Tabela */}
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#e8eef6' }}>
                          {['Paciente', 'Telefone', 'Acompanhante / CPF', 'Horário', 'Destino / Hospital', 'Local de Embarque'].map(h => (
                            <th key={h} style={{ border: '1px solid #bbb', padding: '5px 7px', textAlign: 'left', fontWeight: 'bold', color: '#111' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {grupo.items.map((s, i) => (
                          <tr key={s.id} style={{ backgroundColor: i % 2 === 0 ? '#fff' : '#f9fafb' }}>
                             <td style={{ border: '1px solid #ddd', padding: '5px 7px', fontWeight: '600', color: '#111' }}>{s.nome_paciente ?? '—'}</td>
                             <td style={{ border: '1px solid #ddd', padding: '5px 7px', color: '#444' }}>{s.telefone_paciente ?? '—'}</td>
                             <td style={{ border: '1px solid #ddd', padding: '5px 7px', color: '#444' }}>
                               {s.acompanhante ?? '—'}
                               {s.cpf_acompanhante && (
                                 <span style={{ display: 'block', fontSize: '10px', color: '#666' }}>CPF: {s.cpf_acompanhante}</span>
                               )}
                             </td>
                             <td style={{ border: '1px solid #ddd', padding: '5px 7px', textAlign: 'center', fontWeight: 'bold', color: '#111' }}>{s.horario_consulta ?? '—'}</td>
                             <td style={{ border: '1px solid #ddd', padding: '5px 7px', color: '#111' }}>{s.destino}</td>
                             <td style={{ border: '1px solid #ddd', padding: '5px 7px', color: '#111' }}>{s.local_embarque ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Rodapé da folha — Assinatura */}
                    <div style={{ marginTop: '28px', borderTop: '2px solid #333', paddingTop: '12px', fontSize: '11px', color: '#333' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                        {/* Bloco de assinatura */}
                        <div style={{ flex: 1 }}>
                          <p style={{ margin: '0 0 4px', fontWeight: '600', fontSize: '11px', color: '#444' }}>Responsável pela emissão:</p>
                          <div style={{ borderBottom: '1px solid #333', width: '280px', marginBottom: '4px' }}></div>
                          <p style={{ margin: 0, fontWeight: 'bold', fontSize: '12px' }}>{(profile as any)?.nome ?? ''}</p>
                          <p style={{ margin: '1px 0 0', fontSize: '10px', color: '#666' }}>
                            Impresso em {format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                          </p>
                        </div>
                        {/* Logo / sistema */}
                        <div style={{ textAlign: 'right', fontSize: '10px', color: '#999' }}>
                          <p style={{ margin: 0, fontWeight: '600' }}>RegulaSaúde</p>
                          <p style={{ margin: 0 }}>Sistema de Regulação em Saúde</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* ─── ABA: EXPORTAR SIA ─── */}
      {abaAtiva === 'exportar-sia' && (
        <div className="space-y-4">
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="p-4 flex gap-3">
              <Info className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-800 space-y-1">
                <p className="font-semibold">Módulo em preparação — Transporta SUS / SIA</p>
                <p>
                  Esta seção gerará o arquivo <strong>BPA-I</strong> (Boletim de Produção Ambulatorial Individual)
                  no formato exigido pelo SIA/SUS para o registro do transporte sanitário.
                  Para a exportação completa, você precisará informar o <strong>CNES</strong> do estabelecimento e
                  os <strong>CNS</strong> dos pacientes (preenchíveis na solicitação).
                </p>
                <p className="text-xs opacity-70">
                  Procedimento de referência: <strong>0301100012</strong> — Transporte Sanitário para Atendimento de Urgência.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center gap-3">
            <Label className="text-sm font-medium">Mês de referência (competência):</Label>
            <Input type="date" value={dataSelecionada} onChange={e => handleDataChange(e.target.value)} className="w-44" />
            <Button variant="outline" size="sm" onClick={() => fetchSolicitacoes(dataSelecionada)} className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />Carregar
            </Button>
          </div>

          <Card className="shadow-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                Viagens carregadas: {solicitacoes.length} — {solicitacoes.filter(s => s.sia_exportado).length} já exportadas
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Paciente</TableHead>
                    <TableHead>CNS Paciente</TableHead>
                    <TableHead>Acompanhante</TableHead>
                    <TableHead>CNS Acomp.</TableHead>
                    <TableHead>CID-10</TableHead>
                    <TableHead>Procedimento</TableHead>
                    <TableHead className="text-center">Status SIA</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {solicitacoes.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                      Nenhuma viagem encontrada para esta data.
                    </TableCell></TableRow>
                  ) : solicitacoes.map(s => (
                    <TableRow key={s.id} className="hover:bg-muted/30">
                      <TableCell className="font-medium">{s.nome_paciente ?? '—'}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{s.sia_cns_paciente ?? <span className="text-destructive/70">Não informado</span>}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{s.acompanhante ?? '—'}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{s.sia_cns_acompanhante ?? '—'}</TableCell>
                      <TableCell className="font-mono text-xs">{s.sia_cid10 ?? '—'}</TableCell>
                      <TableCell className="font-mono text-xs">{s.sia_procedimento ?? '0301100012'}</TableCell>
                      <TableCell className="text-center">
                        {s.sia_exportado
                          ? <Badge className="bg-secondary/15 text-secondary border-secondary/30 text-xs">Exportado</Badge>
                          : <Badge variant="outline" className="text-muted-foreground text-xs">Pendente</Badge>
                        }
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={gerarBPA} className="gap-2" disabled={solicitacoes.length === 0}>
              <Download className="w-4 h-4" />Gerar arquivo BPA (.txt)
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
