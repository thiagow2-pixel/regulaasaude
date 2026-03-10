/**
 * Utilitários de data — Horário de Brasília (UTC-3)
 * Evita o problema de virada de dia UTC ao exibir datas armazenadas como timestamp.
 */

/** Formata uma string ISO/timestamp exibindo apenas a data no padrão brasileiro (dd/mm/aaaa) */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return '—';
  const raw = value.split('T')[0];
  // Already in dd/mm/yyyy format
  if (raw.includes('/')) return raw;
  // ISO yyyy-mm-dd
  if (raw.includes('-')) {
    const [y, m, d] = raw.split('-');
    if (y && m && d) return `${d}/${m}/${y}`;
  }
  // yyyymmdd
  if (raw.length === 8 && /^\d+$/.test(raw)) {
    return `${raw.slice(6,8)}/${raw.slice(4,6)}/${raw.slice(0,4)}`;
  }
  return raw;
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
