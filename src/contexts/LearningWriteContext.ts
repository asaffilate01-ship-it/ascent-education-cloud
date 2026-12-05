import {createContext} from 'react';
import type {LearningSaveReceipt} from '@/lib/learning/learningSave';

export type LearningWriteLease={
 writing:boolean;acquire:()=>boolean;release:()=>void;current:()=>boolean;
 confirmed:(receipt:LearningSaveReceipt)=>void;
};
export const LearningWriteContext=createContext<LearningWriteLease|null>(null);
