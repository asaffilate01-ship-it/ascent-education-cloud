export type StructuredDiagnosticEvidence = {
  taskPresented: string;
  learnerResponse: string;
  supportUsed: string;
  observedMisconception: string;
  nextTeachingStep: string;
};

export const emptyStructuredDiagnostic = (): StructuredDiagnosticEvidence => ({
  taskPresented: '',
  learnerResponse: '',
  supportUsed: '',
  observedMisconception: '',
  nextTeachingStep: '',
});

const marker = '[UniPathway structured diagnostic v1]';
const sections = [
  ['taskPresented', 'Task or question presented'],
  ['learnerResponse', 'Learner response / demonstrated work'],
  ['supportUsed', 'Support, prompts or resources used'],
  ['observedMisconception', 'Observed misconception or gap'],
  ['nextTeachingStep', 'Next teaching step'],
] as const satisfies readonly (readonly [keyof StructuredDiagnosticEvidence, string])[];

export const structuredDiagnosticFields = sections;

export function parseStructuredDiagnostic(value: string): StructuredDiagnosticEvidence {
  const result = emptyStructuredDiagnostic();
  if (!value) return result;
  if (!value.startsWith(marker + '\n')) {
    // Older records were free text. Preserve them as the learner's response.
    result.learnerResponse = value;
    return result;
  }
  const body = value.slice(marker.length + 1);
  const positions = sections.map(([key, label]) => ({
    key,
    token: label + ':\n',
    at: body.indexOf(label + ':\n'),
  })).filter(section => section.at >= 0).sort((a, b) => a.at - b.at);
  for (let i = 0; i < positions.length; i++) {
    const current = positions[i];
    const start = current.at + current.token.length;
    const end = positions[i + 1]?.at ?? body.length;
    result[current.key] = body.slice(start, end).replace(/\n+$/, '');
  }
  return result;
}

export function formatStructuredDiagnostic(value: StructuredDiagnosticEvidence): string {
  const fields = sections.map(([key, label]) => [label, value[key].trim()] as const);
  if (fields.every(([, content]) => !content)) return '';
  return marker + '\n' + fields.map(([label, content]) => label + ':\n' + content).join('\n\n');
}

export function isCompleteStructuredDiagnostic(value: string): boolean {
  if (!value.trim() || value.length > 4000) return false;
  if (!value.startsWith(marker + '\n')) return value.trim().length >= 15;
  const fields = parseStructuredDiagnostic(value);
  return fields.taskPresented.trim().length >= 3 && fields.learnerResponse.trim().length >= 3;
}

export function structuredDiagnosticLength(value: string): number {
  return value.length;
}
