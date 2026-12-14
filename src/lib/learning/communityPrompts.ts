import {additionalCommunityPrompts} from './communityPromptsAdditional';
export type CommunityPrompt={lessonId:string;title:string;prompt:string;tutorReview:string};
/** Original module discussion starters for staff review, not graded assessments. */
const initialCommunityPrompts:readonly CommunityPrompt[]=[
  {
    "lessonId": "school-linear",
    "title": "Why do both sides matter?",
    "prompt": "One learner solves 5x + 3 = 28 by subtracting 3 only from the left side. Explain why this changes the equation. Propose a valid solution method and a substitution check. Respond to a classmate's reasoning without sharing personal details.",
    "tutorReview": "Subtract 3 from both sides, then divide by 5: x=5. Check 25+3=28. Look for preservation of equality rather than merely the numerical answer."
  },
  {
    "lessonId": "school-physics",
    "title": "Does an average hide a stop?",
    "prompt": "Two fictional walkers both cover 240 m in 120 s. One moves steadily; the other moves quickly, stops, then continues. Sketch possible distance-time graphs and explain what their overall average speeds can and cannot tell us.",
    "tutorReview": "Both average 2 m/s; the second graph has a horizontal section and steeper moving slopes. Verify elapsed time and axes."
  },
  {
    "lessonId": "school-english",
    "title": "Can two interpretations both be supported?",
    "prompt": "Original passage: 'The hall was silent. A chair stood beside the open door, and the clock continued to tick.' Offer two plausible interpretations of the atmosphere, each supported by a precise detail. Discuss which inference needs more evidence.",
    "tutorReview": "Accept silence/anticipation/absence interpretations with accurate textual support. Avoid presenting a character's unstated motives as facts."
  },
  {
    "lessonId": "school-biology",
    "title": "When particles still move",
    "prompt": "Two equal-volume compartments contain 22 and 6 permeable solute particles. Explain the initial net direction and what might occur after concentrations become equal. Compare your explanation with another learner's model.",
    "tutorReview": "Initial net direction 22 to 6; ideal equilibrium approximately 14 each. Individual movement continues. Equal volumes and no loss assumed."
  },
  {
    "lessonId": "ielts-reading",
    "title": "Evidence or assumption?",
    "prompt": "Original notice: 'A study group met every Tuesday in June. Attendance rose from 10 to 16. The organisers collected comments about room comfort but not exam outcomes.' Explain which claims can be supported about attendance, comfort and exam improvement.",
    "tutorReview": "Attendance increased. Comments were collected, but comfort conclusions and exam improvement are not established. Discuss evidence versus absence of evidence."
  },
  {
    "lessonId": "ielts-writing",
    "title": "Balance a practical argument",
    "prompt": "Should a learning centre offer optional recorded explanations alongside live lessons? Give one reason in favour, one meaningful limitation, and a qualified position. Respond to the reasoning rather than the person.",
    "tutorReview": "Relevant access/revision benefit, privacy or practical interaction limitation, qualified position. No official IELTS score; formative reasoning feedback."
  },
  {
    "lessonId": "acca-cost-volume",
    "title": "Why break-even is not a forecast",
    "prompt": "A fictional course kit has a selling price of PKR 600, with variable cost PKR 360 and fixed costs PKR 12,000. Calculate break-even, then discuss two assumptions that must hold before treating the calculation as a planning aid.",
    "tutorReview": "Contribution 240; break-even 50. Constant prices/costs, relevant range, sufficient demand; distinguish forecast and capacity from algebra."
  },
  {
    "lessonId": "acca-controls",
    "title": "A difference is not an allegation",
    "prompt": "A fictional centre records deposits of PKR 9,000; the bank records 8,700. A bank charge of 300 may explain the difference. Describe the evidence you would check and a preventive and detective control.",
    "tutorReview": "Reconcile bank fee and ledger, retain statement evidence, independent refund approval and reconciliation. Avoid accusing anyone."
  },
  {
    "lessonId": "tech-python",
    "title": "Which input should count?",
    "prompt": "A function counts integers from 1 to 5 inclusive. Discuss whether 0, 1, 5, 6, True and the string '3' meet that contract in Python. Suggest two useful boundary tests and explain the expected result.",
    "tutorReview": "Only 1 and 5 pass; require type(x) is int under chosen contract. Test lower/upper neighbors and empty list. Synthetic examples only."
  },
  {
    "lessonId": "tech-sql",
    "title": "One code, two centres",
    "prompt": "In a fictional database, both centre A and centre B have a course code M1. Explain why joining enrolments only by course code may be wrong. Describe a safe composite join and a separate permission test.",
    "tutorReview": "Join by centre_id and course code; filter active status; RLS independently denies cross-centre access. No real databases or credentials."
  },
  {
    "lessonId": "tech-rag",
    "title": "What evidence actually supports?",
    "prompt": "Two fictional policies say a study room closes at 17:00 and a supervisor may approve an extension if capacity permits. Draft an answer about an extension and explain how you would respond to a question about an unstated fee.",
    "tutorReview": "Answer conditional approval; fee unknown. Retrieved text cannot grant permission to access records or invoke tools. Offline example."
  },
  {
    "lessonId": "tech-agent",
    "title": "A review before a consequential action",
    "prompt": "A fictional teaching assistant proposes publishing a revised lesson. Discuss why approval should name the exact lesson revision, why a repeated request should not publish twice, and what to do when the module assignment changes.",
    "tutorReview": "Server-side current membership and exact revision review, idempotent request receipt, deny stale/foreign scope. No real publication or provider calls."
  }
];
export const communityPrompts:readonly CommunityPrompt[]=[...initialCommunityPrompts,...additionalCommunityPrompts];
export const communityPromptFor=(id:string)=>communityPrompts.find(p=>p.lessonId===id);
