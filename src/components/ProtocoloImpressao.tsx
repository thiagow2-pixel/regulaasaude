import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';

interface ProtocoloImpressaoProps {
  protocolo: string;
  pacienteNome: string;
  procedimento?: string;
  prioridade: string;
  dataSolicitacao: string;
  municipioNome?: string;
  tipo?: 'solicitacao' | 'passagem';
  // Para passagem de transporte
  destino?: string;
  dataSaida?: string;
  motorista?: string;
  veiculo?: string;
}

const PRIORIDADE_LABELS: Record<string, string> = {
  urgente: 'URGENTE', prioritario: 'PRIORITÁRIO', eletivo: 'ELETIVO',
};

export function ProtocoloImpressao({
  protocolo, pacienteNome, procedimento, prioridade,
  dataSolicitacao, municipioNome, tipo = 'solicitacao',
  destino, dataSaida, motorista, veiculo,
}: ProtocoloImpressaoProps) {
  const printRef = useRef<HTMLDivElement>(null);

  const imprimir = () => {
    const conteudo = printRef.current?.innerHTML;
    if (!conteudo) return;

    const win = window.open('', '_blank', 'width=400,height=600');
    if (!win) return;

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>${tipo === 'passagem' ? 'Passagem de Transporte' : 'Comprovante de Solicitação'}</title>
        <style>
          @page { size: 80mm auto; margin: 5mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Courier New', monospace; font-size: 10px; width: 70mm; }
          .header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
          .header h1 { font-size: 12px; font-weight: bold; }
          .header p { font-size: 9px; color: #555; }
          .protocolo { text-align: center; font-size: 14px; font-weight: bold; border: 2px solid #000; padding: 4px 8px; margin: 8px 0; letter-spacing: 1px; }
          .row { display: flex; justify-content: space-between; margin-bottom: 3px; }
          .label { font-weight: bold; }
          .value { text-align: right; }
          .section { border-top: 1px dashed #000; margin-top: 6px; padding-top: 6px; }
          .footer { text-align: center; margin-top: 8px; font-size: 8px; color: #777; border-top: 1px dashed #000; padding-top: 6px; }
          .prioridade { text-align: center; font-size: 11px; font-weight: bold; padding: 3px; border: 1px solid #000; margin: 4px 0; }
          .urgente { border: 2px solid #000; background: #f0f0f0; }
          @media print { body { -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        ${conteudo}
        <script>window.onload = () => { window.print(); window.close(); }<\/script>
      </body>
      </html>
    `);
    win.document.close();
  };

  const dataFormatada = new Date(dataSolicitacao).toLocaleDateString('pt-BR');
  const horaFormatada = new Date(dataSolicitacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <Button size="sm" variant="outline" onClick={imprimir} className="gap-1.5 h-7 text-xs">
        <Printer className="w-3.5 h-3.5" />
        {tipo === 'passagem' ? 'Imprimir Passagem' : 'Imprimir Protocolo'}
      </Button>

      {/* Conteúdo oculto para impressão */}
      <div ref={printRef} style={{ display: 'none' }}>
        <div className="header">
          <h1>{tipo === 'passagem' ? '🚌 PASSAGEM DE TRANSPORTE' : '📋 COMPROVANTE DE SOLICITAÇÃO'}</h1>
          {municipioNome && <p>Secretaria Municipal de Saúde — {municipioNome}</p>}
          <p>RegulaSaúde · Sistema de Regulação Municipal</p>
        </div>

        <div className="protocolo">{protocolo}</div>

        <div>
          <div className="row">
            <span className="label">Paciente:</span>
            <span className="value">{pacienteNome}</span>
          </div>
          {tipo === 'solicitacao' && procedimento && (
            <div className="row">
              <span className="label">Procedimento:</span>
              <span className="value">{procedimento}</span>
            </div>
          )}
          {tipo === 'solicitacao' && (
            <div className="prioridade urgente">
              Prioridade: {PRIORIDADE_LABELS[prioridade] ?? prioridade.toUpperCase()}
            </div>
          )}
        </div>

        {tipo === 'passagem' && (
          <div className="section">
            <div className="row"><span className="label">Destino:</span><span className="value">{destino}</span></div>
            {dataSaida && <div className="row"><span className="label">Data/Hora:</span><span className="value">{new Date(dataSaida).toLocaleString('pt-BR')}</span></div>}
            {motorista && <div className="row"><span className="label">Motorista:</span><span className="value">{motorista}</span></div>}
            {veiculo && <div className="row"><span className="label">Veículo:</span><span className="value">{veiculo}</span></div>}
          </div>
        )}

        <div className="section">
          <div className="row">
            <span className="label">Data:</span>
            <span className="value">{dataFormatada} às {horaFormatada}</span>
          </div>
        </div>

        <div className="footer">
          <p>Guarde este comprovante para acompanhamento.</p>
          <p>Dúvidas? Procure a Secretaria Municipal de Saúde.</p>
          {tipo === 'solicitacao' && (
            <p>Consulte pelo CPF em: Portal da Transparência</p>
          )}
        </div>
      </div>
    </>
  );
}
