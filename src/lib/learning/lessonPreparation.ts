import { checkedProposals, type Programme, type Unit } from './intakeReview';
export function prepareLesson(
  tenant: string,
  moduleId: string,
  programmes: Programme[],
  units: Unit[],
  queue: unknown,
) {
  if (
    !tenant ||
    !moduleId ||
    programmes?.length !== 1 ||
    units?.length !== 1 ||
    units[0]?.id !== moduleId
  )
    throw Error('Unknown destination');
  const rows = checkedProposals(queue, tenant, programmes, units);
  if (rows.length !== 1 || rows[0].module_id !== moduleId)
    throw Error('Missing proposal');
  const row = rows[0];
  const title = (row.module_code + ' · ' + row.module_title).slice(0, 150);
  const body = row.lesson_sections
    .map((s) => s.label.trim() + '\n' + s.text.trim())
    .join('\n\n');
  if (body.length > 50000) throw Error('Lesson too long');
  return { title, body };
}
