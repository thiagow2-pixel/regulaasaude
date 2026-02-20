/**
 * Utilitários de data — Horário de Brasília (UTC-3)
 * Evita o problema de virada de dia UTC ao exibir datas armazenadas como timestamp.
 */

/** Formata uma string ISO/timestamp exibindo apenas a data no padrão brasileiro (dd/mm/aaaa) */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return '—';
  // Pega só a parte da data (YYYY-MM-DD) sem converter timezone
  const [y, m, d] = value.split('T')[0].split('-');
  return `${d}/${m}/${y}`;
}

/** Formata data + hora no padrão brasileiro usando o timezone de Brasília */
export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

/** Converte string "YYYY-MM-DD" (de <input type="date">) para salvar como timestamp em Brasília
 *  Usa meio-dia (12:00) para evitar qualquer virada de dia ao converter para UTC */
export function dateInputToISO(value: string): string {
  if (!value) return '';
  return `${value}T12:00:00-03:00`;
}

/** Converte timestamp do banco para string "YYYY-MM-DD" para usar em <input type="date"> */
export function isoToDateInput(value: string | null | undefined): string {
  if (!value) return '';
  return value.split('T')[0];
}
