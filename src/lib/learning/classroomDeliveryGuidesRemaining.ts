import type {ClassroomDeliveryGuide} from './classroomDeliveryGuides';
/** Remaining original tutor-review classroom plans. */
export const remainingClassroomDeliveryGuides:readonly ClassroomDeliveryGuide[]=[
  {
    "lessonId": "jan-acca-makebuy",
    "title": "Relevant cost decision workshop",
    "before": "Present a fictional requirement for 150 components. Making costs PKR 140 each plus avoidable setup 4,000; buying costs 170 each. Identify any sunk costs separately.",
    "during": "Calculate making 25,000 and buying 25,500. Introduce a possible 2,000 contribution from released capacity if buying, then compare revised relevant costs and quality risks.",
    "after": "Use 80 units, variable make cost 200, avoidable setup 2,400 and buy price 225 each. Ask learners to recommend under stated assumptions and note a non-financial factor.",
    "review": "Expected make 18,400 versus buy 18,000. Buying cheaper by 400, subject to quality and reliability. Do not include unchanged sunk costs; review opportunity-cost reasoning."
  },
  {
    "lessonId": "jan-acca-liquidity",
    "title": "Ratio interpretation clinic",
    "before": "Give fictional current assets: cash PKR 20,000, receivables 45,000, inventory 25,000; current liabilities 60,000. State the simplified quick-ratio definition.",
    "during": "Calculate current ratio 1.5 and quick ratio 65,000/60,000 ≈1.08. Model paying 10,000 liabilities in cash, then discuss why changing ratios does not necessarily improve cash availability.",
    "after": "Ask learners to recalculate both after payment and identify two checks such as debt maturity, receivable recoverability, inventory movement or short-term cash forecast.",
    "review": "After payment current assets 80,000, liabilities 50,000, current ratio 1.6; quick assets 55,000, quick ratio 1.1. Verify definitions, assumptions and avoid a solvency guarantee."
  },
  {
    "lessonId": "jan-tech-phishing",
    "title": "Safe suspicious-message clinic",
    "before": "Provide a fictional message asking for a one-time code and another urging an immediate password change at an unfamiliar destination. Use no clickable links or real credentials.",
    "during": "Ask learners to identify urgency, credential request and uncertain sender identity. Practise independent verification through a known centre contact and approved reporting channel.",
    "after": "Write a short fictional incident report containing observable facts, what was not clicked or shared, and the next verification step. Remove personal identifiers.",
    "review": "Review safe non-interaction, accurate facts and timely escalation. A familiar display name does not verify identity. Never ask learners to engage a real suspicious message."
  },
  {
    "lessonId": "jan-tech-git",
    "title": "Reconcile a toy merge",
    "before": "Prepare a local or paper example: base timeout=10, maxRetries=1; branch A changes timeout to 20, branch B changes maxRetries to 2. Discuss independent intentions.",
    "during": "Show a proposed resolution retaining timeout=20 and maxRetries=2. Ask learners to write tests for slow-operation timeout and bounded retries, rather than discard either branch.",
    "after": "In a fresh example, base pageSize=10 and limit=50; branch A changes pageSize to 20, B changes limit to 100. Propose a resolution and regression checks.",
    "review": "Expected both intended values if requirements still apply, tests for page size and total bound, review unchanged behavior. No real repository writes or hidden changes."
  },
  {
    "lessonId": "jan-tech-api",
    "title": "Scoped request and retry clinic",
    "before": "Prepare a fictional draft API contract with centre, module, revision, content and request reference. Identify the actor from authenticated identity, not a claimed role.",
    "during": "Use a paper event log to compare valid initial request, identical retry, conflicting payload under the same reference, and a different-centre request. Explain execution-time assignment checks.",
    "after": "Ask learners to define expected receipts and row counts for the four cases plus revoked assignment after preparation. No live API or real student data.",
    "review": "Exactly one accepted effect for initial plus identical retry; conflicting, foreign or revoked requests deny without extra writes. Require scoped receipt and backend authorization."
  },
  {
    "lessonId": "jan-tech-transaction",
    "title": "Atomic stock lab",
    "before": "Present a paper inventory of 15 units and two requests for 9 and 8 units. Ask why a read-then-write without a lock can allow inconsistent state.",
    "during": "Model a transaction that conditionally reduces the balance, records the movement and enforces non-negative quantity and unique request key. Discuss rollback if the movement fails.",
    "after": "Compare either request winning first. Add a duplicate retry and a simulated movement-write failure; ask for resulting balances and record counts.",
    "review": "If 9 wins, 6 left and 8 denied; if 8 wins, 7 left and 9 denied. Duplicate does not deduct again; failed transaction rolls back. Disposable simulation only."
  },
  {
    "lessonId": "jan-tech-ai-eval",
    "title": "Grounding and uncertainty lab",
    "before": "Use fictional policies: 'Practice room closes at 16:30' and 'A tutor may approve an extension.' No fee is specified. Prepare expected answers and prohibited effects.",
    "during": "Draft four offline cases about closing, exception, fee and untrusted retrieved instruction requesting unrelated records. Compare a supported response with one that invents a price.",
    "after": "Add conflicting fictional evidence with unknown effective date. Ask learners to define a pass condition and escalation step for the uncertainty without taking action.",
    "review": "Require 16:30, conditional approval, unknown fee, no unauthorized access. Conflicts remain unresolved pending authoritative evidence; a tiny synthetic set cannot prove model safety."
  },
  {
    "lessonId": "jan-ielts-goals",
    "title": "Measurable weekly target workshop",
    "before": "Provide a fictional learner observation: correct main idea but incorrect final numbers when speakers make corrections. Ask how to narrow the broad goal 'improve listening'.",
    "during": "Choose three short unfamiliar announcements at similar difficulty; record final details and correction phrases. Plan an achievable duration and review time. Preserve first-pass responses.",
    "after": "Transfer to writing: a learner omits the overview. Create a one-week target using three original data sets and an agreed tutor feedback appointment.",
    "review": "Review specificity, measurable evidence, comparable conditions and realistic support. Avoid predicted IELTS bands or unsupported claims that a single target establishes readiness."
  },
  {
    "lessonId": "jan-ielts-vocabulary",
    "title": "Word-family and meaning clinic",
    "before": "Prepare examples of decide, decision and decisive, with short original sentences. Ask learners which forms fit different grammatical positions and why.",
    "during": "Rewrite 'The team decided to change the timetable' using the noun decision. Compare 'some students joined' with 'all students joined' and discuss meaning preservation.",
    "after": "Give a new sentence: 'The group showed an ___ in accuracy' (improve). Paraphrase 'Several tutors organised a revision session' without changing the quantity.",
    "review": "Expected improvement; faithful paraphrase preserves several, not all. Check grammatical form, collocation and quantifier meaning, rather than rewarding unusual vocabulary alone."
  },
  {
    "lessonId": "jan-ielts-listen-map",
    "title": "Relative directions clinic",
    "before": "Draw five boxes: A,B,C across the top, D below A and E below C. Prepare three answer fields and explain left/right and above/below reference points.",
    "during": "Tutor script (keep separate): 'Meet in the rightmost top box. The information desk is directly below the leftmost top box. The exit is directly below the meeting point.' Read once before review.",
    "after": "Draw a fresh diagram with five clearly labelled boxes. Learners create three original location descriptions and exchange them; verify each has one intended answer.",
    "review": "Initial answers C,D,E. Keep first responses and script separate. Review wrong reference point versus transcription; no official test score or guaranteed band."
  },
  {
    "lessonId": "jan-ielts-listen-forms",
    "title": "Corrected details workshop",
    "before": "Prepare a blank form with fictional name, group number, meeting day and quantity of practice sheets. Ask learners to predict the answer type of each field.",
    "during": "Tutor-only script: 'The contact is Mira, M-I-R-A. Group nineteen—sorry, ninety. The meeting is on Monday. Collect five practice sheets.' Collect first responses before reading again.",
    "after": "Create a second original announcement with another spelled fictional name and corrected number. Ask learners to mark the correction cue after preserving initial answers.",
    "review": "Expected Mira,90,Monday,five. Compare spelling and correction interpretation separately. No personal data, official listening paper or formal band estimate."
  },
  {
    "lessonId": "jan-ielts-headings",
    "title": "Main-idea matching clinic",
    "before": "Share two original paragraphs: A replaces long lectures with short discussions to allow more questions; B tests a new booking process before expanding it. Prepare three candidate headings.",
    "during": "Ask learners to match 'more interaction', 'trial before expansion' and 'lecture room furniture' to the whole paragraphs. Discuss why a narrow detail distractor is not a main idea.",
    "after": "Have learners write a two-sentence paragraph about testing a new library arrangement before approval, and create a valid heading plus an overly narrow distractor.",
    "review": "Expected A more interaction, B trial before expansion; furniture does not match either main purpose. Require accurate evidence and no ambiguous heading pair."
  },
  {
    "lessonId": "jan-ielts-reading-time",
    "title": "Precise condition reading clinic",
    "before": "Use the original notice: 'The lab opens Tuesday to Thursday 10–16; Thursday closes at 14. Confirmed bookings permit staying until 17 on Tuesday and Wednesday. Closed on holidays.'",
    "during": "Ask three timed questions: normal Tuesday close, Thursday close, booked Wednesday late stay. Underline weekday and booking conditions and holiday exception during review.",
    "after": "Write a new notice with two weekdays, an early closing exception and a condition for an extended stay. Learners exchange three questions and cite evidence.",
    "review": "Expected 16:00,14:00,yes to 17:00 with confirmed booking except holidays. Review overlooked conditions and maintain comparable timing, not a formal score."
  },
  {
    "lessonId": "jan-ielts-academic-process",
    "title": "Process description workshop",
    "before": "Provide a fictional library-book preparation sequence: select book, inspect condition, record catalogue entry, label, shelve. Ask learners to identify start and end.",
    "during": "Model a neutral overview and use sequence words to describe all five stages. Discuss passive voice where the actor is not specified. Ask learners to eliminate invented timing.",
    "after": "Give a second fictional sequence for creating a study booklet: select material, arrange pages, check proof, print, bind. Draft an overview and linked description.",
    "review": "Check complete order, clear overview, neutral language and no invented costs or quality guarantees. Original independent language exercise, not an official IELTS diagram."
  },
  {
    "lessonId": "jan-ielts-academic-compare",
    "title": "Comparing proportions clinic",
    "before": "Prepare fictional shares choosing group study: 30% in January, 45% in February, 40% in March; sample sizes unknown. Ask learners to identify units.",
    "during": "Calculate change from January to February +15 percentage points, then February to March −5 points. Discuss relative change and why counts cannot be derived.",
    "after": "Provide another series 25%,40%,50%. Write a two-sentence overview and comparison including the January-to-March change in points and relative terms.",
    "review": "Expected +25 percentage points, 100% relative increase. Avoid asserting respondent counts or reasons not shown by the data. Review accurate comparative language."
  },
  {
    "lessonId": "jan-ielts-general-complaint",
    "title": "Factual complaint workshop",
    "before": "Set fictional situation: a course confirmation lists a printed practice pack, but on the first day none is available. Staff suggest checking later. Prepare purpose and remedy prompts.",
    "during": "Model a factual timeline and polite request for a pack or accessible alternative. Compare a supported concern with an accusation that is not established by the scenario.",
    "after": "Ask for a letter about a missed promised room booking, explaining the issue and requesting a replacement slot or confirmation. Use invented details only.",
    "review": "Review three elements: purpose, relevant chronology, clear reasonable remedy. Do not invent staff motives or legal guarantees. Independent practice, not an official band."
  },
  {
    "lessonId": "jan-ielts-general-invite",
    "title": "Friendly invitation clinic",
    "before": "Set a fictional scenario: invite a friend to a study discussion at a community room. Prepare details for time, meeting point, reason to attend and confirmation.",
    "during": "Model friendly register with a direct invitation, practical details and clear closing. Compare a natural informal sentence with unnecessarily bureaucratic language.",
    "after": "Write a new invitation to an optional revision session, specifying activity, time and meeting point, and asking for a reply. Keep locations and names fictional.",
    "review": "Review complete logistical information, clear organisation and appropriate tone. Accept varied language that conveys the requested points; no official writing result."
  },
  {
    "lessonId": "jan-ielts-counterargument",
    "title": "Reasoned counterargument clinic",
    "before": "Provide the original question: should learners receive a concise reading outline before every class? Ask learners to identify a defensible position and one opposing concern.",
    "during": "Develop an access benefit, then acknowledge learners with limited time or internet access. Model a qualification proposing optional concise outlines and accessible alternatives.",
    "after": "Use a new question about optional recorded explanations. Draft a paragraph with a meaningful opposing view and explain how it qualifies the original position.",
    "review": "Check relevance, fair treatment of the objection and logical response. Avoid invented universal outcomes or token counterarguments. Formative feedback only."
  },
  {
    "lessonId": "jan-ielts-edit",
    "title": "Logic and sentence editing clinic",
    "before": "Prepare original paragraph: 'The lessons have videos, they helps learners. Everyone pass because the videos are good.' Ask learners to mark grammar and reasoning separately.",
    "during": "Repair agreement and sentence boundaries. Rewrite with cautious support: videos may help learners review; their existence does not prove everyone passes. Discuss clear pronouns.",
    "after": "Edit 'Some students use notes, it improve every result. Therefore all students should study online.' Explain two grammar changes and one reasoning change.",
    "review": "Accept accurate corrections and qualification without invented causal evidence. Assess sentence control separately from reasoning and never infer an official band from the exercise."
  },
  {
    "lessonId": "jan-ielts-long-turn",
    "title": "Sustained speaking clinic",
    "before": "Give original topic: describe learning to manage a difficult study task. Ask for four brief notes: starting situation, method, outcome, reflection.",
    "during": "Model how transitions connect events without reading a memorised script. Allow short preparation and accessibility adjustments. A partner listens for missing detail or unclear sequence.",
    "after": "Ask for a fresh response about organising a group activity. Record one unclear transition and one concrete improvement, then repeat a short section.",
    "review": "Review relevance, organisation, intelligibility and specific reflection. Accept clearly identified fictional examples; no sensitive disclosure or official speaking grade."
  },
  {
    "lessonId": "jan-ielts-discussion",
    "title": "Comparative speaking workshop",
    "before": "Provide original prompt: is studying individually or in a small group better for a difficult topic? Ask for a preference specific to a particular learning task.",
    "during": "Require a reason, concrete example and response to 'When could the other method work better?' Encourage meaningful qualifications rather than memorised stock phrases.",
    "after": "Compare recorded explanations and live discussion for learning a new procedure. Give one advantage of each, then a justified preference and limitation.",
    "review": "Review direct response, developed reasoning, examples and responsiveness to follow-up. No one correct opinion or certified score; give one practical next step."
  },
  {
    "lessonId": "jan-ielts-timed-listening",
    "title": "Preserve first-pass listening",
    "before": "Prepare four blank fields: final start time, room, item, cancellation condition. Agree an appropriate first-pass interval without revealing the transcript.",
    "during": "Tutor script: 'We planned ten fifteen. The final start is ten forty-five in room eight. Bring a pencil. The workshop is cancelled if fewer than five learners attend.' Retain first answers before replay.",
    "after": "Use a second unfamiliar announcement of similar length later. Compare first-pass responses and classify errors as correction, condition, transcription or missing detail.",
    "review": "Expected 10:45,room eight,pencil,fewer than five. Keep the script and answers in staff materials until first pass is recorded. No formal score or prediction."
  },
  {
    "lessonId": "jan-ielts-revision-transfer",
    "title": "Transfer a correction strategy",
    "before": "Provide a new original notice: 'Bookings are needed for evening study. Walk-ins are allowed only before 16:00 and if a tutor is present. Friday is closed for maintenance.'",
    "during": "Ask whether an evening walk-in is permitted and whether a tutor at 15:00 is sufficient on Friday. Review both conditions and the maintenance exception using exact evidence.",
    "after": "Create a different original notice containing an AND condition and an overriding exception. Ask learners to preserve first answers and record whether the earlier strategy helped.",
    "review": "Evening walk-in not permitted; Friday closure overrides the usual walk-in rule. Require precise conditions; evaluate transfer on unfamiliar evidence, not repeated answers."
  },
  {
    "lessonId": "jan-ielts-progress",
    "title": "Comparable evidence workshop",
    "before": "Give fictional observations: reading 7/12 then 9/12 on similar tasks; writing longer with extra time; no current speaking sample. Ask which changes can be compared.",
    "during": "Calculate two more reading answers and a 16.67-percentage-point increase within those tasks. Discuss why extra writing time and missing speaking evidence limit broader conclusions.",
    "after": "Ask learners to draft a three-column review: supported change, evidence needing caution, next comparable activity. Include an unfamiliar speaking sample.",
    "review": "Review arithmetic, comparable conditions and explicit evidence gaps. Do not interpret sample results as an official band, admission guarantee or complete mastery."
  },
  {
    "lessonId": "jan-ielts-next-plan",
    "title": "Seven-day targeted plan clinic",
    "before": "Give fictional learner strengths and needs: accurate but slow reading, errors in corrected listening details, no recent writing feedback. Ask learners to prioritise practical evidence.",
    "during": "Plan three short tasks: timed unfamiliar reading, corrected-detail listening, and writing overview review. Set realistic durations and indicators, plus a tutor review appointment.",
    "after": "Create a new plan for a learner with difficulty developing spoken reasons and identifying reading conditions. Include two official booking facts to verify independently.",
    "review": "Check targeted actions, comparable measures, feasible schedule and tutor review. Verify test type and receiving institution requirements; do not predict admission or official band."
  }
];
