import {remainingJanuaryWorksheets} from './januaryRemainingWorksheets';
import {januaryPackLessons,januaryTarget} from './januaryTeachingPack';
export type JanuaryWorksheet={lessonId:string;title:string;objective:string;reading:string;tasks:readonly string[];feedback:readonly string[];tutorScript?:string};
// Original supplementary practice; no third-party papers, private records or official scores.
const firstJanuaryWorksheets:readonly JanuaryWorksheet[]=[
  {
    "lessonId": "school-linear",
    "title": "Equations: compare two mobile study plans",
    "objective": "Write a linear model from a situation; distinguish a fixed fee from a unit rate.",
    "reading": "Fictional Plan A costs PKR 300 plus 20 per practice session; Plan B costs PKR 180 plus 35 per session. The intersection solves 300+20n=180+35n. Subtract 180 and 20n: 120=15n, so n=8. At eight sessions both cost PKR 460. A graph can show the same crossing; it is not a claim about real providers.",
    "tasks": [
      "Calculate the costs for n=0, 4, 8 and 12 sessions for each plan.",
      "Which plan is cheaper at n=4 and at n=12? Explain the crossing.",
      "Create a third fictional plan with the same fixed fee as B but a lower per-session rate. Explain when it is cheaper."
    ],
    "feedback": [
      "A: 300, 380, 460, 540; B: 180, 320, 460, 600 (4 points).",
      "B cheaper at 4; A cheaper at 12; equal at 8 (3).",
      "Any rate below 35 gives equal cost at zero and lower cost at positive n, for equal fixed fees (3)."
    ]
  },
  {
    "lessonId": "school-physics",
    "title": "Motion: read a journey table",
    "objective": "Interpret elapsed time, average speed and an interval of rest.",
    "reading": "A fictional learner travels 0, 100, 200, 200, 350 metres at times 0, 20, 40, 60, 90 seconds. Between 40 and 60 seconds distance is unchanged; the average speed for the whole journey is total distance divided by total elapsed time. Plot time horizontally and distance vertically.",
    "tasks": [
      "Draw the distance-time graph using the five pairs.",
      "Calculate each of the four interval speeds.",
      "Calculate average speed for the whole journey and explain why it is not the arithmetic mean of the four interval speeds."
    ],
    "feedback": [
      "Accurate labelled plot with flat interval (3).",
      "5, 5, 0, 5 m/s (4).",
      "350/90=3.89 m/s approximately; intervals have different durations (3)."
    ]
  },
  {
    "lessonId": "school-chemistry",
    "title": "Atoms: particle inventory worksheet",
    "objective": "Count atoms, distinguish coefficients from subscripts and test conservation.",
    "reading": "For a model equation 2CO + O₂ → 2CO₂, the left side has two carbon atoms and four oxygen atoms, as does the right side. Use a two-column atom inventory. The exercise is entirely on paper.",
    "tasks": [
      "Balance C + O₂ → CO₂ and Al + O₂ → Al₂O₃.",
      "For balanced 2CO + O₂ → 2CO₂, make an atom table.",
      "Explain why replacing O₂ with O₃ is not a valid way of balancing the stated reaction."
    ],
    "feedback": [
      "C+O₂→CO₂; 4Al+3O₂→2Al₂O₃ (4).",
      "C 2 each side, O 4 each side (3).",
      "Changing a formula changes the specified substance; coefficients preserve identity (3)."
    ]
  },
  {
    "lessonId": "school-biology",
    "title": "Cell transport: interpret a model",
    "objective": "Distinguish net diffusion from individual particle motion.",
    "reading": "In a paper model, two equally sized compartments start with 18 and 6 particles of a permeable solute. Random movements occur both ways. At 12 particles each, an ideal equal-volume model has no net concentration difference, although individual particles still move.",
    "tasks": [
      "Predict the initial net direction.",
      "Sketch a possible later distribution and explain the assumption of equal volumes.",
      "Explain why equal concentration does not mean particles stop moving. Contrast with active transport."
    ],
    "feedback": [
      "Net movement from 18 to 6 (2).",
      "About 12 each at equilibrium, equal volume/total 24 explained (3).",
      "Random motion continues (2); active transport uses energy to move against a gradient (3)."
    ]
  },
  {
    "lessonId": "school-english",
    "title": "Close reading: evidence and alternative interpretations",
    "objective": "Develop a justified interpretation rather than a plot summary.",
    "reading": "Original passage: At dawn, the station clock had stopped. A porter swept the empty platform, then placed a second cup beside his own. The next train was not announced. The stopped clock and empty platform can suggest uncertainty, while the second cup can imply expectation or care. Other readings are acceptable with textual support.",
    "tasks": [
      "Write an analytical paragraph using two precise quotations.",
      "Explain how one detail supports two plausible interpretations.",
      "Revise your paragraph to replace one vague statement with a precise explanation."
    ],
    "feedback": [
      "Direct claim (2); two accurate quotations (2); supported explanation of their effects (3); plausible alternative supported by text (2); precise revision (1)."
    ]
  },
  {
    "lessonId": "school-commerce",
    "title": "Mini enterprise: price and break-even",
    "objective": "Calculate contribution and evaluate the effect of unsold stock.",
    "reading": "A fictional stall sells snacks for PKR 120 each, with variable cost PKR 70 per item sold and a fixed event fee of PKR 750. Unit contribution is PKR 50 and break-even sales are 15 units under the stated model. If stock is bought in advance and unsold, cash and inventory need separate consideration.",
    "tasks": [
      "Calculate contribution and profit at 10, 15 and 25 sales.",
      "Find the new break-even sales if price falls to PKR 100.",
      "List two reasons profit could differ from cash available at the end."
    ],
    "feedback": [
      "Contribution 50; profits −250, 0, 500 (4).",
      "Contribution 30; break-even 25 (3).",
      "E.g. stock purchases, credit sales, payment timing; explain two (3)."
    ]
  },
  {
    "lessonId": "ielts-listening",
    "tutorScript": "The practice group was due at 9 on Monday. We have moved it to Tuesday at ten fifteen, in room eight. Bring a pencil and your registration note. The room will have paper. Read twice at a natural pace; do not display the script during the first attempt.",
    "title": "Listening: timetable corrections",
    "objective": "Practise distinguishing a superseded detail from the final arrangement.",
    "reading": "Listen to the tutor's original short announcement. Pay attention to corrected arrangements and distinguish details you hear first from the final instructions.",
    "tasks": [
      "Listen without seeing the transcript during the first attempt.",
      "Record the final day, time, room and two items to bring.",
      "Explain which earlier detail you rejected and why."
    ],
    "feedback": [
      "Tuesday, 10:15, room eight, pencil, registration note (1 each, 5).",
      "Monday 9 was superseded, correction language identified (3).",
      "Clear unambiguous answers and response to tutor feedback (2)."
    ]
  },
  {
    "lessonId": "ielts-reading",
    "title": "Reading: evidence versus inference",
    "objective": "Distinguish stated facts, contradicted claims and unstated information.",
    "reading": "Original text: A training room trial ran for four Fridays. Attendance increased from 12 in week one to 18 in week four. The staff questionnaire asked about room comfort but did not ask about exam results. A final decision on opening a second room has not been made.",
    "tasks": [
      "Classify each claim: the trial lasted four Fridays; attendance fell; exam results improved; a second room is confirmed.",
      "Underline the exact evidence for each supported or contradicted claim.",
      "Write one new statement that is not established by the text."
    ],
    "feedback": [
      "Supported, contradicted, not stated, contradicted (4).",
      "Accurate evidence/absence explained (4).",
      "Original unsupported statement and justification (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-task1-academic",
    "title": "Writing Task 1: table comparison",
    "objective": "Describe a fictional dataset without inventing causes.",
    "reading": "Fictional library usage table (visits): January weekday 120/weekend 70; February weekday 150/weekend 90; March weekday 140/weekend 110. An overview should identify the broad pattern: weekends rose steadily, while weekdays peaked in February. Use the data, not assumptions about causes.",
    "tasks": [
      "Write an overview and two comparative sentences.",
      "Calculate the January-to-March increase for weekend visits.",
      "Write a 120–160 word practice summary and revise any unsupported causal claims."
    ],
    "feedback": [
      "Overview identifies both patterns (3); comparisons accurate (3); weekend increase 40 (1); organisation and language (2); no invented cause (1). Original formative rubric, not an official IELTS band."
    ]
  },
  {
    "lessonId": "jan-ielts-task1-general",
    "title": "Writing Task 1: request for information",
    "objective": "Use appropriate purpose, details and register.",
    "reading": "Original scenario: You booked a weekend course, but the confirmation does not say whether equipment is included. A concise formal letter states the booking context, asks two specific questions and requests a reply before a stated date. Do not add a real booking reference or personal details.",
    "tasks": [
      "Draft a 120–160 word letter to a fictional centre.",
      "Ask about equipment, arrival time and how to request an accessibility arrangement.",
      "Identify the opening purpose and closing action in your draft."
    ],
    "feedback": [
      "Clear purpose (2); all three requests (3); appropriate formal register (2); organised paragraphs (2); specific closing action (1). No predicted official band."
    ]
  },
  {
    "lessonId": "ielts-writing",
    "title": "Writing Task 2: qualifying an argument",
    "objective": "Construct a balanced reasoned argument using a fictional prompt.",
    "reading": "Original prompt: Should all school students complete a team project each year? A reasoned position may support collaboration while acknowledging that assessment must distinguish individual contributions. Evidence can be a hypothetical example, clearly framed as such rather than a fabricated statistic.",
    "tasks": [
      "Plan two supporting reasons and one limitation.",
      "Write an introduction and two linked paragraphs.",
      "Edit a sweeping claim such as 'every student always benefits' into a more defensible sentence."
    ],
    "feedback": [
      "Clear position (2); developed reasons (3); limitation and response (2); coherent links (2); qualified claim (1). Formative feedback only."
    ]
  },
  {
    "lessonId": "ielts-speaking",
    "title": "Speaking: follow-up and clarification",
    "objective": "Respond naturally to a question and extend it with reasons.",
    "reading": "Original topic: Describe a useful skill you learned outside a classroom. Give the situation, method and reason it mattered. When a tutor asks a follow-up, answer that question rather than repeating the prepared story.",
    "tasks": [
      "Speak for one minute about the topic, using only brief notes.",
      "Answer: Which skills are easier to learn with other people? Why?",
      "Listen to your recording, identify one unclear phrase and practise a clearer alternative."
    ],
    "feedback": [
      "Relevant structured talk (3); examples and reasons (2); responsive follow-up (2); intelligible speech (2); specific revision (1). Do not assign a band from this activity."
    ]
  },
  {
    "lessonId": "acca-double-entry",
    "title": "Financial accounting: journal and trial balance",
    "objective": "Record transactions, total debit and credit balances, and identify a limitation of a trial balance.",
    "reading": "A fictional small firm starts with cash capital PKR 50,000; buys inventory for cash PKR 12,000 (perpetual inventory example); makes a credit sale PKR 8,000 with cost of sales PKR 5,000; pays rent PKR 3,000. Record each transaction separately, including the inventory cost entry.",
    "tasks": [
      "Prepare journals for the four transactions (including cost of sales).",
      "Calculate closing cash, inventory and receivables balances.",
      "Construct a trial balance and explain one error that an equal trial balance cannot detect."
    ],
    "feedback": [
      "Dr Cash/Cr Capital 50k; Dr Inventory/Cr Cash 12k; Dr Receivables/Cr Revenue 8k; Dr Cost of sales/Cr Inventory 5k; Dr Rent/Cr Cash 3k (5).",
      "Cash 35k, inventory 7k, receivables 8k (2).",
      "Debits 58k, credits 58k; omission or equal wrong account posting may still balance (3)."
    ]
  },
  {
    "lessonId": "acca-accruals",
    "title": "Financial accounting: year-end adjustments",
    "objective": "Allocate expenses and income to the correct accounting period.",
    "reading": "Fictional reporting date 31 December. A PKR 36,000 annual insurance policy begins 1 September; an unpaid December utility bill is PKR 4,500; PKR 9,000 of January service income has been received in December, before performance. Assume straight-line coverage and no other adjustments.",
    "tasks": [
      "Calculate insurance expense and closing prepayment.",
      "Explain the utility accrual entry.",
      "Explain why the January advance is not December earned revenue under the stated facts."
    ],
    "feedback": [
      "Expense 12k, prepayment 24k (4).",
      "Dr utility expense 4.5k, Cr accrued liability 4.5k (3).",
      "Advance liability/deferred income 9k until performance under stated assumption (3)."
    ]
  },
  {
    "lessonId": "acca-cost-volume",
    "title": "Management accounting: sensitivity and target profit",
    "objective": "Use contribution to compare volume scenarios and a target profit.",
    "reading": "A fictional training provider charges PKR 4,000 per seat, incremental cost PKR 1,500, and fixed course cost PKR 30,000. Contribution per seat is PKR 2,500. The model assumes no step costs or capacity constraints and is not a commercial quote.",
    "tasks": [
      "Calculate break-even seats.",
      "Calculate seats needed for PKR 20,000 profit.",
      "If incremental cost rises to PKR 2,000, recompute break-even and target profit seats. Explain a limitation."
    ],
    "feedback": [
      "12 seats (2).",
      "20 seats (3).",
      "15 and 25 seats respectively (3); assumptions such as fixed costs, capacity or demand (2)."
    ]
  },
  {
    "lessonId": "jan-acca-nrv",
    "title": "Financial accounting: inventory valuation",
    "objective": "Apply the lower of cost and net realisable value on fictional units.",
    "reading": "An unsold item cost PKR 1,200 and can be sold for PKR 1,150 with selling costs PKR 100. NRV is PKR 1,050; the illustrative lower-of-cost-and-NRV amount is PKR 1,050. Work item by item unless applicable accounting guidance permits grouping.",
    "tasks": [
      "Item A: cost 900, expected selling price 1,100, selling costs 80. Calculate valuation.",
      "Item B: cost 1,400, selling price 1,300, selling costs 150. Calculate valuation.",
      "Calculate total value for one of each and total write-down from cost."
    ],
    "feedback": [
      "A NRV 1,020, value 900 (3).",
      "B NRV 1,150, value 1,150 (3).",
      "Total 2,050; write-down 250 from 2,300 (4)."
    ]
  },
  {
    "lessonId": "jan-acca-makebuy",
    "title": "Management accounting: relevant cost decision",
    "objective": "Separate avoidable cost, sunk cost and opportunity cost.",
    "reading": "A fictional workshop can produce a component for incremental material/labour PKR 220 per unit plus avoidable setup PKR 8,000 for 100 units; a supplier quotes PKR 310 per unit. A sunk equipment purchase is irrelevant to the narrow future cost comparison. Other factors such as quality and capacity still matter.",
    "tasks": [
      "Compare relevant costs for 100 units.",
      "If the freed capacity can earn PKR 4,000 contribution, include that opportunity cost in the make option.",
      "Explain why a sunk machine purchase is not a future incremental cost and state one non-financial factor."
    ],
    "feedback": [
      "Make 30k, buy 31k; make cheaper 1k (3).",
      "Adjusted make 34k, buy 31k; buy cheaper 3k (4).",
      "Sunk cost explanation (2), quality/reliability etc. (1)."
    ]
  },
  {
    "lessonId": "jan-acca-liquidity",
    "title": "Financial accounting: ratios and limitations",
    "objective": "Calculate and interpret liquidity ratios from a simple snapshot.",
    "reading": "Fictional current assets: cash PKR 40,000, receivables PKR 50,000 and inventory PKR 60,000; current liabilities PKR 100,000. Current ratio = 1.5; simplified quick ratio excluding inventory = 0.9. A balance sheet snapshot does not prove cash will be available when bills fall due.",
    "tasks": [
      "Recalculate after PKR 20,000 cash is used to pay current liabilities.",
      "Explain the change in each ratio.",
      "Identify two additional facts needed to assess short-term liquidity."
    ],
    "feedback": [
      "Assets 130k/liabilities 80k = 1.625; quick assets 70k/80k = .875 (4).",
      "Current ratio rises while quick ratio falls; denominator/numerator effect (3).",
      "Receivable timing, actual cash flow, due dates, inventory liquidity etc. (3)."
    ]
  },
  {
    "lessonId": "tech-python",
    "title": "Python: validation and aggregation lab",
    "objective": "Write a pure function and test boundaries using synthetic data.",
    "reading": "A function can return both accepted count and total for integers between 0 and 100. Validate before aggregation: in Python bool is a subclass of int, so type(x) is int rejects booleans. Avoid collecting or storing real learner marks.",
    "tasks": [
      "Implement summarize(values) returning (count,total) for accepted integer values.",
      "Test [], [0,100,101,-1,True,50] and ['50',2].",
      "Explain how the tests distinguish missing input from invalid data and why the function should not silently coerce strings."
    ],
    "feedback": [
      "Correct type and range checks (3); accumulates count and sum correctly (3).",
      "Expected (0,0), (3,150), (1,2) (3).",
      "Explains explicit input contract (1)."
    ]
  },
  {
    "lessonId": "tech-web",
    "title": "Web: accessible practice form lab",
    "objective": "Build and inspect a labelled responsive form with error feedback.",
    "reading": "Use semantic HTML: a fieldset and legend group related controls, labels identify inputs, a button submits. If validation fails, show a descriptive message and move attention to the field when appropriate. Use fictional study topics only; avoid real account or identity data.",
    "tasks": [
      "Create a local form with a topic, two practice modes and a submit button.",
      "Test keyboard navigation, visible focus and an empty required field at 360px and desktop width.",
      "Describe what validation must also be performed server-side if the mock becomes a real application."
    ],
    "feedback": [
      "Labelled semantic controls (3); required error feedback (2); keyboard/focus evidence (2); responsive layout (1); server checks and permission awareness (2)."
    ]
  },
  {
    "lessonId": "tech-sql",
    "title": "SQL: scoped join and duplicate counts",
    "objective": "Use a join without counting unrelated tenants or duplicated relationships.",
    "reading": "Use an offline disposable dataset: courses A and B in centre X, course A in centre Y. Active enrolment rows are X/A/e1, X/A/e2, X/B/e3, Y/A/e4; X/A/e5 is withdrawn. Joining on course code alone can mix centres. Join on centre and course key and filter active status.",
    "tasks": [
      "Write a SELECT returning counts per course for centre X, including courses with zero active records if present.",
      "Predict counts for A and B.",
      "Explain why query scoping is not a replacement for database authorization; propose a cross-centre negative test."
    ],
    "feedback": [
      "Correct composite join and active filtering (4); counts A=2, B=1 (2); zero-row handling via LEFT JOIN and COUNT(non-null key) (2); RLS negative test (2)."
    ]
  },
  {
    "lessonId": "tech-cloud",
    "title": "Cloud: simulated budget and expiry plan",
    "objective": "Design a bounded, offline cloud lab and calculate indicative fictional cost.",
    "reading": "A fictional lab costs 12 cost units per hour for compute and 3 per day for retained storage. Two hours of compute and one day of storage cost 27 units under these assumptions. Actual provider prices and permissions must be independently verified. No resources should be created in this exercise.",
    "tasks": [
      "Plan three two-hour lab runs with one day of storage each; calculate fictional total.",
      "Define an expiry action, maximum concurrent runs and a way to confirm resources are removed.",
      "Describe an access control rule and a response to missing cleanup evidence."
    ],
    "feedback": [
      "3×27=81 fictional units (3); expiry, concurrency, cleanup verification (4); scoped access and fail-closed escalation (3)."
    ]
  },
  {
    "lessonId": "tech-ml",
    "title": "AI: precision and recall worksheet",
    "objective": "Compute precision and recall from a fictional confusion matrix.",
    "reading": "A model detects a fictional fault: 12 true positives, 3 false positives, 8 false negatives, 77 true negatives. Precision = TP/(TP+FP); recall = TP/(TP+FN). Accuracy is (TP+TN)/total. Metrics measure different errors, not real model safety.",
    "tasks": [
      "Calculate precision, recall and accuracy.",
      "Explain which metric highlights missed faults.",
      "Suggest a change to evaluation that avoids leakage and reports limitations."
    ],
    "feedback": [
      "Precision 80%, recall 60%, accuracy 89% (6).",
      "Recall highlights missed positives (2).",
      "Independent holdout data, representative evaluation or group-specific analysis (2)."
    ]
  },
  {
    "lessonId": "tech-agent",
    "title": "Agentic AI: approval and replay tabletop",
    "objective": "Specify a narrow action contract with an exact review and replay check.",
    "reading": "A fictional assistant prepares lesson drafts. A publish request contains tenant, module, lesson ID, revision and request key. A server verifies current role, assignment, human approval of that exact revision, and idempotency. The assistant cannot assert approval on behalf of staff.",
    "tasks": [
      "Draw prepare → review → publish stages and list allowed data at each.",
      "Describe outcomes for a stale revision, a different tenant and an already processed request key.",
      "Write a synthetic test for approval revocation between preparation and execution."
    ],
    "feedback": [
      "Stages and separation of duties (3); deny stale and cross-tenant, return/reject duplicate without extra write (3); execution-time approval check and negative test (4)."
    ]
  }
];
export const januaryWorksheets:readonly JanuaryWorksheet[]=[...firstJanuaryWorksheets,...remainingJanuaryWorksheets];
export function worksheetFor(id:string){return januaryWorksheets.find(w=>w.lessonId===id);}
export function worksheetHandout(id:string):string|null{
 const w=worksheetFor(id),lesson=januaryPackLessons.find(l=>l.id===id),target=januaryTarget(id);
 if(!w||!lesson||!target)return null;
 // The learner version is assembled only from the public-to-learner exercise
 // fields. The separate formative tutor guidance is deliberately excluded.
 return ['UNIPATHWAY — LEARNER PRACTICE DRAFT',w.title,'Companion to: '+lesson.title,'Proposed topic: '+target.moduleHint,'Original independent preparation. Tutor must verify suitability before distribution; not an official examination or confirmed syllabus alignment.','Learning objective: '+w.objective,'Study notes:\n'+w.reading,'Practice tasks:\n'+w.tasks.map((t,i)=>(i+1)+'. '+t).join('\n\n'),'Reflection: What did you find difficult? What evidence would help you improve?'].join('\n\n');
}
