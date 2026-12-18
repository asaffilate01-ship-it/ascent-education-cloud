import {
  emptyForm,
  fields,
  type TutorForm,
} from '../../supabase/functions/_shared/tutor-form';

const key = 'unipathway:tutor-draft:v1';
const lifetime = 24 * 60 * 60 * 1000;
export function forgetTutorDraft() {
  try {
    sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
export function saveTutorDraft(form: TutorForm, step: number, request: string) {
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({
        form: { ...form, signature: '', consent: '' },
        step: Math.min(step, 4),
        request,
        expires: Date.now() + lifetime,
      }),
    );
    return true;
  } catch {
    forgetTutorDraft();
    return false;
  }
}
export function readTutorDraft() {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const { form, step, request, expires } = JSON.parse(raw);
    if (
      !Number.isInteger(step) ||
      step < 0 ||
      step > 4 ||
      !Number.isFinite(expires) ||
      expires <= Date.now() ||
      expires > Date.now() + lifetime ||
      typeof request !== 'string' ||
      (request && !/^[0-9a-f-]{36}$/.test(request))
    )
      throw Error();
    const answers = emptyForm();
    for (const f of fields) {
      if (f.key === 'consent' || f.key === 'signature') continue;
      const v = form[f.key];
      if (
        f.type === 'multi'
          ? !Array.isArray(v) ||
            !v.every((x) => typeof x === 'string' && f.options?.includes(x)) ||
            new Set(v).size !== v.length
          : typeof v !== 'string'
      )
        throw Error();
      answers[f.key] = v;
    }
    return {
      answers,
      step: step as number,
      request,
      expires: expires as number,
    };
  } catch {
    forgetTutorDraft();
    return null;
  }
}
