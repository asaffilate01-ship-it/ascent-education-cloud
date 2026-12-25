import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import {
  areas,
  parseStudy,
  sections,
  steps,
  type StudyProfile,
} from '../../../supabase/functions/_shared/study-profile';

type Props = { id: string; tenant: string };
export default function StudyDetails(props: Props) {
  const { user } = useAuth();
  if (
    !user?.id ||
    !props.tenant ||
    user.tenantId !== props.tenant ||
    !user.role ||
    !['admissions_admin', 'centre_director'].includes(user.role) ||
    !user.roles?.includes(user.role)
  )
    return null;
  return (
    <Profile
      key={[user.id, user.role, props.tenant, props.id].join(':')}
      {...props}
      role={user.role}
    />
  );
}
function Profile({ id, tenant, role }: Props & { role: string }) {
  const [state, set] = useState<StudyProfile | 'loading' | 'failed' | null>(
    null,
  );
  async function open() {
    set('loading');
    try {
      const { data, error } = await db.rpc('read_study_profile', {
        p_application: id,
        p_role: role,
      });
      if (error || data?.application_id !== id || data?.tenant_id !== tenant)
        throw Error();
      set(parseStudy(data.profile, true) || 'failed');
    } catch {
      set('failed');
    }
  }
  return (
    <div className="pb-3 text-left">
      <button
        type="button"
        className="min-h-11 font-semibold text-primary underline"
        disabled={state === 'loading'}
        onClick={() =>
          typeof state === 'object' && state ? set(null) : open()
        }
      >
        {state === 'loading'
          ? 'Loading…'
          : state && state !== 'failed'
            ? 'Hide private profile'
            : 'View private study profile'}
      </button>
      {state === 'failed' && (
        <p role="alert">
          Profile unavailable. Check your permissions or retry.
        </p>
      )}
      {state &&
        typeof state === 'object' &&
        sections(state).map((group, i) => (
          <section
            className="my-2 rounded-lg border bg-card p-3 whitespace-normal [overflow-wrap:anywhere]"
            key={i}
          >
            <h4 className="font-bold">{steps[i]}</h4>
            <dl>
              {group
                .filter((f) => state[f.key])
                .map((f) => (
                  <div key={f.key} className="my-2">
                    <dt className="text-muted-foreground">{f.label}</dt>
                    <dd>
                      {f.key === 'area' ? areas[state.area][0] : state[f.key]}
                    </dd>
                  </div>
                ))}
            </dl>
          </section>
        ))}
    </div>
  );
}
