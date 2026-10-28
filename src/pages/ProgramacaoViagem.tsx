import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Calendar, RefreshCw, Printer, Sun, Moon, Loader2, MapPin, HeartPulse } from 'lucide-react';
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
  cpf_paciente?: string | null;
  tipo_veiculo?: string | null;
  motivo?: string | null;
}

export default function ProgramacaoViagem() {
  const { profile } = useAuth();
  const { toast } = useToast();

  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoViagem[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataSelecionada, setDataSelecionada] = useState<string>(new Date().toISOString().slice(0, 10));
  const [abaAtiva, setAbaAtiva] = useState<'programacao'>('programacao');
  const [cidadeFiltro, setCidadeFiltro] = useState<string>('todas');

  const { data: configCabecalho } = useQuery({
    queryKey: ['config-cabecalho', profile?.municipio_id],
    queryFn: async () => {
      if (!profile?.municipio_id) return null;
      const { data } = await supabase
        .from('config_cabecalho')
        .select('*')
        .eq('municipio_id', profile.municipio_id)
        .maybeSingle();
      return data;
    },
  });

  const fetchSolicitacoes = async (data?: string) => {
    setLoading(true);
    const dia = data ?? dataSelecionada;
    const { data: rows } = await supabase
      .from('viagens')
      .select('id, nome_paciente, acompanhante, destino, cidade_destino, local_embarque, horario_consulta, data_saida, sia_exportado, sia_cns_paciente, sia_cns_acompanhante, sia_cid10, sia_procedimento, telefone_paciente, cpf_acompanhante, cpf_paciente, tipo_veiculo, motivo')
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


  const TabelaViagens = ({ items, empty }: { items: SolicitacaoViagem[]; empty: string }) => (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/50 border-none">
          <TableHead className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground">Paciente</TableHead>
          <TableHead className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground">Acompanhante</TableHead>
          <TableHead className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground">Local de Embarque</TableHead>
          <TableHead className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground">Destino / Hospital</TableHead>
          <TableHead className="text-center font-bold text-[11px] uppercase tracking-wider text-muted-foreground">Horário</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.length === 0 ? (
          <TableRow><TableCell colSpan={5} className="text-center py-6 text-sm" style={{ color: '#555' }}>
            {empty}
          </TableCell></TableRow>
        ) : items.map(s => (
          <TableRow key={s.id}>
            <TableCell className="font-semibold text-foreground py-4">{s.nome_paciente ?? '—'}</TableCell>
            <TableCell className="text-sm text-muted-foreground">{s.acompanhante ?? '—'}</TableCell>
            <TableCell className="text-sm text-foreground">{s.local_embarque ?? '—'}</TableCell>
            <TableCell className="text-sm text-foreground">{s.destino}</TableCell>
            <TableCell className="text-center">
              <span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold ring-1 ring-primary/20">
                {s.horario_consulta ?? '—'}
              </span>
            </TableCell>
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
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8 animate-fade-up">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-widest">
            <MapPin className="w-3 h-3" /> Logística de Saúde
          </div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight text-foreground flex items-center gap-3">
            Programação de Viagem
          </h1>
          <p className="text-muted-foreground text-sm md:text-base">Gerencie o transporte de pacientes e acompanhantes com eficiência.</p>
        </div>
        <div className="flex items-center gap-3">
           <Button onClick={() => window.print()} className="gap-2 shadow-lg shadow-primary/20 hover:scale-105 transition-transform px-6">
              <Printer className="w-4 h-4" /> Gerar Relatório PDF
            </Button>
        </div>
      </div>



      {/* ─── PROGRAMAÇÃO ─── */}
          <div className="flex flex-col md:flex-row md:items-center gap-4 print:hidden bg-card p-4 rounded-2xl border border-border/50 shadow-sm">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Data da Viagem</Label>
              <Input type="date" value={dataSelecionada} onChange={e => handleDataChange(e.target.value)} className="w-full md:w-44 h-11 font-medium bg-muted/30 border-none focus-visible:ring-primary/30" />
            </div>

            {/* Filtro por cidade */}
            {cidadesUnicasFiltro.length > 1 && (
              <div className="flex flex-col gap-1.5 flex-1">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Filtrar Destino</Label>
                <select
                  value={cidadeFiltro}
                  onChange={e => setCidadeFiltro(e.target.value)}
                  className="h-11 rounded-md border-none bg-muted/30 px-3 py-1 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {cidadesUnicasFiltro.map(c => (
                    <option key={c} value={c}>{c === 'todas' ? 'Todos os destinos' : c}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-end h-full">
              <Button variant="secondary" size="icon" onClick={() => fetchSolicitacoes(dataSelecionada)} className="h-11 w-11 rounded-xl">
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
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
                    <Card className="shadow-xl border-none overflow-hidden bg-card/50 backdrop-blur-sm">
                      <CardHeader className="pb-4 bg-primary/5 border-b border-primary/10">
                        <CardTitle className="text-sm font-bold flex items-center gap-3 text-primary uppercase tracking-widest">
                          <div className="p-2 bg-primary/10 rounded-lg">
                            <Sun className="w-4 h-4" />
                          </div>
                          PERÍODO DA MANHÃ — até 11:59
                          <span className="ml-auto text-xs font-normal text-muted-foreground">{manha.length} paciente(s)</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <TabelaViagens items={manha} empty="Nenhuma viagem no período da manhã." />
                      </CardContent>
                    </Card>
                    <Card className="shadow-xl border-none overflow-hidden bg-card/50 backdrop-blur-sm">
                      <CardHeader className="pb-4 bg-orange-500/5 border-b border-orange-500/10">
                        <CardTitle className="text-sm font-bold flex items-center gap-3 text-orange-600 uppercase tracking-widest">
                          <div className="p-2 bg-orange-500/10 rounded-lg">
                            <Moon className="w-4 h-4" />
                          </div>
                          PERÍODO DA TARDE — a partir de 12:00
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

              {/* Área exclusiva de impressão — uma cidade por folha — montada via portal direto no <body> */}
              {createPortal(
                <div id="print-portal" style={{ display: 'none' }}>
                {porCidade.length === 0 ? (
                  <p style={{ textAlign: 'center', color: '#555', marginTop: '40px' }}>Nenhuma viagem para esta data.</p>
                ) : porCidade.map((grupo, idx) => {
                  const manhaCidade = grupo.items.filter(s => (s.horario_consulta ?? '00:00') < '12:00');
                  const tardeCidade = grupo.items.filter(s => (s.horario_consulta ?? '00:00') >= '12:00');

                  const renderTabela = (items: SolicitacaoViagem[]) => (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px', margin: '0 auto' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#e8eef6' }}>
                          {['Paciente / CPF / CNS', 'Telefone', 'Acompanhante / CPF / CNS', 'Veículo', 'Horário', 'Destino / Hospital', 'Local de Embarque'].map(h => (
                            <th key={h} style={{ border: '1px solid #bbb', padding: '5px 6px', textAlign: 'left', fontWeight: 'bold', color: '#111' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((s, i) => (
                          <tr key={s.id} style={{
                             backgroundColor: s.tipo_veiculo === 'ambulancia' || s.tipo_veiculo === 'carro_baixo' ? '#ededed' : i % 2 === 0 ? '#fff' : '#f9fafb',
                             borderTop: s.tipo_veiculo === 'ambulancia' || s.tipo_veiculo === 'carro_baixo' ? '1.5px solid #555' : undefined,
                             borderBottom: s.tipo_veiculo === 'ambulancia' || s.tipo_veiculo === 'carro_baixo' ? '1.5px solid #555' : undefined,
                           }}>
                            <td style={{ border: '1px solid #ddd', borderLeft: s.tipo_veiculo === 'ambulancia' || s.tipo_veiculo === 'carro_baixo' ? '4px solid #333' : '1px solid #ddd', padding: '5px 6px', fontWeight: '600', color: '#111' }}>
                              {s.nome_paciente ?? '—'}
                              {s.cpf_paciente ? <span style={{ display: 'block', fontSize: '9.5px', fontWeight: 400, color: '#555' }}>CPF: {s.cpf_paciente}</span> : s.sia_cns_paciente ? <span style={{ display: 'block', fontSize: '9.5px', fontWeight: 400, color: '#555' }}>CNS: {s.sia_cns_paciente}</span> : null}
                            </td>
                            <td style={{ border: '1px solid #ddd', padding: '5px 6px', color: '#444' }}>{s.telefone_paciente ?? '—'}</td>
                            <td style={{ border: '1px solid #ddd', padding: '5px 6px', color: '#111' }}>
                              {s.acompanhante ?? '—'}
                              {s.cpf_acompanhante ? <span style={{ display: 'block', fontSize: '9.5px', color: '#555' }}>CPF: {s.cpf_acompanhante}</span> : s.sia_cns_acompanhante ? <span style={{ display: 'block', fontSize: '9.5px', color: '#555' }}>CNS: {s.sia_cns_acompanhante}</span> : null}
                            </td>
                            <td style={{ border: '1px solid #ddd', padding: '5px 6px', color: '#111', fontSize: '10px' }}>
                              <span style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>{s.tipo_veiculo === 'ambulancia' ? '🚑 AMBULÂNCIA' : s.tipo_veiculo === 'separado' ? '🚗 Sep.' : s.tipo_veiculo === 'carro_baixo' ? '🚗 CARRO BAIXO' : '🚌 Comum'}</span>
                              {s.motivo && <span style={{ display: 'block', fontSize: '9px', color: '#666', fontStyle: 'italic' }}>{s.motivo}</span>}
                            </td>
                            <td style={{ border: '1px solid #ddd', padding: '5px 6px', textAlign: 'center', fontWeight: 'bold', color: '#111' }}>{s.horario_consulta ?? '—'}</td>
                            <td style={{ border: '1px solid #ddd', padding: '5px 6px', color: '#111' }}>{s.destino}</td>
                            <td style={{ border: '1px solid #ddd', padding: '5px 6px', color: '#111' }}>{s.local_embarque ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  );

                  const isLast = idx === porCidade.length - 1;
                  return (
                    <div
                      key={grupo.cidade}
                      className="folha-cidade"
                      style={{
                        width: '100%',
                        margin: 0,
                        padding: 0,
                        boxSizing: 'border-box',
                        pageBreakAfter: isLast ? 'auto' : 'always',
                        breakAfter: isLast ? 'auto' : 'page',
                      }}
                    >
                      {/* Cabeçalho compacto, monocromático e econômico para impressão */}
                      <div className="folha-cabecalho" style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        border: '1px solid #555', padding: '8px 12px', marginBottom: '10px',
                        color: '#111', background: '#fff', gap: '12px',
                      }}>
                        {configCabecalho?.logo_url && (
                          <div style={{ width: '190px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <img
                              src={configCabecalho.logo_url}
                              alt="Logo da Prefeitura"
                              style={{ maxWidth: '185px', maxHeight: '90px', width: 'auto', height: 'auto', objectFit: 'contain' }}
                            />
                          </div>
                        )}
                        <div style={{ flex: 1, textAlign: 'center' }}> 
                          <h1 style={{ fontSize: '19px', lineHeight: 1.2, fontWeight: 800, margin: 0, letterSpacing: '0.3px' }}>
                            PROGRAMAÇÃO DE VIAGEM
                          </h1>
                          <div style={{ fontSize: '12px', fontWeight: 700, marginTop: '3px' }}>
                            DATA: {dataSelecionada ? format(parseISO(dataSelecionada), "dd 'DE' MMMM 'DE' yyyy", { locale: ptBR }).toUpperCase() : '—'}
                          </div>
                          <div style={{ fontSize: '11px', fontWeight: 600, marginTop: '2px', textTransform: 'uppercase' }}>
                            {dataSelecionada ? format(parseISO(dataSelecionada), 'EEEE', { locale: ptBR }) : ''}
                          </div>
                        </div>
                        <div style={{ borderLeft: '1px solid #555', paddingLeft: '15px', minWidth: '24%', textAlign: 'left' }}>
                          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.4px' }}>DESTINO</div>
                          <div style={{ fontSize: '18px', fontWeight: 800, lineHeight: 1.2, textTransform: 'uppercase' }}>
                            {grupo.cidade}
                          </div>
                        </div>
                      </div>

                      {/* Turno Manhã */}
                      {manhaCidade.length > 0 && (
                        <div style={{ marginBottom: '14px' }}>
                          <div style={{ background: '#dbeafe', color: '#1e3a8a', padding: '5px 10px', fontSize: '12px', fontWeight: 'bold', textAlign: 'center', borderRadius: '4px', marginBottom: '6px' }}>
                            ☀ TURNO DA MANHÃ — até 11:59 ({manhaCidade.length})
                          </div>
                          {renderTabela(manhaCidade)}
                        </div>
                      )}

                      {/* Turno Tarde */}
                      {tardeCidade.length > 0 && (
                        <div style={{ marginBottom: '14px' }}>
                          <div style={{ background: '#ffedd5', color: '#9a3412', padding: '5px 10px', fontSize: '12px', fontWeight: 'bold', textAlign: 'center', borderRadius: '4px', marginBottom: '6px' }}>
                            🌙 TURNO DA TARDE — a partir de 12:00 ({tardeCidade.length})
                          </div>
                          {renderTabela(tardeCidade)}
                        </div>
                      )}

                      {/* Rodapé da folha — Assinatura */}
                      <div className="folha-rodape" style={{ marginTop: '24px', borderTop: '2px solid #333', paddingTop: '10px', fontSize: '11px', color: '#333' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                          <div style={{ flex: 1 }}>
                            <p style={{ margin: '0 0 4px', fontWeight: '600', fontSize: '11px', color: '#444' }}>Responsável pela emissão:</p>
                            <div style={{ borderBottom: '1px solid #333', width: '280px', marginBottom: '4px' }}></div>
                            <p style={{ margin: 0, fontWeight: 'bold', fontSize: '12px' }}>{(profile as any)?.nome ?? ''}</p>
                            <p style={{ margin: '1px 0 0', fontSize: '10px', color: '#666' }}>
                              Impresso em {format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </p>
                          </div>
                          <div style={{ textAlign: 'right', fontSize: '10px', color: '#999' }}>
                            <p style={{ margin: 0, fontWeight: '600' }}>RegulaSaúde</p>
                            <p style={{ margin: 0 }}>Sistema de Regulação em Saúde</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                </div>,
                document.body
              )}
            </>
          )}

    </div>
  );
}
