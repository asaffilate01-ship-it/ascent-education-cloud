import {createContext,useContext,useLayoutEffect,useRef} from 'react';

/** Track unsaved entries in this mounted workspace only. Never persist private drafts in browser storage. */
export type LearningDraftRegistry = (id: symbol, pending: boolean) => void;
export const LearningDraftContext = createContext<LearningDraftRegistry|null>(null);

export function useLearningDraftPending(pending: boolean) {
  const register = useContext(LearningDraftContext);
  const id = useRef(Symbol('learning-draft'));
  useLayoutEffect(() => {
    if (!register || !pending) return;
    register(id.current, true);
    const key = id.current;
    return () => register(key, false);
  }, [pending, register]);
}
