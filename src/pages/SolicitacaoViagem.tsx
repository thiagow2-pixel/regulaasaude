import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ClipboardList, Plus, RefreshCw, Loader2, Trash2, Users, UserCheck, MapPin, Pencil, AlertTriangle, Search, UserRound } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { normalizeString, maskPhone, maskCPF } from '@/lib/utils';

interface SolicitacaoViagem {
  id: string;
  nome_paciente: string | null;
  acompanhante: string | null;
  destino: string;
  cidade_destino: string | null;
  local_embarque: string | null;
  horario_consulta: string | null;
  data_saida: string | null;
  municipio_id: string;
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
  operador_nome?: string | null;
}

interface Paciente { id: string; nome: string; cpf: string | null; telefone: string | null; cns: string | null; data_nascimento?: string | null; }

/** Modal de cadastro rápido de paciente */
function CadastroRapidoPaciente({
  open, onOpenChange, nomeInicial, municipio_id, onCadastrado,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  nomeInicial: string;
  municipio_id: string | null;
  onCadastrado: (p: Paciente) => void;
}) {
  const { toast } = useToast();
  const [salvando, setSalvando] = useState(false);
  const [nome, setNome] = useState(nomeInicial);
  const [cpf, setCpf] = useState('');
  const [cns, setCns] = useState('');
  const [telefone, setTelefone] = useState('');
  const [dataNasc, setDataNasc] = useState('');

  useEffect(() => { if (open) { setNome(nomeInicial); setCpf(''); setCns(''); setTelefone(''); setDataNasc(''); } }, [open, nomeInicial]);

  const salvar = async () => {
    if (!nome.trim()) { toast({ title: 'Informe o nome', variant: 'destructive' }); return; }
    if (!municipio_id) { toast({ title: 'Sem município vinculado', variant: 'destructive' }); return; }
    setSalvando(true);
    
    // Verificar se já existe alguém com esse nome (normalizado)
    const { data: todosPacientes } = await supabase
      .from('pacientes')
      .select('id, nome, cpf, data_nascimento')
      .eq('ativo', true);

    if (todosPacientes) {
      const normNovo = normalizeString(nome);
      const dobNovo = dataNasc || '';
      const cpfDigits = cpf.replace(/\D/g, '') || '';
      
      const existente = todosPacientes.find(p => {
        const matchNome = normalizeString(p.nome) === normNovo;
        const matchDob = (p.data_nascimento || '') === dobNovo;
        const matchCpf = (p.cpf || '') === cpfDigits;
        
        // Se bater Nome AND (DOB OR CPF), já consideramos duplicidade forte
        // Ou se bater Nome AND DOB AND CPF
        return (matchNome && matchDob && (cpfDigits ? matchCpf : true));
      });

      if (existente) {
        const info = `${existente.nome}${existente.data_nascimento ? ` (Nasc: ${format(parseISO(existente.data_nascimento), 'dd/MM/yyyy')})` : ''}`;
        const confirmar = confirm(`Já existe um paciente cadastrado que parece ser o mesmo: "${info}".\n\nDeseja usar o cadastro existente em vez de criar um novo?`);
        if (confirmar) {
          onCadastrado(existente as Paciente);
          onOpenChange(false);
          setSalvando(false);
          return;
        }
      }
    }

    const cpfDigits = cpf.replace(/\D/g, '') || null;
    const { data, error } = await supabase.from('pacientes').insert({
      nome: nome.trim(),
      cpf: cpfDigits,
      cns: cns.replace(/\D/g, '') || null,
      telefone: telefone || null,
      data_nascimento: dataNasc || null,
      municipio_id,
      ativo: true,
    } as any).select('id, nome, cpf, telefone, cns, data_nascimento').single();
    setSalvando(false);
    if (error) { toast({ title: 'Erro ao cadastrar', description: error.message, variant: 'destructive' }); return; }
    toast({ title: 'Paciente cadastrado!' });
    onCadastrado(data as Paciente);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Cadastro Rápido de Paciente</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5"><Label>Nome completo *</Label><Input value={nome} onChange={e => setNome(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>CPF</Label><Input value={cpf} onChange={e => setCpf(maskCPF(e.target.value))} placeholder="000.000.000-00" /></div>
            <div className="space-y-1.5"><Label>Data Nasc.</Label><Input type="date" value={dataNasc} onChange={e => setDataNasc(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>CNS (Cartão SUS)</Label><Input value={cns} onChange={e => setCns(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Telefone</Label><Input value={telefone} onChange={e => setTelefone(maskPhone(e.target.value))} placeholder="(00) 00000-0000" /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>{salvando ? 'Salvando...' : 'Cadastrar e Selecionar'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


/** Dropdown de autocomplete para pacientes */
function PacienteDropdown({
  label,
  placeholder,
  value,
  onChange,
  onSelect,
  resultados,
  showDropdown,
  onBlur,
  optional,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  onSelect: (p: Paciente) => void;
  resultados: Paciente[];
  showDropdown: boolean;
  onBlur?: () => void;
  optional?: boolean;
}) {
  return (
    <div className="space-y-1.5 relative">
      <Label className="flex items-center gap-1.5">
        {label}
        {optional && <span className="text-muted-foreground text-xs font-normal">(opcional)</span>}
      </Label>
      <Input
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        onBlur={() => { setTimeout(() => onBlur?.(), 150); }}
        autoComplete="off"
      />
      {showDropdown && resultados.length > 0 && (
        <div className="absolute z-50 w-full bg-popover border border-border rounded-md shadow-lg top-full mt-0.5 max-h-48 overflow-y-auto">
          {resultados.map(p => (
            <button
              key={p.id}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors"
              onMouseDown={e => { e.preventDefault(); onSelect(p); }}
            >
              <span className="font-medium">{p.nome}</span>
              {p.cpf && <span className="ml-2 text-muted-foreground text-xs">CPF: {p.cpf}</span>}
              {p.cns && <span className="ml-2 text-muted-foreground text-xs">CNS: {p.cns}</span>}
            </button>
          ))}
          <div className="px-3 py-1.5 border-t border-border text-xs text-muted-foreground italic">
            Não achou? Continue digitando para cadastro manual.
          </div>
        </div>
      )}
    </div>
  );
}

/** Busca pública de estabelecimentos de saúde mapeados no OpenStreetMap.
 *  Consulta por município (Nominatim + Overpass), cache em memória por cidade,
 *  filtragem local enquanto digita e campo livre em caso de ausência de resultados.
 */
type LocalSaude = { nome: string; endereco: string };
const locaisPorCidade = new Map<string, Promise<LocalSaude[]>>();
const normalizarLocal = (s: string) => s.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
async function fetchComPrazo(url: string, init: RequestInit = {}, ms = 3500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
async function carregarLocaisSaude(cidade: string): Promise<LocalSaude[]> {
  const chave = cidade.trim().toLowerCase();
  if (!locaisPorCidade.has(chave)) {
    // Cache persistente: resultados de uma cidade já consultada aparecem sem nova chamada externa.
    const cacheKey = `regulasaude:locais-saude:v1:${chave}`;
    try {
      const salvo = sessionStorage.getItem(cacheKey);
      if (salvo) {
        const parsed = JSON.parse(salvo) as { ts: number; locais: LocalSaude[] };
        if (Date.now() - parsed.ts < 24 * 60 * 60 * 1000 && Array.isArray(parsed.locais)) {
          const cached = Promise.resolve(parsed.locais);
          locaisPorCidade.set(chave, cached);
          return cached;
        }
      }
    } catch { /* navegação privada ou cache inválido */ }
    const tarefa = (async () => {
      const [nome, uf] = cidade.split(' - ').map(s => s.trim());
      if (!nome || !uf) return [];
      // Geocodificação uma única vez por cidade; não enviar cada tecla ao Nominatim.
      const geo = await fetchComPrazo(`https://nominatim.openstreetmap.org/search?city=${encodeURIComponent(nome)}&state=${encodeURIComponent(uf)}&country=Brasil&format=json&limit=1&addressdetails=1`, {
        headers: { Accept: 'application/json' },
      });
      if (!geo.ok) throw new Error('Serviço de localização indisponível');
      const cidades = await geo.json();
      if (!Array.isArray(cidades) || !cidades[0]?.boundingbox) return [];
      const [sul, norte, oeste, leste] = cidades[0].boundingbox.map(Number);
      if (![sul, norte, oeste, leste].every(Number.isFinite)) return [];
      const bbox = `${sul},${oeste},${norte},${leste}`;
      const consulta = `[out:json][timeout:25];(nwr["amenity"~"^(hospital|clinic|doctors)$"](${bbox});nwr["healthcare"~"^(hospital|clinic|doctor|centre)$"](${bbox}););out center tags;`;
      const response = await fetchComPrazo('https://overpass.kumi.systems/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ data: consulta }).toString(),
      }, 4000);
      if (!response.ok) throw new Error('Serviço de estabelecimentos indisponível');
      const json = await response.json();
      const unicos = new Map<string, LocalSaude>();
      for (const element of json.elements ?? []) {
        const tags = element.tags ?? {};
        const nomeLocal = String(tags.name ?? '').trim();
        if (!nomeLocal) continue;
        const endereco = [
          tags['addr:street'], tags['addr:housenumber'], tags['addr:suburb'],
        ].filter(Boolean).join(', ');
        const key = normalizarLocal(nomeLocal + '|' + endereco);
        if (!unicos.has(key)) unicos.set(key, { nome: nomeLocal, endereco });
      }
      const resultado = [...unicos.values()].sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), locais: resultado }));
      } catch { /* limite de armazenamento; manter cache em memória */ }
      return resultado;
    })();
    locaisPorCidade.set(chave, tarefa);
    tarefa.catch(() => { if (locaisPorCidade.get(chave) === tarefa) locaisPorCidade.delete(chave); });
  }
  return locaisPorCidade.get(chave)!;
}
function DestinoDropdown({
  value, cidade, onChange, onSelect,
}: {
  value: string;
  cidade: string;
  onChange: (v: string) => void;
  onSelect: (destino: string, cidade: string) => void;
}) {
  const [locais, setLocais] = useState<LocalSaude[]>([]);
  const [aberto, setAberto] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    setLocais([]);
    setErro(false);
    if (!cidade.includes(' - ')) return;
    let cancelado = false;
    setLoading(true);
    // Resultados já utilizados aparecem rapidamente, mesmo com a API de mapas lenta.
    supabase.from('viagens').select('destino,cidade_destino')
      .eq('cidade_destino', cidade).limit(150)
      .then(({ data }) => {
        if (cancelado || !data) return;
        const unicos = new Map<string, LocalSaude>();
        for (const item of data) {
          const nome = (item.destino ?? '').trim();
          if (nome) unicos.set(normalizarLocal(nome), { nome, endereco: 'Destino de viagem anterior' });
        }
        setLocais(atuais => {
          const merged = new Map(atuais.map(l => [normalizarLocal(l.nome), l]));
          for (const [key, local] of unicos) if (!merged.has(key)) merged.set(key, local);
          return [...merged.values()];
        });
      });
    carregarLocaisSaude(cidade).then(data => {
      if (!cancelado) setLocais(atuais => {
        const merged = new Map(atuais.map(l => [normalizarLocal(l.nome), l]));
        for (const local of data) merged.set(normalizarLocal(local.nome), local);
        return [...merged.values()];
      });
    }).catch(() => {
      if (!cancelado) setErro(true);
    }).finally(() => {
      if (!cancelado) setLoading(false);
    });
    return () => { cancelado = true; };
  }, [cidade]);
  const termo = normalizarLocal(value.trim());
  const encontrados = termo.length >= 2
    ? locais.filter(local => normalizarLocal(local.nome).includes(termo)).slice(0, 12)
    : [];
  return (
    <div className="space-y-1.5 relative">
      <Label>Destino / Hospital *</Label>
      <div className="relative">
        <Input
          placeholder={cidade.includes(' - ') ? 'Digite hospital, clínica ou policlínica...' : 'Selecione a cidade primeiro'}
          value={value}
          autoComplete="off"
          onFocus={() => setAberto(true)}
          onBlur={() => setTimeout(() => setAberto(false), 180)}
          onChange={e => { onChange(e.target.value); setAberto(true); }}
        />
        {loading && <Loader2 className="absolute right-3 top-3 w-4 h-4 animate-spin text-muted-foreground" />}
      </div>
      {aberto && encontrados.length > 0 && (
        <div className="absolute z-50 top-full mt-1 w-full max-h-56 overflow-y-auto rounded-md border bg-popover shadow-lg">
          {encontrados.map((local, idx) => (
            <button key={`${local.nome}-${idx}`} type="button"
              className="w-full px-3 py-2 text-left text-sm hover:bg-muted"
              onMouseDown={e => { e.preventDefault(); onSelect(local.nome, cidade); setAberto(false); }}>
              <span className="font-medium">{local.nome}</span>
              {local.endereco && <span className="block text-xs text-muted-foreground">{local.endereco}</span>}
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {!cidade.includes(' - ') ? 'Selecione a cidade para buscar estabelecimentos mapeados.' :
          erro ? 'Mapa indisponível agora. Você pode digitar o destino normalmente.' :
          loading ? 'Buscando no mapa (até alguns segundos); você já pode digitar o destino.' :
          'Locais do OpenStreetMap. Se não encontrar, digite o destino livremente.'}
      </p>
    </div>
  );
}

/** Dropdown de cidades com busca em tempo real via IBGE */
function CidadeDropdown({
  value,
  onChange,
  onSelect,
}: {
  value: string;
  onChange: (v: string) => void;
  onSelect: (c: string) => void;
}) {
  const [sugestoes, setSugestoes] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [aberto, setAberto] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const buscar = (texto: string) => {
    onChange(texto);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (texto.trim().length < 2) { setSugestoes([]); setAberto(false); return; }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome`
        );
        const data: { nome: string; microrregiao: { mesorregiao: { UF: { sigla: string } } } }[] = await res.json();
        
        const q = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        
        const filtrados = data
          .filter(c => norm(c.nome).includes(q))
          .sort((a, b) => {
            const an = norm(a.nome), bn = norm(b.nome);
            const ae = an === q ? 0 : an.startsWith(q) ? 1 : 2;
            const be = bn === q ? 0 : bn.startsWith(q) ? 1 : 2;
            if (ae !== be) return ae - be;
            return an.length - bn.length || an.localeCompare(bn);
          })
          .slice(0, 15)
          .map(c => `${c.nome} - ${c.microrregiao.mesorregiao.UF.sigla}`);
        
        setSugestoes(filtrados);
        setAberto(filtrados.length > 0);
      } catch {
        setSugestoes([]);
      }
      setLoading(false);
    }, 400);
  };

  return (
    <div className="space-y-1.5 relative">
      <Label className="flex items-center gap-1.5">
        Cidade Destino *
        {loading && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
      </Label>
      <Input
        placeholder="Digite para buscar e SELECIONE..."
        value={value}
        onChange={e => buscar(e.target.value)}
        onBlur={() => setTimeout(() => setAberto(false), 250)}
        autoComplete="off"
        className={!value.includes(' - ') && value.length > 0 ? "border-orange-400 bg-orange-50/30" : ""}
      />
      {!value.includes(' - ') && value.length > 2 && (
        <p className="text-[10px] text-orange-600 font-medium animate-pulse">
          ⚠️ Selecione uma cidade da lista para evitar erros.
        </p>
      )}
      {aberto && sugestoes.length > 0 && (
        <div className="absolute z-50 w-full bg-popover border border-border rounded-md shadow-lg top-full mt-0.5 max-h-52 overflow-y-auto">
          {sugestoes.map(c => (
            <button
              key={c}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center gap-2"
              onMouseDown={e => { e.preventDefault(); onSelect(c); setAberto(false); setSugestoes([]); }}
            >
              <MapPin className="w-3 h-3 text-muted-foreground flex-shrink-0" />
              {c}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}



export default function SolicitacaoViagem() {
  const { user, profile } = useAuth();
  const { toast } = useToast();

  const [dialog, setDialog] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoViagem[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataSelecionada, setDataSelecionada] = useState<string>(new Date().toISOString().slice(0, 10));

  const [pacientes, setPacientes] = useState<Paciente[]>([]);

  // Estados de cidades agora são internos ao CidadeDropdown

  // Paciente principal
  const [buscaPaciente, setBuscaPaciente] = useState('');
  const [pacientesFiltrados, setPacientesFiltrados] = useState<Paciente[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [pacienteIdSelecionado, setPacienteIdSelecionado] = useState<string | null>(null);

  // Acompanhante
  const [buscaAcomp, setBuscaAcomp] = useState('');
  const [acompFiltrados, setAcompFiltrados] = useState<Paciente[]>([]);
  const [showDropdownAcomp, setShowDropdownAcomp] = useState(false);
  const [acompanhanteCadastrado, setAcompanhanteCadastrado] = useState(false);

  const [expandirSIA, setExpandirSIA] = useState(false);
  const [termoBusca, setTermoBusca] = useState('');
  const [isBuscaGlobal, setIsBuscaGlobal] = useState(false);


  const emptyForm = {
    nome_paciente: '',
    cpf_paciente: '',
    acompanhante: '',
    destino: '',
    cidade_destino: '',
    local_embarque: '',
    horario_consulta: '',
    data_saida: new Date().toISOString().slice(0, 10),
    telefone_paciente: '',
    cpf_acompanhante: '',
    sia_cns_paciente: '',
    sia_cns_acompanhante: '',
    sia_cid10: '',
    sia_procedimento: '',
    tipo_veiculo: 'comum',
    motivo: '',
  };
  const [form, setForm] = useState(emptyForm);
  const [multiplasDatas, setMultiplasDatas] = useState(false);
  const [datasAdicionais, setDatasAdicionais] = useState<{ data: string; horario: string }[]>([]);

  const fetchPacientes = async () => {
    // Paginação manual: Supabase limita 1000 linhas por consulta
    const all: Paciente[] = [];
    const pageSize = 1000;
    let from = 0;
    while (true) {
      const { data, error } = await supabase
        .from('pacientes')
        .select('id, nome, cpf, telefone, cns')
        .eq('ativo', true)
        .order('nome')
        .range(from, from + pageSize - 1);
      if (error || !data || data.length === 0) break;
      all.push(...(data as Paciente[]));
      if (data.length < pageSize) break;
      from += pageSize;
    }
    setPacientes(all);
  };

  const fetchSolicitacoes = async (data?: string, search?: string) => {
    setLoading(true);
    const dia = data ?? dataSelecionada;
    
    let query = supabase
      .from('viagens')
      .select('id, nome_paciente, acompanhante, destino, cidade_destino, local_embarque, horario_consulta, data_saida, municipio_id, sia_exportado, sia_cns_paciente, sia_cns_acompanhante, sia_cid10, sia_procedimento, telefone_paciente, cpf_acompanhante, cpf_paciente, tipo_veiculo, motivo, operador_nome');

    if (search && search.trim().length > 0) {
      setIsBuscaGlobal(true);
      const s = search.trim();
      query = query.or(`nome_paciente.ilike.%${s}%,cpf_paciente.ilike.%${s}%,sia_cns_paciente.ilike.%${s}%`);
    } else {
      setIsBuscaGlobal(false);
      query = query
        .gte('data_saida', `${dia}T00:00:00`)
        .lte('data_saida', `${dia}T23:59:59`);
    }

    const { data: rows } = await query.order('data_saida', { ascending: false }).order('horario_consulta', { ascending: true });
    setSolicitacoes((rows ?? []) as SolicitacaoViagem[]);
    setLoading(false);
  };

  useEffect(() => { fetchPacientes(); fetchSolicitacoes(dataSelecionada); }, []);

  // Filtro paciente principal
  useEffect(() => {
    if (buscaPaciente.trim().length < 2) { setPacientesFiltrados([]); setShowDropdown(false); return; }
    const q = normalizeString(buscaPaciente);
    const f = pacientes.filter(p => normalizeString(p.nome).includes(q) || (p.cpf ?? '').includes(q) || (p.cns ?? '').includes(q));
    setPacientesFiltrados(f.slice(0, 8));
    setShowDropdown(f.length > 0);
  }, [buscaPaciente, pacientes]);

  // Filtro acompanhante
  useEffect(() => {
    if (buscaAcomp.trim().length < 2) { setAcompFiltrados([]); setShowDropdownAcomp(false); return; }
    const q = normalizeString(buscaAcomp);
    const f = pacientes.filter(p => normalizeString(p.nome).includes(q) || (p.cpf ?? '').includes(q) || (p.cns ?? '').includes(q));
    setAcompFiltrados(f.slice(0, 8));
    setShowDropdownAcomp(f.length > 0);
  }, [buscaAcomp, pacientes]);

  const selecionarPaciente = (p: Paciente) => {
    setBuscaPaciente(p.nome);
    setPacienteIdSelecionado(p.id);
    setForm(f => ({
      ...f,
      nome_paciente: p.nome,
      cpf_paciente: p.cpf ?? '',
      telefone_paciente: p.telefone ?? '',
      sia_cns_paciente: p.cns ?? f.sia_cns_paciente,
    }));
    setShowDropdown(false);
  };


  const selecionarAcompanhante = (p: Paciente) => {
    setBuscaAcomp(p.nome);
    setAcompanhanteCadastrado(true);
    setForm(f => ({
      ...f,
      acompanhante: p.nome,
      cpf_acompanhante: p.cpf ?? '',
      sia_cns_acompanhante: p.cns ?? f.sia_cns_acompanhante,
    }));
    setShowDropdownAcomp(false);
  };

  // Cadastro rápido
  const [cadastroRapidoAberto, setCadastroRapidoAberto] = useState<null | 'paciente' | 'acompanhante'>(null);

  const resetDialog = () => {
    setForm(emptyForm);
    setMultiplasDatas(false);
    setDatasAdicionais([]);
    setBuscaPaciente('');
    setPacienteIdSelecionado(null);
    setBuscaAcomp('');
    setExpandirSIA(false);
    setEditId(null);
    setAcompanhanteCadastrado(false);
  };

  const abrirEditar = (s: SolicitacaoViagem) => {
    setEditId(s.id);
    setMultiplasDatas(false);
    setDatasAdicionais([]);
    setBuscaPaciente(s.nome_paciente ?? '');
    // Tentar encontrar o ID do paciente pelo nome se não tivermos o ID na tabela de viagens
    const pExistente = pacientes.find(p => p.nome === s.nome_paciente);
    if (pExistente) setPacienteIdSelecionado(pExistente.id);
    
    setBuscaAcomp(s.acompanhante ?? '');
    // Se já tem CPF salvo, tratar como cadastrado para exibir corretamente
    setAcompanhanteCadastrado(!!(s as any).cpf_acompanhante);
    setForm({
      nome_paciente: s.nome_paciente ?? '',
      cpf_paciente: (s as any).cpf_paciente ?? '',
      acompanhante: s.acompanhante ?? '',
      destino: s.destino,
      cidade_destino: s.cidade_destino ?? '',
      local_embarque: s.local_embarque ?? '',
      horario_consulta: s.horario_consulta ?? '',
      data_saida: (s.data_saida ?? '').slice(0, 10),
      telefone_paciente: (s as any).telefone_paciente ?? '',
      cpf_acompanhante: (s as any).cpf_acompanhante ?? '',
      sia_cns_paciente: s.sia_cns_paciente ?? '',
      sia_cns_acompanhante: s.sia_cns_acompanhante ?? '',
      sia_cid10: s.sia_cid10 ?? '',
      sia_procedimento: s.sia_procedimento ?? '',
      tipo_veiculo: s.tipo_veiculo ?? 'comum',
      motivo: s.motivo ?? '',
    });
    setDialog(true);
  };

  const salvar = async () => {
    // Verificar se o paciente selecionado já existe no banco de dados para evitar duplicidade de nomes
    if (!editId && form.nome_paciente) {
      const normNome = normalizeString(form.nome_paciente);
      const { data: existente } = await supabase
        .from('pacientes')
        .select('id, nome, cpf')
        .eq('ativo', true);
      
      if (existente) {
        const dup = existente.find(p => normalizeString(p.nome) === normNome);
        if (dup && (!form.cpf_paciente || dup.cpf === form.cpf_paciente.replace(/\D/g, ''))) {
          // Se o usuário digitou o nome mas não selecionou da lista, e o nome existe,
          // sugerimos usar o registro existente em vez de criar um novo (indireto via viagens).
          // Nota: a tabela 'viagens' salva o nome como texto, mas o ideal é vincular ao ID se possível futuramente.
          // Por enquanto, apenas alertamos para usar a busca.
        }
      }
    }

    if (!form.nome_paciente) { toast({ title: 'Informe o nome do paciente', variant: 'destructive' }); return; }
    if (!form.destino) { toast({ title: 'Informe o local de destino', variant: 'destructive' }); return; }
    if (!form.cidade_destino) { toast({ title: 'Informe a cidade de destino', variant: 'destructive' }); return; }
    if (!form.local_embarque) { toast({ title: 'Informe o local de embarque', variant: 'destructive' }); return; }
    if (!form.horario_consulta) { toast({ title: 'Informe o horário da consulta', variant: 'destructive' }); return; }
    if (!form.data_saida) { toast({ title: 'Informe a data da viagem', variant: 'destructive' }); return; }
    const agenda = [{ data: form.data_saida, horario: form.horario_consulta }, ...(!editId && multiplasDatas ? datasAdicionais : [])];
    const datasVistas = new Set<string>();
    for (const item of agenda) {
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(item.data) || !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(item.horario)) {
        toast({ title: 'Confira as datas e horários', variant: 'destructive' }); return;
      }
      if (datasVistas.has(item.data)) {
        toast({ title: 'Data repetida', description: 'Cada data deve aparecer apenas uma vez. Edite o horário da linha existente.', variant: 'destructive' }); return;
      }
      datasVistas.add(item.data);
    }

    setSaving(true);

    if (form.cidade_destino && !form.cidade_destino.includes(' - ')) {
      toast({ title: 'Cidade inválida', description: 'Por favor, selecione uma cidade da lista sugerida.', variant: 'destructive' });
      setSaving(false);
      return;
    }

    // municipio_id vem do profile (já carregado no contexto de auth)
    // Para master_saas sem município, usamos a RPC como fallback
    let municipio_id = profile?.municipio_id ?? null;
    if (!municipio_id) {
      const { data: munRpc } = await supabase.rpc('get_user_municipio_id');
      municipio_id = munRpc ?? null;
    }
    if (!municipio_id) {
      // Último recurso: buscar direto em user_roles
      const { data: roleRow } = await supabase
        .from('user_roles')
        .select('municipio_id')
        .eq('user_id', user!.id)
        .not('municipio_id', 'is', null)
        .limit(1)
        .single();
      municipio_id = roleRow?.municipio_id ?? null;
    }
    if (!municipio_id) {
      toast({ title: 'Erro de permissão', description: 'Usuário sem município vinculado. Contate o administrador.', variant: 'destructive' });
      setSaving(false);
      return;
    }

    const payload = {
      nome_paciente: form.nome_paciente,
      cpf_paciente: form.cpf_paciente || null,
      acompanhante: form.acompanhante || null,
      destino: form.destino,
      cidade_destino: form.cidade_destino,
      local_embarque: form.local_embarque,
      horario_consulta: form.horario_consulta,
      data_saida: `${form.data_saida}T${form.horario_consulta}:00`,
      telefone_paciente: form.telefone_paciente || null,
      cpf_acompanhante: form.cpf_acompanhante || null,
      sia_cns_paciente: form.sia_cns_paciente || null,
      sia_cns_acompanhante: form.sia_cns_acompanhante || null,
      sia_cid10: form.sia_cid10 || null,
      sia_procedimento: form.sia_procedimento || null,
      tipo_veiculo: form.tipo_veiculo,
      motivo: form.motivo || null,
      operador_nome: profile?.nome || user?.email || 'Sistema',
    };

    let error;
    if (editId) {
      ({ error } = await supabase.from('viagens').update(payload as any).eq('id', editId));
    } else {
      const registros = agenda.map(item => ({
        ...payload,
        data_saida: `${item.data}T${item.horario}:00`,
        horario_consulta: item.horario,
        municipio_id,
        status: 'programada',
      }));
      ({ error } = await supabase.from('viagens').insert(registros as any));
    }

    // Se houver telefone e um paciente selecionado, atualizar o cadastro do paciente
    if (pacienteIdSelecionado && form.telefone_paciente) {
      await supabase
        .from('pacientes')
        .update({ telefone: form.telefone_paciente })
        .eq('id', pacienteIdSelecionado);
      fetchPacientes(); // Atualizar lista local
    }

    if (error) { toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' }); }
    else {
      toast({ title: editId ? 'Solicitação atualizada!' : agenda.length > 1 ? `${agenda.length} solicitações de viagem registradas!` : 'Solicitação de viagem registrada!' });
      setDialog(false);
      resetDialog();
      fetchSolicitacoes(dataSelecionada);
    }
    setSaving(false);
  };

  const excluir = async (id: string) => {
    if (!confirm('Deseja remover esta solicitação?')) return;
    await supabase.from('viagens').delete().eq('id', id);
    toast({ title: 'Solicitação removida' });
    fetchSolicitacoes(dataSelecionada);
  };

  const handleDataChange = (v: string) => {
    setDataSelecionada(v);
    fetchSolicitacoes(v);
  };

  const dataBR = (iso: string) => {
    try { return format(parseISO(iso), "dd/MM/yyyy", { locale: ptBR }); } catch { return iso; }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-primary" />Solicitação de Viagem
          </h1>
          <p className="text-muted-foreground mt-1">Registre solicitações de transporte para pacientes</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => { resetDialog(); setDialog(true); }} className="gap-2">
            <Plus className="w-4 h-4" />Nova Solicitação
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-start md:items-center gap-4 bg-muted/30 p-4 rounded-lg">
        <div className="flex items-center gap-3">
          <Label className="text-sm font-medium whitespace-nowrap">Por data:</Label>
          <Input 
            type="date" 
            value={dataSelecionada} 
            onChange={e => {
              setTermoBusca('');
              handleDataChange(e.target.value);
            }} 
            className="w-44 bg-background" 
          />
        </div>

        <div className="flex-1 flex items-center gap-2 w-full max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por Nome, CPF ou CNS..."
              value={termoBusca}
              onChange={e => setTermoBusca(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && fetchSolicitacoes(undefined, termoBusca)}
              className="pl-9 bg-background"
            />
          </div>
          <Button onClick={() => fetchSolicitacoes(undefined, termoBusca)} size="sm">
            Buscar
          </Button>
          {termoBusca && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => {
                setTermoBusca('');
                fetchSolicitacoes(dataSelecionada);
              }}
            >
              Limpar
            </Button>
          )}
        </div>

        <Button variant="outline" size="sm" onClick={() => fetchSolicitacoes(dataSelecionada, termoBusca)} className="gap-1.5 ml-auto">
          <RefreshCw className="w-3.5 h-3.5" />Atualizar
        </Button>
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            {isBuscaGlobal 
              ? `Resultado da busca: "${termoBusca}" (${solicitacoes.length})`
              : `Solicitações — ${dataSelecionada ? dataBR(dataSelecionada + 'T00:00:00') : ''} (${solicitacoes.length})`
            }
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                {isBuscaGlobal && <TableHead>Data</TableHead>}
                <TableHead>Paciente</TableHead>
                <TableHead>Acompanhante</TableHead>
                <TableHead>Local de Embarque</TableHead>
                <TableHead>Destino / Hospital</TableHead>
                <TableHead>Cidade</TableHead>
                <TableHead className="text-center" title="Operador responsável">Op.</TableHead>
                <TableHead className="text-center">Horário</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={isBuscaGlobal ? 9 : 8} className="text-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
                </TableCell></TableRow>
              ) : solicitacoes.length === 0 ? (
                <TableRow><TableCell colSpan={isBuscaGlobal ? 9 : 8} className="text-center py-10 text-muted-foreground">
                  {isBuscaGlobal ? "Nenhum registro encontrado para esta busca." : "Nenhuma solicitação para esta data."}
                </TableCell></TableRow>
              ) : solicitacoes.map(s => (
                <TableRow key={s.id} className="hover:bg-muted/30">
                  {isBuscaGlobal && (
                    <TableCell className="text-xs font-medium text-primary">
                      {s.data_saida ? dataBR(s.data_saida) : '—'}
                    </TableCell>
                  )}
                  <TableCell className="font-medium">{s.nome_paciente ?? '—'}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {s.acompanhante ? (
                      <span className="flex items-center gap-1">
                        <UserCheck className="w-3 h-3 text-secondary" />{s.acompanhante}
                      </span>
                    ) : <span className="text-muted-foreground/50">—</span>}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{s.local_embarque ?? '—'}</TableCell>
                  <TableCell className="text-sm">{s.destino}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{s.cidade_destino ?? '—'}</TableCell>
                  <TableCell className="text-center">
                    <span title={`Operador: ${s.operador_nome || 'Não informado'}`} aria-label={`Operador: ${s.operador_nome || 'Não informado'}`} tabIndex={0} className="inline-flex items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-help">
                      <UserRound className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      (s.horario_consulta ?? '00:00') >= '12:00'
                        ? 'bg-orange-100 text-orange-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}>
                      {s.horario_consulta ?? '—'}
                    </span>
                  </TableCell>
                  <TableCell className="text-right flex items-center justify-end gap-1">
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-primary hover:text-primary" onClick={() => abrirEditar(s)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive" onClick={() => excluir(s.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialog} onOpenChange={v => { if (!v) resetDialog(); setDialog(v); }}>
        <DialogContent className="w-[96vw] max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editId ? 'Editar Solicitação de Viagem' : 'Nova Solicitação de Viagem'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">

            {/* Paciente principal */}
            <div className="space-y-1.5">
              <PacienteDropdown
                label="Paciente *"
                placeholder="Buscar por nome ou CPF..."
                value={buscaPaciente}
                onChange={v => { setBuscaPaciente(v); setPacienteIdSelecionado(null); setForm(f => ({ ...f, nome_paciente: v, cpf_paciente: '', telefone_paciente: '' })); }}
                onSelect={selecionarPaciente}
                resultados={pacientesFiltrados}
                showDropdown={showDropdown}
                onBlur={() => setShowDropdown(false)}
              />
              {buscaPaciente.trim().length >= 2 && pacientesFiltrados.length === 0 && (
                <Button type="button" variant="outline" size="sm" className="gap-1.5 mt-1" onClick={() => setCadastroRapidoAberto('paciente')}>
                  <Plus className="w-3.5 h-3.5" />Cadastrar "{buscaPaciente}" como novo paciente
                </Button>
              )}
            </div>
            
            {/* Campo de telefone visível se não tiver telefone ou se for novo */}
            {form.nome_paciente && (
              <div className="space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                <Label className="flex items-center gap-2">
                  Telefone do Paciente
                  {!form.telefone_paciente && <span className="text-[10px] text-orange-600 font-medium">⚠️ Necessário atualizar</span>}
                </Label>
                <Input 
                  placeholder="(00) 00000-0000" 
                  value={form.telefone_paciente} 
                  onChange={e => setForm(f => ({ ...f, telefone_paciente: maskPhone(e.target.value) }))} 
                />
                <p className="text-[10px] text-muted-foreground italic">
                  Este telefone será salvo no cadastro permanente do paciente.
                </p>
              </div>
            )}

            {/* Acompanhante com autocomplete */}
            <div className="space-y-1.5">
              <PacienteDropdown
                label="Acompanhante"
                placeholder="Buscar por nome ou CPF... ou digitar manualmente"
                value={buscaAcomp}
                onChange={v => { setBuscaAcomp(v); setForm(f => ({ ...f, acompanhante: v })); setAcompanhanteCadastrado(false); }}
                onSelect={selecionarAcompanhante}
                resultados={acompFiltrados}
                showDropdown={showDropdownAcomp}
                onBlur={() => setShowDropdownAcomp(false)}
                optional
              />
              {buscaAcomp.trim().length >= 2 && acompFiltrados.length === 0 && (
                <Button type="button" variant="outline" size="sm" className="gap-1.5 mt-1" onClick={() => setCadastroRapidoAberto('acompanhante')}>
                  <Plus className="w-3.5 h-3.5" />Cadastrar "{buscaAcomp}" como novo paciente
                </Button>
              )}
            </div>
            {/* CPF do acompanhante — preenchido automaticamente se cadastrado, manual se digitado */}
            {acompanhanteCadastrado && form.cpf_acompanhante ? (
              <div className="space-y-1.5">
                <Label>CPF do Acompanhante</Label>
                <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-muted/40 text-sm">
                  <span className="flex-1 font-mono">{form.cpf_acompanhante}</span>
                  <span className="text-xs text-primary font-medium">✓ do cadastro</span>
                </div>
              </div>
            ) : !acompanhanteCadastrado && form.acompanhante ? (
              <div className="space-y-1.5">
                <Label>CPF do Acompanhante <span className="text-muted-foreground text-xs font-normal">(opcional)</span></Label>
                <Input placeholder="000.000.000-00" value={form.cpf_acompanhante} onChange={e => setForm(f => ({ ...f, cpf_acompanhante: maskCPF(e.target.value) }))} />
              </div>
            ) : null}


            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Data da Viagem *</Label>
                <Input type="date" value={form.data_saida} onChange={e => setForm(f => ({ ...f, data_saida: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Horário da Consulta *</Label>
                <Input type="time" value={form.horario_consulta} onChange={e => setForm(f => ({ ...f, horario_consulta: e.target.value }))} />
              </div>
            </div>

            {!editId && (
              <div className="space-y-3 rounded-lg border border-border p-3">
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input type="checkbox" checked={multiplasDatas} onChange={e => { setMultiplasDatas(e.target.checked); if (!e.target.checked) setDatasAdicionais([]); }} />
                  Agendar várias datas para este paciente
                </label>
                {multiplasDatas && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">Paciente, acompanhante e destino serão os mesmos. Ajuste o horário de cada dia individualmente.</p>
                    {datasAdicionais.map((item, index) => (
                      <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                        <div className="space-y-1"><Label>Outra data</Label><Input type="date" value={item.data} onChange={e => setDatasAdicionais(prev => prev.map((v, i) => i === index ? { ...v, data: e.target.value } : v))} /></div>
                        <div className="space-y-1"><Label>Horário</Label><Input type="time" value={item.horario} onChange={e => setDatasAdicionais(prev => prev.map((v, i) => i === index ? { ...v, horario: e.target.value } : v))} /></div>
                        <Button type="button" variant="outline" size="icon" aria-label="Remover data" onClick={() => setDatasAdicionais(prev => prev.filter((_, i) => i !== index))}><span aria-hidden="true">×</span></Button>
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" onClick={() => setDatasAdicionais(prev => [...prev, { data: '', horario: form.horario_consulta || '08:00' }])}>
                      <Plus className="w-4 h-4 mr-1" /> Adicionar outra data
                    </Button>
                    <p className="text-xs text-muted-foreground">{1 + datasAdicionais.length} solicitações serão registradas, uma por data.</p>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Local de Embarque *</Label>
              <Input placeholder="Ex: Praça Central, em frente à Prefeitura" value={form.local_embarque} onChange={e => setForm(f => ({ ...f, local_embarque: e.target.value }))} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <DestinoDropdown
                value={form.destino}
                cidade={form.cidade_destino}
                onChange={v => setForm(f => ({ ...f, destino: v }))}
                onSelect={(destino, cidade) => setForm(f => ({
                  ...f,
                  destino,
                  cidade_destino: cidade || f.cidade_destino,
                }))}
              />
              <CidadeDropdown
                value={form.cidade_destino}
                onChange={v => setForm(f => ({ ...f, cidade_destino: v }))}
                onSelect={c => setForm(f => ({ ...f, cidade_destino: c }))}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tipo de Veículo *</Label>
                <select 
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={form.tipo_veiculo}
                  onChange={e => setForm(f => ({ ...f, tipo_veiculo: e.target.value }))}
                >
                  <option value="comum">🚐 Comum (Van/Ônibus)</option>
                  <option value="carro_baixo">🚗 Carro Baixo</option>
                  <option value="separado">🚗 Carro Separado</option>
                  <option value="ambulancia">🚑 Ambulância</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Motivo da Viagem</Label>
                <Input 
                  placeholder="Ex: Hemodiálise, Exame..." 
                  value={form.motivo} 
                  onChange={e => setForm(f => ({ ...f, motivo: e.target.value }))} 
                />
              </div>
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { resetDialog(); setDialog(false); }}>Cancelar</Button>
            <Button onClick={salvar} disabled={saving}>{saving ? 'Salvando...' : editId ? 'Salvar Alterações' : 'Registrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CadastroRapidoPaciente
        open={cadastroRapidoAberto !== null}
        onOpenChange={v => { if (!v) setCadastroRapidoAberto(null); }}
        nomeInicial={cadastroRapidoAberto === 'paciente' ? buscaPaciente : buscaAcomp}
        municipio_id={profile?.municipio_id ?? null}
        onCadastrado={(p) => {
          setPacientes(prev => [...prev, p]);
          if (cadastroRapidoAberto === 'paciente') selecionarPaciente(p);
          else selecionarAcompanhante(p);
          setCadastroRapidoAberto(null);
        }}
      />

    </div>
  );
}
