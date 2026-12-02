// Simple check for warning signs, run before asking the AI for advice.
const WARNING_SIGNS = [
  "dolore al petto",
  "male al petto",
  "dolore toracico",
  "oppressione al petto",
  "fiato corto",
  "mancanza di fiato",
  "manca il fiato",
  "non riesco a respirare",
  "respiro a fatica",
  "svenimento",
  "svenut",
  "perso i sensi",
  "confusione",
  "confus",
];

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
}

export function hasWarningSigns(text: string): boolean {
  const normalized = normalize(text);
  return WARNING_SIGNS.some((sign) => normalized.includes(sign));
}
