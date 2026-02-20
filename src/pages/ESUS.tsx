import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RefreshCw, CheckCircle2, Clock, AlertTriangle, Database, Wifi, ArrowRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function ESUS() {
  const { toast } = useToast();

  const modulos = [
    { nome: 'Cadastro Individual (CDS)', status: 'pendente', descricao: 'Sincronização de cadastros de cidadãos' },
    { nome: 'Ficha de Atendimento Individual', status: 'pendente', descricao: 'Atendimentos registrados nas UBS' },
    { nome: 'Ficha de Visita Domiciliar', status: 'pendente', descricao: 'Visitas realizadas pelos ACS' },
    { nome: 'Ficha de Vacinação', status: 'pendente', descricao: 'Aplicações de vacinas do e-SUS' },
    { nome: 'Ficha de Procedimentos', status: 'pendente', descricao: 'Procedimentos realizados nas unidades' },
  ];

  const passos = [
    { num: 1, titulo: 'Configure a URL do e-SUS', desc: 'Informe o endereço do servidor e-SUS PEC do município nas configurações de integração.' },
    { num: 2, titulo: 'Autentique o token de acesso', desc: 'Gere um token de integração no painel administrativo do e-SUS PEC.' },
    { num: 3, titulo: 'Mapeie as unidades', desc: 'Vincule os postos de saúde do RegulaSaúde com as UBS do e-SUS PEC.' },
    { num: 4, titulo: 'Inicie a sincronização', desc: 'Execute a primeira sincronização completa e agende as sincronizações automáticas.' },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><RefreshCw className="w-6 h-6 text-primary" />Integração e-SUS</h1>
          <p className="text-muted-foreground mt-1">Sincronização com o sistema e-SUS PEC</p>
        </div>
        <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50 px-3 py-1.5"><Clock className="w-3.5 h-3.5 mr-1.5" />Em Desenvolvimento</Badge>
      </div>

      <Card className="border-blue-200 bg-blue-50 shadow-card">
        <CardContent className="p-5 flex gap-3">
          <div className="p-2.5 rounded-xl bg-blue-100 flex-shrink-0"><Wifi className="w-5 h-5 text-blue-600" /></div>
          <div>
            <p className="font-semibold text-blue-900">Integração e-SUS PEC em Configuração</p>
            <p className="text-sm text-blue-700 mt-0.5">A integração com o e-SUS PEC permitirá sincronizar automaticamente cadastros de pacientes, atendimentos e procedimentos. Siga os passos abaixo para ativar quando disponível.</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-card border-border">
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Database className="w-4 h-4 text-primary" />Módulos de Sincronização</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {modulos.map(m => (
              <div key={m.nome} className="flex items-start gap-3 p-3 rounded-lg bg-muted/40">
                <Clock className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-foreground">{m.nome}</p>
                  <p className="text-xs text-muted-foreground">{m.descricao}</p>
                </div>
                <Badge variant="outline" className="ml-auto text-xs shrink-0">Pendente</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-card border-border">
          <CardHeader><CardTitle className="text-base">Como Configurar</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {passos.map(p => (
              <div key={p.num} className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-primary">{p.num}</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{p.titulo}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{p.desc}</p>
                </div>
              </div>
            ))}
            <Button variant="outline" className="w-full gap-2 mt-2" onClick={() => toast({ title: 'Em breve', description: 'A configuração da integração e-SUS estará disponível em breve.' })}>
              Configurar Integração <ArrowRight className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
