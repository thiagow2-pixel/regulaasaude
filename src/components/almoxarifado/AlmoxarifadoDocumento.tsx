import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Printer } from 'lucide-react';

interface Movimentacao {
  id: string;
  tipo: string;
  quantidade: number;
  data_movimentacao: string | null;
  fornecedor: string | null;
  nota_fiscal: string | null;
  observacoes: string | null;
  destinatario_tipo: string | null;
  destinatario_nome: string | null;
  produto?: { nome: string };
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  mov: Movimentacao | null;
  municipioNome?: string;
}

const tipoLabel: Record<string, string> = {
  entrada: 'ENTRADA DE MERCADORIA',
  saida: 'SAÍDA / DISTRIBUIÇÃO',
  ajuste: 'AJUSTE DE ESTOQUE',
};

const destLabel: Record<string, string> = {
  posto_saude: 'Posto de Saúde',
  paciente: 'Paciente',
  secretaria: 'Secretaria de Saúde',
};

function fmtDataDoc(d: string | null) {
  if (!d) return '___/___/______';
  const dt = new Date(d);
  return dt.toLocaleDateString('pt-BR');
}

export default function AlmoxarifadoDocumento({ open, onOpenChange, mov, municipioNome }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  const imprimir = () => {
    if (!ref.current) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`
      <html><head><title>Documento Almoxarifado</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; color: #111; }
        h1 { font-size: 18px; text-align: center; margin-bottom: 4px; }
        h2 { font-size: 14px; text-align: center; color: #555; margin-bottom: 24px; font-weight: normal; }
        .info { margin-bottom: 8px; font-size: 13px; }
        .info b { min-width: 140px; display: inline-block; }
        .separator { border-top: 1px solid #ccc; margin: 20px 0; }
        .signatures { display: flex; justify-content: space-between; margin-top: 80px; }
        .sig-block { text-align: center; width: 200px; }
        .sig-line { border-top: 1px solid #333; padding-top: 4px; font-size: 12px; }
        .footer { margin-top: 40px; font-size: 10px; color: #888; text-align: center; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 4px; font-weight: bold; font-size: 12px; }
        .badge-entrada { background: #dcfce7; color: #166534; }
        .badge-saida { background: #fee2e2; color: #991b1b; }
        .badge-ajuste { background: #dbeafe; color: #1e40af; }
      </style></head><body>
      ${ref.current.innerHTML}
      </body></html>
    `);
    w.document.close();
    w.print();
  };

  if (!mov) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="w-5 h-5" /> Documento de Movimentação
          </DialogTitle>
        </DialogHeader>

        <div ref={ref} className="p-4 text-sm space-y-3">
          <h1 style={{ fontSize: 18, textAlign: 'center', margin: 0 }}>ALMOXARIFADO — {municipioNome || 'Secretaria de Saúde'}</h1>
          <h2 style={{ fontSize: 14, textAlign: 'center', color: '#555', marginBottom: 20, fontWeight: 'normal' }}>
            {tipoLabel[mov.tipo] || mov.tipo.toUpperCase()}
          </h2>

          <div className="info" style={{ marginBottom: 6, fontSize: 13 }}>
            <b style={{ minWidth: 140, display: 'inline-block' }}>Data:</b> {fmtDataDoc(mov.data_movimentacao)}
          </div>
          <div className="info" style={{ marginBottom: 6, fontSize: 13 }}>
            <b style={{ minWidth: 140, display: 'inline-block' }}>Produto:</b> {mov.produto?.nome ?? '—'}
          </div>
          <div className="info" style={{ marginBottom: 6, fontSize: 13 }}>
            <b style={{ minWidth: 140, display: 'inline-block' }}>Quantidade:</b> {mov.quantidade}
          </div>

          {mov.tipo === 'entrada' && (
            <>
              <div className="info" style={{ marginBottom: 6, fontSize: 13 }}>
                <b style={{ minWidth: 140, display: 'inline-block' }}>Fornecedor:</b> {mov.fornecedor ?? '—'}
              </div>
              <div className="info" style={{ marginBottom: 6, fontSize: 13 }}>
                <b style={{ minWidth: 140, display: 'inline-block' }}>Nota Fiscal:</b> {mov.nota_fiscal ?? '—'}
              </div>
            </>
          )}

          {mov.tipo === 'saida' && mov.destinatario_tipo && (
            <>
              <div className="info" style={{ marginBottom: 6, fontSize: 13 }}>
                <b style={{ minWidth: 140, display: 'inline-block' }}>Destinatário:</b> {destLabel[mov.destinatario_tipo] || mov.destinatario_tipo}
              </div>
              <div className="info" style={{ marginBottom: 6, fontSize: 13 }}>
                <b style={{ minWidth: 140, display: 'inline-block' }}>Nome:</b> {mov.destinatario_nome ?? '—'}
              </div>
            </>
          )}

          {mov.observacoes && (
            <div className="info" style={{ marginBottom: 6, fontSize: 13 }}>
              <b style={{ minWidth: 140, display: 'inline-block' }}>Observações:</b> {mov.observacoes}
            </div>
          )}

          <div style={{ borderTop: '1px solid #ccc', margin: '20px 0' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 80 }}>
            <div style={{ textAlign: 'center', width: 200 }}>
              <div style={{ borderTop: '1px solid #333', paddingTop: 4, fontSize: 12 }}>Responsável Almoxarifado</div>
            </div>
            <div style={{ textAlign: 'center', width: 200 }}>
              <div style={{ borderTop: '1px solid #333', paddingTop: 4, fontSize: 12 }}>
                {mov.tipo === 'saida' ? 'Recebedor' : 'Conferente'}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 40, fontSize: 10, color: '#888', textAlign: 'center' }}>
            Documento gerado em {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          <Button onClick={imprimir} className="gap-2"><Printer className="w-4 h-4" />Imprimir</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
