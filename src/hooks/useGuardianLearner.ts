import {useEffect, useMemo} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';

/** Select only from the caller's verified, consent-filtered link records. */
export function useGuardianLearner(links: readonly {id: string}[], ready: boolean) {
  const {search, hash} = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const hasRequest = params.has('learner');
  const requested = params.get('learner') || '';
  const selected = ready
    ? hasRequest ? links.find(link => link.id === requested)?.id || '' : links[0]?.id || ''
    : '';

  // Make the verified default explicit so every subsequent view uses this link.
  // An explicit unavailable request is never replaced by another learner.
  useEffect(() => {
    if (!ready || hasRequest || !selected) return;
    const next = new URLSearchParams(search);
    next.set('learner', selected);
    navigate({search: `?${next}`, hash}, {replace: true, preventScrollReset: true});
  }, [ready, hasRequest, selected, search, hash, navigate]);

  const selectLearner = (id: string) => {
    if (!ready || !links.some(link => link.id === id) || id === selected) return;
    const next = new URLSearchParams(params);
    next.set('learner', id);
    navigate({search: `?${next}`, hash}, {preventScrollReset: true});
  };

  return {selected, selectLearner, unavailable: ready && hasRequest && !selected};
}
