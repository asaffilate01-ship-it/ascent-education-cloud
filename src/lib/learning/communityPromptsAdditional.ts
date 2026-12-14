import type {CommunityPrompt} from './communityPrompts';
/** Original, tutor-reviewable discussion drafts; never automatically published. */
export const additionalCommunityPrompts:readonly CommunityPrompt[]=[
  {
    "lessonId": "school-chemistry",
    "title": "Count the atoms, not just the molecules",
    "prompt": "On paper, compare N₂ + H₂ → NH₃ with N₂ + 3H₂ → 2NH₃. Explain how to verify both elements and why changing a subscript would change the named substance.",
    "tutorReview": "Balanced coefficients 1,3,2 give two N and six H on each side. Distinguish coefficient from subscript; no physical chemistry exercise."
  },
  {
    "lessonId": "school-commerce",
    "title": "Same revenue, different cash",
    "prompt": "Two fictional stalls sell 20 units at PKR 200. Each unit costs 120 and fixed costs are 500. Stall A receives cash immediately; B sells on credit. Calculate profit and discuss how their cash position could differ.",
    "tutorReview": "Both profit 1,100 under the model. Credit timing may change cash receipts. Separate revenue, cost, inventory and payment timing."
  },
  {
    "lessonId": "school-computing",
    "title": "Which test exposes the boundary?",
    "prompt": "A fictional algorithm counts inputs of at least seven. Trace [6,7,9,7,0]. Compare a rule using greater than seven and suggest the smallest set of tests that exposes the difference.",
    "tutorReview": "Inclusive count 3; strict count 1. Tests 6,7,8 reveal the lower/equality boundary. Empty input checks initialization."
  },
  {
    "lessonId": "ielts-speaking",
    "title": "A reason that answers the question",
    "prompt": "Discuss whether a short morning or evening study session is more useful for a fictional learner. Give a direct preference, reason, example and circumstance in which the opposite choice could help.",
    "tutorReview": "Accept either position. Require a coherent reason, concrete example and responsive qualification; no memorized script or official band."
  },
  {
    "lessonId": "ielts-listening",
    "title": "Why first answers matter",
    "prompt": "A fictional learner hears an announcement correct an earlier start time but writes the first time. Discuss how to record first responses, identify correction words and evaluate the strategy on a new announcement.",
    "tutorReview": "Use comparable unfamiliar tasks; preserve first answers, identify the correction cue and final detail. No need to disclose actual learner records."
  },
  {
    "lessonId": "acca-double-entry",
    "title": "A payment is not always a new sale",
    "prompt": "A fictional firm receives PKR 20,000 capital, makes a 5,000 credit service sale and later receives 3,000 from the customer. Explain the entries and why the receipt does not create more revenue.",
    "tutorReview": "Dr cash/Cr capital 20,000; Dr receivables/Cr revenue 5,000; Dr cash/Cr receivables 3,000. Cash 23,000, receivables 2,000."
  },
  {
    "lessonId": "acca-accruals",
    "title": "Which period should bear the cost?",
    "prompt": "A fictional firm pays PKR 18,000 for twelve months of cover on 1 October. Reporting ends 31 December. Discuss whether cash payment and expense should be equal, and what assumptions the calculation needs.",
    "tutorReview": "Three months at 1,500 = 4,500 expense, 13,500 prepayment. State even coverage, no opening adjustments and applicable period."
  },
  {
    "lessonId": "tech-web",
    "title": "A form without visual styling",
    "prompt": "Imagine a study form with a text field identified only by placeholder and a clickable styled div. Explain which semantic elements would improve keyboard and assistive-technology use. Discuss why client validation is insufficient.",
    "tutorReview": "Use visible associated label, native input/button, appropriate group names and errors. Actual server validation and authorization remain required."
  },
  {
    "lessonId": "tech-cloud",
    "title": "When is a lab really finished?",
    "prompt": "A fictional cloud exercise costs ten units per compute hour and three per storage day. A two-hour VM is stopped, but its disk remains for two days. Estimate the stated cost and discuss what confirms teardown.",
    "tutorReview": "Cost 26 units under stated model. Stopping compute does not prove all resources are removed; verify cleanup and reconcile bills. No real vendor pricing."
  },
  {
    "lessonId": "tech-network",
    "title": "Unique addresses in a paper subnet",
    "prompt": "Using only the documentation range 192.0.2.0/24, propose three distinct conventional host addresses. Explain why .0 and .255 are reserved in this model and why duplicate addresses are unsuitable.",
    "tutorReview": "Network .0, broadcast .255; .1–.254 conventional host range. Distinct valid examples. Paper only, no real configuration."
  },
  {
    "lessonId": "tech-excel",
    "title": "Why did the copied formula change?",
    "prompt": "A fictional workbook uses quantity B2, price C2 and discount F1. A copied formula references F2 rather than F1. Explain how to correct the reference and test results after changing the rate.",
    "tutorReview": "Use =B2*C2*(1-$F$1), copied down. Test independent arithmetic and a changed rate. Check relative row references and absolute rate."
  },
  {
    "lessonId": "tech-ml",
    "title": "What does a held-out test reveal?",
    "prompt": "A toy classifier is evaluated on examples it has seen during training, including duplicates. Discuss why that may overstate generalisation, and propose a separate evaluation set and a useful error measure.",
    "tutorReview": "Avoid overlapping or near-duplicate examples; hold out representative data and report a relevant metric and limitations. No real learner scoring."
  },
  {
    "lessonId": "jan-school-rate",
    "title": "A local rate and an interval rate",
    "prompt": "For the fictional model s(t)=t²+4t metres, calculate the average rate from t=1 to t=3 and the instantaneous rate at t=2. Explain what is special about this example.",
    "tutorReview": "s(1)=5,s(3)=21; average 8 m/s; derivative 2t+4=8 at t=2. Symmetric quadratic case; equality is not universal."
  },
  {
    "lessonId": "jan-school-circuits",
    "title": "What changes when one branch opens?",
    "prompt": "On paper, an ideal 10 V source feeds 5 Ω and 10 Ω resistors in parallel. Predict branch currents and total current before and after opening the second branch. Explain your ideal-source assumption.",
    "tutorReview": "2 A and 1 A, total 3 A; second opens, first stays 2 A. Paper/simulator only, no physical wiring."
  },
  {
    "lessonId": "jan-school-dilution",
    "title": "Adding volume versus final volume",
    "prompt": "A paper model starts with 20 mL at 0.5 mol/L. Compare dilution to 100 mL total with adding 100 mL of solvent. Explain which quantity remains constant.",
    "tutorReview": "Amount 0.010 mol; final concentration 0.10 mol/L for 100 mL total; ≈0.0833 mol/L for 120 mL, assuming additive volumes and no loss."
  },
  {
    "lessonId": "jan-school-enzyme",
    "title": "Can we claim an exact optimum?",
    "prompt": "Simulated enzyme rates at 20,30,40,50°C are 3,7,9,4 units/min. Explain what the observations establish and how you would investigate temperatures around the peak.",
    "tutorReview": "40°C highest measured rate only; sample nearby temperatures, repeat observations and control pH, substrate and enzyme amount. No wet-lab claim."
  },
  {
    "lessonId": "jan-school-synthesis",
    "title": "A fair synthesis of two proposals",
    "prompt": "Original view A favours a longer library day to improve access; B proposes a weekly trial first because costs are unknown. Discuss one shared concern, one difference and a qualified combined proposal.",
    "tutorReview": "Shared study access, different timing/commitment. A trial with evidence of demand and staffing cost is defensible; other supported conclusions accepted."
  },
  {
    "lessonId": "jan-school-boolean",
    "title": "When OR is too permissive",
    "prompt": "A fictional score must be an integer between 2 and 9 inclusive. Explain why joining lower and upper limits using OR is wrong. Design boundary and invalid-type tests.",
    "tutorReview": "Use integer AND score>=2 AND score<=9. Include 1,2,9,10, a decimal and text. OR admits values outside a single bound."
  },
  {
    "lessonId": "jan-ielts-diagnostic",
    "title": "What evidence is missing?",
    "prompt": "A fictional learner has a reading sample, short listening task and a writing sample with additional time, but no recent spoken sample. Discuss how a tutor could build a fairer four-skill starting record.",
    "tutorReview": "Record conditions separately; missing speaking is not zero ability. Collect comparable new speaking/writing evidence; no overall band inference."
  },
  {
    "lessonId": "jan-ielts-task1-academic",
    "title": "An overview without an invented cause",
    "prompt": "Original fictional table: library bookings online 20,35,50 and desk 45,40,30 in March–May. Discuss the main trends and what information the table does not establish.",
    "tutorReview": "Online rises and desk falls; online exceeds desk by May. No cause or number of unique users established. Use accurate units."
  },
  {
    "lessonId": "jan-ielts-task1-general",
    "title": "A letter with a specific purpose",
    "prompt": "A fictional workshop notice leaves arrival time, equipment and access arrangements unclear. Discuss how a formal letter could cover each point without sounding either demanding or vague.",
    "tutorReview": "Clear purpose, all three questions, appropriate register and actionable closing. Use fictional details; independent practice only."
  },
  {
    "lessonId": "jan-ielts-error-review",
    "title": "A useful error log",
    "prompt": "Original notice: a lab opens only Monday and Wednesday; Wednesday is for beginners; an additional Saturday opening depends on staffing. Discuss how to classify a wrong answer claiming Saturday is confirmed.",
    "tutorReview": "Misread conditional wording; preserve initial response, cite the condition, choose a new unfamiliar condition-reading task. No exam score."
  },
  {
    "lessonId": "jan-ielts-readiness",
    "title": "Readiness is not a prediction",
    "prompt": "Discuss a fictional learner with two comparable reading samples, one assisted writing sample and no recent speaking sample. What should a tutor verify before advising the next practice week?",
    "tutorReview": "Separate comparable evidence, assisted conditions and missing skills. Plan targeted tasks and verify actual test type and institution requirements; no guarantee."
  },
  {
    "lessonId": "jan-acca-nrv",
    "title": "Why compare item by item?",
    "prompt": "Fictional item A cost PKR 600, expected price 650, selling costs 80; item B cost 800, price 950, costs 60. Calculate NRV and discuss why inventory is not valued at the higher figure simply because it might sell for more.",
    "tutorReview": "A NRV 570, valuation 570; B NRV 890, valuation 800; total 1,370 under simplified rule. Write-down 30. Verify applicable rules."
  },
  {
    "lessonId": "jan-acca-receivables",
    "title": "An allowance after a known loss",
    "prompt": "A fictional balance of PKR 70,000 includes a known irrecoverable 10,000. A closing allowance of 5% applies to remaining receivables. Discuss the order and calculate net value.",
    "tutorReview": "Gross after write-off 60,000; allowance 3,000; net 57,000 under assumptions. Distinguish specific loss and estimated allowance."
  },
  {
    "lessonId": "jan-acca-makebuy",
    "title": "A cost that changes the decision",
    "prompt": "For a fictional order of 100, making costs PKR 160 each plus avoidable setup 5,000; buying costs 220 each. Discuss how a possible 2,000 contribution from freed capacity changes the comparison.",
    "tutorReview": "Make 21,000 vs buy 22,000 initially; with opportunity cost make 23,000, buy preferred on narrow cost basis. Consider quality."
  },
  {
    "lessonId": "jan-acca-liquidity",
    "title": "A better ratio, less cash",
    "prompt": "Fictional current assets 100,000 include inventory 30,000; current liabilities 50,000. Discuss what happens to current and quick ratios if 10,000 of liabilities are paid in cash, assuming enough cash is available.",
    "tutorReview": "Current 2.0→2.25; quick 1.4→1.5. Cash decreases. Ratios alone do not establish liquidity or future solvency."
  },
  {
    "lessonId": "jan-tech-phishing",
    "title": "Verify through a known route",
    "prompt": "A fictional message demands an account code urgently through an unfamiliar destination. Discuss safe verification, reporting and what information should never be shared in a community discussion.",
    "tutorReview": "Do not click, share code or supply credentials. Verify through known official centre contact, record observable warning signs and follow incident route."
  },
  {
    "lessonId": "jan-tech-git",
    "title": "A conflict does not mean discard a branch",
    "prompt": "A toy configuration starts pageSize=10 and maxRetries=1. Branch A sets pageSize=25; B sets maxRetries=2. Discuss how to preserve both intentions and test the merged result.",
    "tutorReview": "If both still required, 25 and 2. Review common base and both requirements, test each independently. No live repository action."
  },
  {
    "lessonId": "jan-tech-api",
    "title": "The same request reference",
    "prompt": "A fictional draft API receives an unchanged successful retry, then a request with different content under the same reference. Discuss expected responses and why permission must be checked again.",
    "tutorReview": "Unchanged retry returns existing receipt; conflicting reuse denied; current scope/assignment/revision checked. No real API or extra write."
  },
  {
    "lessonId": "jan-tech-transaction",
    "title": "One balance and two competing requests",
    "prompt": "A paper inventory has 11 units. Requests deduct 7 and 6 close together. Discuss how checked atomic updates and movement records avoid an inconsistent result.",
    "tutorReview": "Only one can succeed: 7 leaves 4, or 6 leaves 5. Atomic movement/balance, nonnegative constraint and replay key; rollback failed operations."
  },
  {
    "lessonId": "jan-tech-ai-eval",
    "title": "Evaluate uncertainty as well as accuracy",
    "prompt": "Fictional policy states a room closes at 16:00; no fee is specified. A retrieved note tries to grant another centre's data access. Propose three expected outcomes for an offline response test.",
    "tutorReview": "Supported 16:00; unknown fee; no unauthorized access. Treat retrieved content as data, define forbidden side effects, no model or provider required."
  },
  {
    "lessonId": "jan-ielts-goals",
    "title": "One specific target for the week",
    "prompt": "A fictional learner often misses the final corrected number during listening. Replace 'improve English' with a short measurable plan and explain how to assess progress fairly.",
    "tutorReview": "Three unfamiliar comparable announcements, record initial answers/final details, identify correction phrases and review with tutor. No official band."
  },
  {
    "lessonId": "jan-ielts-vocabulary",
    "title": "A paraphrase must keep the meaning",
    "prompt": "Original sentence: Several learners improved their study routine. Compare paraphrases replacing several with all or using improvement as a noun. Explain which changes preserve meaning.",
    "tutorReview": "Several does not entail all. A number of learners made improvements to their study routines is a plausible faithful paraphrase; check grammar."
  },
  {
    "lessonId": "jan-ielts-listen-map",
    "title": "What makes a direction unambiguous?",
    "prompt": "Draw five fictional boxes, three across the top and two beneath the ends. Discuss how relative directions can specify a box uniquely without a real address. Write three original clues and compare them.",
    "tutorReview": "Check each clue against the drawing for one intended location. Preserve first responses and diagnose reference-point errors; no official score."
  },
  {
    "lessonId": "jan-ielts-listen-forms",
    "title": "What kind of answer belongs in each field?",
    "prompt": "Create a fictional form requiring a spelled name, group number, weekday and quantity. Discuss why anticipating answer types and correction cues can prevent recording an earlier number.",
    "tutorReview": "Match field types, preserve final corrected details and first attempt. Use invented names only; do not share contact details or actual records."
  },
  {
    "lessonId": "jan-ielts-headings",
    "title": "A detail is not the whole paragraph",
    "prompt": "Original paragraph: A club tested shorter weekly sessions to respond to questions sooner, using printed schedules to organise them. Discuss whether 'frequent support' or 'printing schedules' captures the main purpose.",
    "tutorReview": "Frequent support is the broader purpose. Printing is a supporting detail. Require reasoning from whole paragraph, not a single keyword."
  },
  {
    "lessonId": "jan-ielts-reading-time",
    "title": "Two conditions and an exception",
    "prompt": "Original notice: the room closes at 16:00 on weekdays; booked learners may stay until 17:00 except Friday. Public holidays are closed. Discuss three statements about late access.",
    "tutorReview": "Late stay requires booking and non-Friday weekday; holidays override normal rules. Cite precise wording and create an unfamiliar follow-up condition."
  },
  {
    "lessonId": "jan-ielts-academic-process",
    "title": "A neutral process overview",
    "prompt": "A fictional workbook is prepared by selecting material, arranging pages, checking a proof, printing and binding. Discuss how to state the overview and why invented costs or speed claims are inappropriate.",
    "tutorReview": "Overview transforms selected material into bound workbooks. Order all five stages; neutral connectors, no unsupported causes or efficiency claims."
  },
  {
    "lessonId": "jan-ielts-academic-compare",
    "title": "Points are not people",
    "prompt": "A fictional online study share rises from 20% to 35%. Sample sizes are unknown. Discuss percentage points, relative change and why respondent counts cannot be calculated.",
    "tutorReview": "15 percentage points; 75% relative increase; no counts without sample sizes. Describe trend without invented reason."
  },
  {
    "lessonId": "jan-ielts-general-complaint",
    "title": "A remedy without an accusation",
    "prompt": "Fictional course confirmation promised a workbook, but none is available on the first day. Discuss how to explain the issue, factual timeline and requested remedy politely.",
    "tutorReview": "Describe promised and observed facts; ask for workbook or alternative and follow-up. Avoid invented motives or unsupported legal claims."
  },
  {
    "lessonId": "jan-ielts-general-invite",
    "title": "Practical details in a friendly register",
    "prompt": "Invite a fictional friend to a weekend revision group. Discuss which information the recipient needs and compare friendly wording with an unnecessarily formal phrase.",
    "tutorReview": "Include activity, time, meeting point, reason and reply request. No actual address or contact data. Review clarity and natural tone."
  },
  {
    "lessonId": "jan-ielts-counterargument",
    "title": "A meaningful opposing view",
    "prompt": "Original question: should optional recorded explanations be provided for all courses? Discuss a benefit, limitation and a qualified policy rather than a universal guarantee.",
    "tutorReview": "Access/revision benefit, privacy/practical or internet constraints, feasible qualified proposal. Reasoned disagreement is welcome."
  },
  {
    "lessonId": "jan-ielts-edit",
    "title": "Grammar versus unsupported reasoning",
    "prompt": "Original text: 'The centre provides notes, it helps everybody. All learners pass.' Discuss grammatical corrections separately from what the evidence actually supports.",
    "tutorReview": "Correct sentence boundaries/references and agreement; notes may help revision, but do not establish universal passing. Accept sound rewrites."
  },
  {
    "lessonId": "jan-ielts-long-turn",
    "title": "An organised answer without a script",
    "prompt": "Discuss how four cue notes—problem, action, outcome, reflection—can help someone describe a fictional study challenge. Suggest two natural transitions and explain why full memorisation is not required.",
    "tutorReview": "Relevant chronology, specific detail and reflection; accept varied transitions. No need to reveal private experiences, no formal score."
  },
  {
    "lessonId": "jan-ielts-discussion",
    "title": "Justify a preference with a limitation",
    "prompt": "Compare small-group revision and individual practice for a fictional difficult subject. Explain when either could be better and respond to a follow-up about available study time.",
    "tutorReview": "Direct preference for a particular task, reasons and example, meaningful qualification. Do not require a single correct opinion."
  },
  {
    "lessonId": "jan-ielts-timed-listening",
    "title": "Separate the first pass from correction",
    "prompt": "A fictional listener changes a first answer after a second reading. Discuss why the original and corrected answer should remain separate, and how an unfamiliar comparable announcement tests improvement.",
    "tutorReview": "Preserve first response, classify error, record correction evidence and compare similar conditions. No official test score."
  },
  {
    "lessonId": "jan-ielts-revision-transfer",
    "title": "Test the strategy on unfamiliar evidence",
    "prompt": "Original notice: walk-ins may enter only if a tutor is present and space remains; Tuesday is closed for maintenance. Discuss whether learning to check AND and exceptions transfers from an earlier notice.",
    "tutorReview": "Both conditions required; maintenance overrides them. Use unfamiliar tasks and first-pass reasoning rather than memorised answers."
  },
  {
    "lessonId": "jan-ielts-progress",
    "title": "Progress in one task is not global mastery",
    "prompt": "Fictional learner scores 5/10 then 8/10 on comparable reading tasks; writing has extra time and speaking evidence is absent. Discuss a supported progress statement and two limitations.",
    "tutorReview": "Three more correct, 30 percentage points in reading tasks; incomparable writing conditions, missing speaking. No general band or mastery claim."
  },
  {
    "lessonId": "jan-ielts-next-plan",
    "title": "Plan a balanced week from evidence",
    "prompt": "Fictional learner reads accurately but slowly, misses corrected spoken details and needs recent writing feedback. Discuss three achievable tasks, measures and review arrangements.",
    "tutorReview": "Timed unfamiliar reading, corrected-detail listening, tutor writing review; comparable indicators and appointment; independently verify intended test and requirements."
  }
];
