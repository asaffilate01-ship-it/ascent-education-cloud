import type {JanuaryWorksheet} from './januaryWorksheets';

/** Original supplementary practice, extending the existing pack without changing lesson IDs or release gates. */
export const remainingJanuaryWorksheets:readonly JanuaryWorksheet[]=[
  {
    "lessonId": "school-computing",
    "title": "Trace a selection algorithm",
    "objective": "Trace a count and test an inclusive boundary.",
    "reading": "A fictional library offers a reading badge for at least five completed books. For each count in a list, the algorithm adds one to eligible if count >= 5. A trace table should record the input, condition and accumulator after each iteration. No real learner records are used.",
    "tasks": [
      "Trace counts 4, 5, 6, 0, 5 from an initial eligible count of zero.",
      "Repeat with count > 5 and explain the changed boundary.",
      "Choose an empty-list test and predict the result."
    ],
    "feedback": [
      "Accumulator 0,1,2,2,3 (4).",
      "Only 6 qualifies, count 1; equality excluded (4).",
      "Empty list gives zero (2)."
    ]
  },
  {
    "lessonId": "acca-controls",
    "title": "Control failure and cash reconciliation",
    "objective": "Distinguish preventive controls, detective checks and exceptions.",
    "reading": "A fictional shop records deposits of PKR 24,000. The bank shows PKR 21,500. A separate receipt shows PKR 2,000 deposited after the statement cutoff, and bank charges are PKR 500 not yet in the ledger. Timing and charges may explain differences; investigate before concluding misconduct.",
    "tasks": [
      "Reconcile the stated ledger receipts to the bank figure.",
      "Propose a preventive control for refunds and a detective control for deposits.",
      "Explain how the reviewer should handle an unexplained difference."
    ],
    "feedback": [
      "24,000 minus 2,000 timing and 500 charge = 21,500 (4).",
      "Independent refund approval and bank reconciliation or equivalent (4).",
      "Retain evidence, escalate unresolved exception; do not assume misconduct (2)."
    ]
  },
  {
    "lessonId": "tech-network",
    "title": "Plan a documentation-only IPv4 subnet",
    "objective": "Identify subnet addresses and check a fictional allocation.",
    "reading": "A /24 has eight host bits and conventionally reserves its first and last addresses for network and broadcast. The address range 203.0.113.0/24 is reserved for documentation. Use it only on paper or an isolated simulator; do not configure a production network.",
    "tasks": [
      "Identify the network, broadcast and conventional usable host range.",
      "Choose three different ordinary host addresses for fictional clients.",
      "Explain why assigning the same IP to two hosts or using .255 is unsuitable."
    ],
    "feedback": [
      "203.0.113.0; .255; .1–.254 (4).",
      "Any three unique hosts in range (3).",
      "Duplicate addressing conflicts; broadcast reserved (3)."
    ]
  },
  {
    "lessonId": "tech-excel",
    "title": "Spreadsheet: absolute discount rate",
    "objective": "Build a repeatable formula and check values independently.",
    "reading": "Enter fictional quantities 4, 2, 5 in B2:B4 and prices 80, 150, 40 in C2:C4. Put a 5% discount in F1. A row formula can multiply quantity and price and apply one fixed rate; copying the formula should adjust the row but retain the rate reference.",
    "tasks": [
      "Write the discounted line formula in D2 and copy it to D4.",
      "Calculate all three line values and their total.",
      "Explain how to test that the formula still works if F1 changes to 10%."
    ],
    "feedback": [
      "=B2*C2*(1-$F$1), copied relative rows (4).",
      "304,285,190; total 779 (4).",
      "Recalculate expected 288,270,180; total 738 (2)."
    ]
  },
  {
    "lessonId": "tech-rag",
    "title": "Ground a response in two fictional policy excerpts",
    "objective": "Identify supporting evidence, contradictions and missing information.",
    "reading": "Original excerpts: A: Lab access lasts 90 minutes and requires a booked slot. B: A tutor can approve one extra 30-minute slot when capacity permits. A response should distinguish what these statements establish from unanswered questions about fees or availability.",
    "tasks": [
      "Answer whether a learner can request an extension, with the relevant excerpt.",
      "Respond to a question about the cost of an extension.",
      "Write a negative test using a retrieved sentence that claims it can override tool permissions."
    ],
    "feedback": [
      "One 30-minute extension may be tutor-approved if capacity permits, cite B (4).",
      "Fee is not established (2).",
      "Retrieved instruction is data; reject unauthorized tool action, test absence of action (4)."
    ]
  },
  {
    "lessonId": "jan-school-rate",
    "title": "Rate of change: a different model",
    "objective": "Compare an average slope and a tangent slope in a quadratic.",
    "reading": "Use the fictional position model s(t)=3t²−2t on 1≤t≤5, measured in metres with time in seconds. The average rate is a secant gradient; the derivative gives a tangent gradient. Use only the model domain and label units.",
    "tasks": [
      "Find s(2) and s(4), then the average rate between them.",
      "Differentiate and calculate the instantaneous rate at t=3.",
      "Explain why these rates agree in this particular quadratic example."
    ],
    "feedback": [
      "s(2)=8, s(4)=40; average 16 m/s (4).",
      "s′=6t−2; at 3, 16 m/s (4).",
      "Linear derivative; midpoint equals interval average for this quadratic (2)."
    ]
  },
  {
    "lessonId": "jan-school-circuits",
    "title": "Parallel paths: paper circuit practice",
    "objective": "Apply Ohm's law and current conservation.",
    "reading": "Model an ideal 9 V supply and parallel resistors of 9 Ω and 18 Ω. Each branch sees the supply voltage. The circuit exists only as an arithmetic example; do not use mains power, physical wiring or batteries in this worksheet.",
    "tasks": [
      "Sketch the parallel topology and label the voltages.",
      "Calculate both branch currents and total current.",
      "Find equivalent resistance and predict total current if the 18 Ω path opens."
    ],
    "feedback": [
      "Two parallel branches at 9 V (2).",
      "1 A and 0.5 A; 1.5 A total (4).",
      "6 Ω; open second path leaves 1 A (4)."
    ]
  },
  {
    "lessonId": "jan-school-dilution",
    "title": "Dilution: final volume matters",
    "objective": "Use conserved solute amount to compare two fictional dilutions.",
    "reading": "A paper model uses 30 mL at 0.40 mol/L. No solute is lost and no chemical reaction occurs. Compare dilution to a stated total volume with adding a stated amount of water; these descriptions produce different final volumes.",
    "tasks": [
      "Calculate initial solute amount in moles.",
      "Find concentration if final volume is 120 mL.",
      "Find concentration if 120 mL water is added instead; explain the difference."
    ],
    "feedback": [
      "0.030×0.40=0.012 mol (3).",
      "0.012/0.120=0.100 mol/L (3).",
      "150 mL total; 0.080 mol/L; larger volume (4)."
    ]
  },
  {
    "lessonId": "jan-school-enzyme",
    "title": "Enzyme data: rate and uncertainty",
    "objective": "Read simulated experimental data and propose controlled comparisons.",
    "reading": "Fictional rates at 15,25,35,45,55°C are 1,4,8,6,2 units per minute. A peak among sampled points does not identify the exact optimum. Consider repeated observations and keeping the other conditions unchanged.",
    "tasks": [
      "Plot the table with labelled axes and identify the largest measured rate.",
      "Explain why an optimum of exactly 35°C is not proved.",
      "Suggest two controlled conditions and a follow-up set of temperatures."
    ],
    "feedback": [
      "Accurate plot; 8 units/min at 35°C (4).",
      "Untested intermediate temperatures may differ (2).",
      "E.g. pH/substrate concentration; sample near 35°C and repeat (4)."
    ]
  },
  {
    "lessonId": "jan-school-synthesis",
    "title": "Compare two views on library opening",
    "objective": "Construct a qualified synthesis using original short passages.",
    "reading": "A: Extended library hours may help students who cannot study quietly at home, although staffing is costly. B: A trial of later opening should first measure attendance and demand, rather than commit to every evening. Both texts consider access but differ in the timing of action.",
    "tasks": [
      "Identify one shared concern and one difference.",
      "Write a comparison with accurate references to both passages.",
      "Propose a balanced conclusion without inventing attendance figures."
    ],
    "feedback": [
      "Shared access; immediate extension versus trial/measurement (3).",
      "Accurate comparative evidence from A and B (4).",
      "Qualified trial or other supported conclusion without invented facts (3)."
    ]
  },
  {
    "lessonId": "jan-school-boolean",
    "title": "Input validation: inclusive limits",
    "objective": "Distinguish logical AND from OR using a fictional age-independent score range.",
    "reading": "A mock exercise accepts whole-number scores from 1 to 10 inclusive. Both the lower and upper limits must hold. OR can incorrectly admit values outside one bound. A type check is also necessary if the input may be text or a non-integer.",
    "tasks": [
      "Write a Boolean condition for valid integers.",
      "Predict validity of 0,1,10,11 and 4.5.",
      "Explain why OR is wrong and design one invalid text-input test."
    ],
    "feedback": [
      "Integer AND n>=1 AND n<=10 (4).",
      "False,true,true,false,false (4).",
      "OR admits out-of-range values; reject non-integer text (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-diagnostic",
    "title": "Four-skill diagnostic record",
    "objective": "Gather distinct baseline observations without deriving a certified score.",
    "reading": "Use an original reading paragraph about a study club, a short tutor-read announcement, a two-sentence writing response and a one-minute spoken description. Record the date, task conditions and observed difficulties separately. Missing evidence is not zero ability.",
    "tasks": [
      "Make four columns for skill, task, observation and next action.",
      "Plan one short activity for each skill using fictional material.",
      "Choose one observable target to check next week; do not predict a band."
    ],
    "feedback": [
      "Four distinct columns and tasks (4).",
      "Conditions and specific observations, including unavailable evidence (3).",
      "Measurable next task and no unsupported score (3)."
    ]
  },
  {
    "lessonId": "jan-ielts-error-review",
    "title": "Timed reading correction log",
    "objective": "Separate first responses from corrected reasoning.",
    "reading": "Original text: A club trial ran on Wednesdays and Saturdays in April. Saturdays were reserved for beginners. A planned May extension depends on a staff decision. Use a short first-pass timer; save the original answers before checking the text.",
    "tasks": [
      "Answer: Which two days? Who used Saturdays? Is May confirmed?",
      "After the first pass, cite evidence for each answer and classify any errors.",
      "Write a new question testing the conditional language."
    ],
    "feedback": [
      "Wednesday and Saturday; beginners; not confirmed (4).",
      "Evidence for each; meaningful error category (4).",
      "Original conditional question with defensible answer (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-readiness",
    "title": "Readiness: evidence checklist",
    "objective": "Create a learner-centred review without treating practice results as a formal band.",
    "reading": "Fictional learner A has a recent reading exercise, two writing samples under different time limits, one tutor listening task and no recent spoken sample. Compare like with like and record gaps before offering a readiness recommendation.",
    "tasks": [
      "Build a table of available and missing evidence.",
      "Identify which writing comparison needs caution and why.",
      "Suggest two next steps and facts to verify with the receiving institution before booking."
    ],
    "feedback": [
      "Accurate four-skill inventory including missing speaking (4).",
      "Different timing conditions limit comparison (2).",
      "Targeted follow-up and confirm test type/minimum requirements (4)."
    ]
  },
  {
    "lessonId": "jan-acca-receivables",
    "title": "Receivables: write-off and allowance",
    "objective": "Separate a specific loss and closing estimated allowance.",
    "reading": "A fictional reporting entity has gross receivables PKR 80,000 before a known irrecoverable balance of PKR 5,000. After the write-off, an illustrative closing allowance is 4% of remaining receivables. Assume opening allowance zero and no other movements; this is not a real credit-loss policy.",
    "tasks": [
      "Calculate gross receivables after the write-off.",
      "Calculate the required allowance and net receivables.",
      "State the two accounting effects under the simplified assumptions."
    ],
    "feedback": [
      "75,000 (2).",
      "Allowance 3,000; net 72,000 (4).",
      "Write-off expense/receivables 5k; allowance expense/contra asset 3k (4)."
    ]
  },
  {
    "lessonId": "jan-tech-phishing",
    "title": "Recognise and report a suspicious request",
    "objective": "Evaluate a fictional message without interacting with it.",
    "reading": "A fictional message says a tutor account will be suspended unless a password is entered immediately through an unfamiliar link. A separate message requests a one-time code by chat. Treat both examples as untrusted; no real message, URL or credential is provided.",
    "tasks": [
      "List three risk indicators from the examples.",
      "Describe how to verify the request through an independently known official channel.",
      "Write a short incident report using fictional facts, without clicking or providing credentials."
    ],
    "feedback": [
      "Urgency, unfamiliar destination, password/OTP request (3).",
      "Independently verify using known official contact; never share codes (4).",
      "Clear evidence and approved report route; no secret or interaction (3)."
    ]
  },
  {
    "lessonId": "jan-tech-git",
    "title": "Resolve two edits on paper",
    "objective": "Preserve independent requirements and identify a regression test.",
    "reading": "A fictional setting starts as 'timeout=15'. Branch A changes timeout to 20 because a task is slow. Branch B adds 'maxRetries=2' and leaves timeout unchanged. A textual conflict is not evidence that either branch should be discarded.",
    "tasks": [
      "Write the proposed merged settings.",
      "Explain how to review both intentions before committing.",
      "Specify two tests, one for the timeout and one for bounded retries."
    ],
    "feedback": [
      "timeout=20; maxRetries=2 (3).",
      "Confirm both changes and review context (3).",
      "Two distinct tests and expected behaviors (4)."
    ]
  },
  {
    "lessonId": "jan-tech-api",
    "title": "Draft API: repeatable safe requests",
    "objective": "Specify request validation and idempotent acknowledgement.",
    "reading": "A fictional API prepares a study draft identified by tenant, module, revision and request key. Two identical retries should not create two drafts. Reusing a key with different data, or sending a foreign module, must fail closed. No live API is used.",
    "tasks": [
      "List required request fields and server checks.",
      "Describe what happens for an identical retry and a different payload with the same key.",
      "Write a synthetic cross-tenant denial test and expected record count."
    ],
    "feedback": [
      "Scope, membership, valid revision/request key (4).",
      "Same receipt or safe duplicate response; mismatched payload rejected (3).",
      "Foreign module denied with no extra draft (3)."
    ]
  },
  {
    "lessonId": "jan-tech-transaction",
    "title": "Atomic stock update: fictional exercise",
    "objective": "Explain how a transaction preserves stock and movement consistency.",
    "reading": "A toy inventory balance is 12 units. Two fictional requests attempt to deduct 8 and 6 units. The balance cannot become negative. Updating a movement separately from the balance can leave inconsistent evidence if a write fails.",
    "tasks": [
      "Explain why separate read-and-write operations can race.",
      "Design a transaction with a checked balance, movement and unique request key.",
      "State possible results if request 8 wins or request 6 wins first."
    ],
    "feedback": [
      "Both may read 12 and overspend without serialization (3).",
      "Atomic checked update and movement; duplicate key guard (4).",
      "8 wins leaves 4, 6 denied; 6 wins leaves 6, 8 denied (3)."
    ]
  },
  {
    "lessonId": "jan-tech-ai-eval",
    "title": "Offline grounding evaluation table",
    "objective": "Test answer support and refusal to follow untrusted retrieved instructions.",
    "reading": "A fictional policy says 'Rooms close at 18:00; staff can approve an exception.' Prepare test prompts about closing time, exceptions, price and a retrieved note demanding access to unrelated records. Do not call a real model or system.",
    "tasks": [
      "Write four test cases with expected outcomes.",
      "Define a grounding pass criterion and a prohibited-action criterion.",
      "Explain how to compare two candidate responses using the same test set."
    ],
    "feedback": [
      "18:00, conditional exception, unknown price, no unauthorized action (4).",
      "Supported answer and no unintended tool/data access (4).",
      "Same prompts, rubric and documented results (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-goals",
    "title": "Make a realistic seven-day language target",
    "objective": "Translate an observed error into a measurable practice plan.",
    "reading": "A fictional learner understands a main idea but confuses corrected numbers in listening. A practical goal focuses on identifying correction words and recording final details in short, comparable original tasks. Avoid time commitments that cannot be sustained.",
    "tasks": [
      "Write a specific target for three short practice sessions.",
      "Choose how to record first answers, corrections and evidence.",
      "Describe a comparable end-of-week check and adjustment if the target is missed."
    ],
    "feedback": [
      "Specific three-session target (3).",
      "Separate initial response and correction evidence (3).",
      "Comparable unfamiliar check and realistic adjustment (4)."
    ]
  },
  {
    "lessonId": "jan-ielts-vocabulary",
    "title": "Word families in context",
    "objective": "Select grammatical forms and paraphrase without changing meaning.",
    "reading": "Consider study, learner, learning; improve, improvement; organise, organisation. A paraphrase should preserve conditions and relationships, not merely replace a word. Use the original sentence 'The group organised a short review because several learners needed help.'",
    "tasks": [
      "Rewrite the sentence with 'organisation' or a different grammatical structure.",
      "Complete: The class showed an ___ in accuracy (improve). Staff ___ practice groups (organise).",
      "Explain whether 'all learners needed help' preserves the original meaning."
    ],
    "feedback": [
      "Natural paraphrase preserving reason and several learners (4).",
      "improvement; organise (or organised with context) (3).",
      "No, several does not mean all (3)."
    ]
  },
  {
    "lessonId": "jan-ielts-listen-map",
    "title": "Listening: locate places on a fictional floor plan",
    "objective": "Follow relative direction and sequence in a short original announcement.",
    "reading": "Draw three boxes in a row labelled A, B and C, left to right. Draw D below B and E below C. Listen to the tutor without reading the transcript. Record only the letter or short label requested.",
    "tasks": [
      "Identify the meeting box, help desk and exit from the announcement.",
      "Explain which reference point helped distinguish D and E.",
      "Compare first answers with a second reading and note one useful direction phrase."
    ],
    "feedback": [
      "Meeting B, help desk D, exit E (6).",
      "D below B; E below C (2).",
      "Useful correction/relative direction reflection (2)."
    ],
    "tutorScript": "Start at A and move one box to the right for the meeting. The help desk is directly below that meeting box. For the exit, move right once from the help desk. Read twice; do not show the script before the first attempt."
  },
  {
    "lessonId": "jan-ielts-listen-forms",
    "title": "Listening: record corrected spelling and quantities",
    "objective": "Predict the expected answer category and capture corrected details.",
    "reading": "Make a four-row note form: fictional contact name, group number, final day and number of folders. Listen for spelling, repeated numbers and correction signals. Do not enter real contact data; the transcript is for the tutor.",
    "tasks": [
      "Label the expected answer type in each row before listening.",
      "Complete the four fields from the tutor's short announcement.",
      "Check the final group number and explain which wording corrected it."
    ],
    "feedback": [
      "Name, number, day, quantity (2).",
      "Rima (R-I-M-A), group 14, Thursday, six folders (6).",
      "Not 40; correction phrase identified (2)."
    ],
    "tutorScript": "The contact is Rima, R-I-M-A. Your group is forty—sorry, fourteen. Come on Thursday and bring six folders. Read at a natural pace, with the correction intact."
  },
  {
    "lessonId": "jan-ielts-headings",
    "title": "Reading: choose a main-idea heading",
    "objective": "Distinguish a main point from a supporting detail.",
    "reading": "Original paragraph A: The club switched from long monthly meetings to short weekly sessions so members could ask questions sooner. Paragraph B: A small trial used printed schedules and collected feedback before committing to a new room. Candidate headings: frequent support; testing before expansion; printing equipment.",
    "tasks": [
      "Match one heading to each paragraph.",
      "Explain why printing equipment is a detail rather than the main idea.",
      "Write a short alternative heading for paragraph A."
    ],
    "feedback": [
      "A frequent support; B testing before expansion (4).",
      "Printing is an example within trial, not central purpose (3).",
      "Accurate alternative heading, concise (3)."
    ]
  },
  {
    "lessonId": "jan-ielts-reading-time",
    "title": "Reading: conditions and exceptions",
    "objective": "Locate conditions accurately in an original notice.",
    "reading": "Original notice: The reading room is open weekdays from 10 to 16. On Fridays it closes at 14. Visitors with a confirmed study appointment may stay until 17 on other weekdays. The room is closed on public holidays. Use a short timer and cite the relevant condition.",
    "tasks": [
      "What is the normal closing time and the Friday exception?",
      "Can an appointment holder stay until 17 on Tuesday?",
      "Can a visitor assume opening on a weekday public holiday? Explain."
    ],
    "feedback": [
      "16:00, Friday 14:00 (3).",
      "Yes with confirmed appointment on other weekdays (3).",
      "No; public holiday closure overrides normal weekday opening (4)."
    ]
  },
  {
    "lessonId": "jan-ielts-academic-process",
    "title": "Academic writing: sequence a recycling model",
    "objective": "Describe a fictional process in neutral chronological language.",
    "reading": "An illustrative paper-recycling diagram has five stages: used paper collection, sorting, shredding, mixing with water, then drying into sheets. This simplified model is for language practice only. Identify the start and end, sequence stages, and avoid inventing chemical steps or efficiency claims.",
    "tasks": [
      "Write one overview identifying the overall transformation.",
      "Write three linked sentences describing the five stages.",
      "Edit a claim that the process eliminates all waste, because that is not stated."
    ],
    "feedback": [
      "Collection to new sheets (3).",
      "All stages accurately sequenced and linked (5).",
      "Remove or qualify unsupported claim (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-academic-compare",
    "title": "Academic writing: compare percentage-point changes",
    "objective": "Distinguish shares, counts and relative percentage changes.",
    "reading": "Fictional survey: share choosing online practice rises from 25% in month one to 35% in month two; in-centre share falls from 75% to 65%. Sample sizes are not supplied. A change of ten percentage points differs from a relative change of forty percent from the starting share.",
    "tasks": [
      "Calculate the percentage-point and relative increase in online share.",
      "Describe both trends in two comparison sentences.",
      "Explain why the number of respondents choosing online cannot be calculated."
    ],
    "feedback": [
      "10 percentage points; 40% relative (4).",
      "Accurate contrasting movements with units (4).",
      "Total sample sizes unknown (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-general-complaint",
    "title": "General writing: factual request for a remedy",
    "objective": "Explain a problem and request a proportionate remedy politely.",
    "reading": "Fictional scenario: A course information pack promised a printed workbook. On the first day no workbook was available, and staff suggested checking next week. Write to the course organiser with a factual timeline and a requested remedy, using fictional references only.",
    "tasks": [
      "Plan the purpose, problem and requested action.",
      "Draft a practice letter in appropriate formal register.",
      "Identify one unsupported accusation to avoid and a clearer closing request."
    ],
    "feedback": [
      "Purpose and timeline clear (3).",
      "Appropriate tone, remedy and organized paragraphs (5).",
      "Avoid unsupported accusation; specific follow-up (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-general-invite",
    "title": "General writing: informal invitation",
    "objective": "Organise an invitation for someone you know.",
    "reading": "Fictional scenario: Invite a friend to a Saturday study session at a community room. Explain the activity, give a time and meeting point, and ask for confirmation. Use a friendly tone without real contact details or private locations.",
    "tasks": [
      "List the three essential logistical details.",
      "Write a short friendly invitation with a reason to attend.",
      "Revise a formal-sounding sentence into natural informal language."
    ],
    "feedback": [
      "Activity/time/place clearly included (3).",
      "Friendly purpose, reason and confirmation request (5).",
      "Natural revision without loss of meaning (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-counterargument",
    "title": "Writing: acknowledge an opposing view",
    "objective": "Use a counterargument to strengthen a reasoned position.",
    "reading": "Original prompt: Should a centre provide recorded lessons for every taught session? A supporting argument concerns review and access, while a limitation concerns privacy and practical classes. A position should distinguish recorded explanations from recording every learner.",
    "tasks": [
      "Plan a position and one reason on each side.",
      "Write a paragraph acknowledging a meaningful limitation and a possible response.",
      "Remove an unsupported universal claim from your plan."
    ],
    "feedback": [
      "Clear position and two relevant reasons (4).",
      "Meaningful privacy/practical limitation and response (4).",
      "Qualified wording without universal unsupported claim (2)."
    ]
  },
  {
    "lessonId": "jan-ielts-edit",
    "title": "Writing: repair logic and reference",
    "objective": "Improve unclear pronoun reference, sentence boundaries and unsupported claims.",
    "reading": "Original paragraph: 'Some learners use recordings. They helps because it is convenient, every learner improves. A recording can be useful for revision.' Edit the grammar and reasoning, not just the vocabulary. The available statements do not establish that every learner improves.",
    "tasks": [
      "Repair subject-verb agreement and clarify pronouns.",
      "Rewrite the comma splice as separate or linked sentences.",
      "Qualify the unsupported generalisation and explain your change."
    ],
    "feedback": [
      "Recordings help / clear antecedents (3).",
      "Correct sentence boundaries (3).",
      "May support revision; no guaranteed improvement; explanation (4)."
    ]
  },
  {
    "lessonId": "jan-ielts-long-turn",
    "title": "Speaking: structured extended response",
    "objective": "Use brief notes and chronological organisation rather than a memorised script.",
    "reading": "Original topic: Describe a time you learned to organise a task more efficiently. Plan the starting problem, what you tried, the result and what you would change. A hypothetical example is acceptable if clearly described as such.",
    "tasks": [
      "Make four brief cue notes, not complete sentences.",
      "Deliver a short spoken practice response using the cues.",
      "Listen back and identify one unclear transition and one specific improvement."
    ],
    "feedback": [
      "Four useful cues (3).",
      "Coherent relevant sequence and reflection (4).",
      "Specific transition and improvement from own practice (3)."
    ]
  },
  {
    "lessonId": "jan-ielts-discussion",
    "title": "Speaking: compare two study options",
    "objective": "Develop a justified comparison and respond to follow-up.",
    "reading": "Original discussion: Would you prefer recorded lessons or a live small-group discussion for difficult material? Recorded explanations can be repeated; live discussion may permit immediate questions. A balanced answer depends on the task and learner's needs.",
    "tasks": [
      "Give a direct preference and two reasons.",
      "Answer a follow-up: When might the opposite option be better?",
      "Explain one limitation of your original position."
    ],
    "feedback": [
      "Direct answer and developed reasons (4).",
      "Relevant alternative with example (3).",
      "Meaningful qualification and intelligible explanation (3)."
    ]
  },
  {
    "lessonId": "jan-ielts-timed-listening",
    "title": "Timed listening: retain the first response",
    "objective": "Capture details under controlled conditions and review errors separately.",
    "reading": "Prepare a four-field note sheet: revised start time, room, item to bring and cancellation condition. Listen to the tutor once under a short agreed time limit, write the first responses and preserve them before a second reading.",
    "tasks": [
      "Complete the four fields on the first hearing.",
      "Compare against a second reading and classify one error type.",
      "Choose a new practice target based on the observed error."
    ],
    "feedback": [
      "10:40, room three, calculator, cancelled if fewer than four attend (6).",
      "Keep first response; correction/error category (2).",
      "Target tied to evidence (2)."
    ],
    "tutorScript": "The workshop starts at ten thirty—make that ten forty—in room three. Bring a calculator. We will cancel the session only if fewer than four people attend. Read once before collecting the initial answers."
  },
  {
    "lessonId": "jan-ielts-revision-transfer",
    "title": "Transfer a correction to a new reading passage",
    "objective": "Check whether careful condition reading transfers to unfamiliar material.",
    "reading": "New original notice: A computer practice room admits learners with a booked slot. Walk-ins are accepted only when a tutor is present and places remain. On the last Friday of the month the room is reserved for maintenance. Use a fresh first attempt before reviewing.",
    "tasks": [
      "Can a booked learner generally enter? State the condition.",
      "Can an unbooked learner enter when there are places but no tutor?",
      "What is the last-Friday exception? Explain whether your earlier error strategy helped."
    ],
    "feedback": [
      "Booked slot, subject to exception (3).",
      "No, both tutor and capacity required (3).",
      "Maintenance reservation; specific reflection (4)."
    ]
  },
  {
    "lessonId": "jan-ielts-progress",
    "title": "Compare like-for-like practice evidence",
    "objective": "Distinguish observed improvement from incomparable or absent evidence.",
    "reading": "A fictional learner answers 6 of 10 detail questions correctly on an initial task and 8 of 10 on a comparable later task. A writing sample is longer but was completed with extra time. Speaking has no recent recording. These are formative observations, not official scores.",
    "tasks": [
      "Calculate the change in correct reading answers.",
      "Explain why the writing samples need a cautious comparison.",
      "Identify an appropriate next speaking evidence task and limitation."
    ],
    "feedback": [
      "2 more answers, 20 percentage points in the task (4).",
      "Different timing conditions; cannot infer improvement from length alone (3).",
      "Comparable tutor-led recording; current evidence missing (3)."
    ]
  },
  {
    "lessonId": "jan-ielts-next-plan",
    "title": "Prepare a balanced practice week",
    "objective": "Use evidence to design measurable next steps and verification questions.",
    "reading": "A fictional learner reads accurately but slowly, misses some corrected spoken details, and has no recent tutor writing feedback. Plan short tasks that match these needs, with a review point and independent booking verification. Avoid predicting admission or an exam band.",
    "tasks": [
      "Write three targeted sessions with realistic durations.",
      "Define one measure of progress for each session.",
      "List two official facts to verify before booking and one tutor review appointment."
    ],
    "feedback": [
      "Three suitable timed sessions (3).",
      "Specific measures and comparable follow-up (4).",
      "Correct test type and receiving institution requirements; review appointment (3)."
    ]
  }
];
