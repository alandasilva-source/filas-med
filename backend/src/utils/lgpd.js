/**
 * Utilitários de minimização e anonimização de dados conforme a LGPD.
 */

function toInitials(name) {
  if (!name || typeof name !== 'string') return 'P. A.';
  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'P. A.';

  // Caso o operador já tenha informado iniciais (ex: "M. S. O.")
  const parts = cleaned.split(' ').filter(Boolean);
  const stopWords = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
  const meaningful = parts.filter((part, idx) => idx === 0 || !stopWords.has(part.toLowerCase()));
  const selected = (meaningful.length > 0 ? meaningful : parts).slice(0, 3);

  return selected
    .map((part) => {
      const letter = part.replace(/[^a-zA-ZÀ-ÿ]/g, '').charAt(0).toUpperCase();
      return letter ? `${letter}.` : '';
    })
    .filter(Boolean)
    .join(' ') || 'P. A.';
}

function maskDocument(input) {
  if (!input || typeof input !== 'string') return 'NÃO INFORMADO';
  const trimmed = input.trim();
  if (!trimmed) return 'NÃO INFORMADO';

  const digits = trimmed.replace(/\D/g, '');
  // Se possuir 11 dígitos (CPF com ou sem pontuação), mascara obrigatoriamente antes de persistir
  if (digits.length === 11) {
    const mid = digits.slice(6, 9);
    const end = digits.slice(9, 11);
    return `***.***.${mid}-${end}`;
  }

  // Se já vier mascarado parcialmente ou for prontuário alfanumérico
  return trimmed.toUpperCase().slice(0, 32);
}

function serializePublicTicket(ticket) {
  if (!ticket) return null;
  return {
    id: ticket.id,
    code: ticket.code,
    patientInitials: ticket.patientInitials,
    riskLevel: ticket.riskLevel,
    riskWeight: ticket.riskWeight,
    legalPriority: ticket.legalPriority,
    hasLegalPriority: ticket.hasLegalPriority,
    status: ticket.status,
    room: ticket.room || null,
    createdAt: ticket.createdAt,
    calledAt: ticket.calledAt || null,
  };
}

module.exports = {
  toInitials,
  maskDocument,
  serializePublicTicket,
};
