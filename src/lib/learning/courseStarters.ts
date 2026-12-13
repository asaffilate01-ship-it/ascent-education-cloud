import {lessonPreparationMarker} from '@/lib/learning/sharedTeachingObjectives';
export const starterAreas=[{"id":"school","label":"Classes 9–12 foundations"},{"id":"ielts","label":"IELTS preparation"},{"id":"accounting","label":"ACCA preparation foundations"},{"id":"technology","label":"Technology and vendor preparation foundations"}] as const;
export type StarterArea=typeof starterAreas[number]['id'];
export type CourseStarter={area:StarterArea;id:string;title:string;objective:string;teaching:string;practice:string;review:string};
// Original, independent examples. No external question bank, official specification,
// qualification approval, exam score or vendor certification is represented.
export const courseStarters:readonly CourseStarter[]=[
  {
    "area": "school",
    "id": "school-linear",
    "title": "Mathematics: linear equations",
    "objective": "Solve a one-variable linear equation and check a solution.",
    "teaching": "An equation says both sides have equal value. Preserve that equality by applying the same operation to both sides. For 3x+5=20, subtract 5 from both sides to obtain 3x=15, then divide both sides by 3 to get x=5. Substitute: 3×5+5=20. The check catches sign and arithmetic errors. An inequality is different: multiplying or dividing by a negative reverses its sign.",
    "practice": "Solve 4x−7=17, 2(x+3)=18, and 5−2x=−3. Explain why changing only one side is invalid.",
    "review": "x=6; x=6; x=4. Award formative credit for equal operations, correct expansion and substitution, not just the final value."
  },
  {
    "area": "school",
    "id": "school-physics",
    "title": "Physics: speed and distance",
    "objective": "Distinguish average speed from instantaneous speed and interpret a simple journey.",
    "teaching": "Average speed is total distance divided by elapsed time. A cyclist covers 600 m in 120 s and then 300 m in 60 s. Total distance is 900 m; total time is 180 s, so average speed is 5 m/s. Convert km/h to m/s by dividing by 3.6. On a distance-time graph the gradient represents speed; a horizontal segment indicates no change of distance.",
    "practice": "A walker travels 240 m in 120 s, rests for 60 s, then walks another 120 m in 60 s. Find overall average speed, and sketch the distance-time graph.",
    "review": "360 m / 240 s = 1.5 m/s. The graph rises, is horizontal for 60 s, then rises; each moving segment has a gradient of 2 m/s."
  },
  {
    "area": "school",
    "id": "school-chemistry",
    "title": "Chemistry: atoms and balancing equations",
    "objective": "Conserve atom counts by balancing a chemical equation.",
    "teaching": "A chemical equation represents rearrangement of atoms. Subscripts identify a substance and must not be changed when balancing. For hydrogen and oxygen forming water, 2H₂ + O₂ → 2H₂O gives four hydrogen atoms and two oxygen atoms on each side. Coefficients multiply the whole formula. Check every element before accepting an equation.",
    "practice": "On paper, balance Mg + O₂ → MgO and N₂ + H₂ → NH₃. Explain why changing H₂O to H₂O₂ is not a balancing step. No practical experiment is required.",
    "review": "2Mg + O₂ → 2MgO; N₂ + 3H₂ → 2NH₃. Changing subscripts changes the chemical substance."
  },
  {
    "area": "school",
    "id": "school-biology",
    "title": "Biology: cells and diffusion",
    "objective": "Explain diffusion using a concentration gradient.",
    "teaching": "Particles move randomly. Diffusion produces a net movement from higher to lower concentration until concentrations become more even. It does not require cellular energy directly. A membrane may restrict movement depending on the particle and membrane. For example oxygen can diffuse from a higher concentration into a cell where it is being used; diffusion is not identical to active transport.",
    "practice": "Sketch a cell with a higher oxygen concentration outside. Draw the net movement arrow and explain what happens as the gradient becomes smaller. Contrast diffusion with active transport.",
    "review": "Net movement is inward initially; the net rate tends to decrease as the gradient falls. Active transport uses energy to move substances against a gradient."
  },
  {
    "area": "school",
    "id": "school-english",
    "title": "English: evidence and interpretation",
    "objective": "Build a paragraph with a claim, evidence and interpretation.",
    "teaching": "Original practice passage: The courtyard was silent. A single lamp flickered beside the locked gate. Mina folded the letter and waited. A useful analytical claim is that the setting builds uncertainty. The word 'flickered' suggests unstable light, while the locked gate restricts movement. Interpretations must connect specific wording to the effect rather than merely retelling the events.",
    "practice": "Write one paragraph explaining how the passage creates tension. Use two short quotations from this original passage. Then revise one sentence to explain the effect more precisely.",
    "review": "Check that the claim answers the question, quotations are accurate, explanations connect language to tension, and a possible alternative reading is acknowledged when useful."
  },
  {
    "area": "school",
    "id": "school-commerce",
    "title": "Commerce: revenue, costs and profit",
    "objective": "Distinguish sales revenue, variable cost, fixed cost and profit.",
    "teaching": "A fictional school stationery stall sells 40 notebooks at PKR 150 each. Revenue is PKR 6,000. Each notebook costs PKR 90 to buy, so variable cost is PKR 3,600. A one-off stall charge of PKR 500 is fixed for this example. Profit before other costs is 6,000−3,600−500=PKR 1,900. Cash received can differ from revenue when customers buy on credit.",
    "practice": "Calculate the profit if the stall sells 25 notebooks at the same prices and fixed cost. Explain why an unpaid customer invoice does not immediately increase cash.",
    "review": "Revenue PKR 3,750; variable cost PKR 2,250; profit PKR 1,000. Distinguish earned sales from cash collection."
  },
  {
    "area": "school",
    "id": "school-computing",
    "title": "Computer science: algorithms and tracing",
    "objective": "Trace a simple algorithm and identify a boundary condition.",
    "teaching": "An algorithm is a finite sequence of steps for a task. Consider a counter that starts at zero and adds one for every score at least 50. With scores 49, 50, 72 and 10, the count changes to 0, 1, 2, 2. The condition includes 50, which is a boundary case. A trace table records input, condition and current state.",
    "practice": "Trace the same algorithm for 0, 50, 50, 100. Then compare conditions score >= 50 and score > 50. Write three test inputs covering below, at and above the threshold.",
    "review": "The count is 3 for >=50 and 1 for >50. Suitable boundary cases include 49, 50, 51."
  },
  {
    "area": "ielts",
    "id": "ielts-speaking",
    "title": "IELTS preparation: extending spoken answers",
    "objective": "Give a direct answer, reason and concrete example without memorising a script.",
    "teaching": "Original practice question: What activity helps you relax? A useful response might be: I enjoy walking because it gives me time away from screens. For example, I walk around the park after studying, and that helps me return to my work with more focus. The answer stays relevant and explains the reason. Natural pacing and intelligible language matter more than forcing complex vocabulary.",
    "practice": "Record a short response to: Do you prefer studying alone or with other people? Then answer one follow-up question about a situation when the opposite choice might work. Review the recording with your tutor.",
    "review": "Listen for relevance, intelligibility, organisation and examples. Give a specific next practice target. Do not assign an official band from one short response."
  },
  {
    "area": "ielts",
    "id": "ielts-writing",
    "title": "IELTS preparation: developing an argument",
    "objective": "Write a clear position and support it with a logically developed paragraph.",
    "teaching": "Original discussion prompt: Some people think students should learn practical skills alongside academic subjects. Discuss your view. An effective paragraph can state a claim, explain the mechanism, and provide an example. For instance, spreadsheet practice can help students interpret budgets because it links mathematics to decisions. Avoid asserting that every student benefits identically; acknowledge limits or conditions.",
    "practice": "Write an introduction stating your position and one body paragraph with a reason, example and explanation. Underline the thesis and check that the example supports the claim.",
    "review": "Review task relevance, paragraph coherence, precise vocabulary and sentence control. Ask for revision rather than assigning a certified IELTS score."
  },
  {
    "area": "ielts",
    "id": "ielts-reading",
    "title": "IELTS preparation: reading for evidence",
    "objective": "Locate a claim and distinguish supported, contradicted and unstated information.",
    "teaching": "Original passage: The library introduced evening opening on Tuesdays in May. During the first month, attendance rose from 80 to 110 visits per week. Staff have not yet studied whether borrowing changed. 'Tuesday evening opening began in May' is supported. 'Visits fell' is contradicted. 'Borrowing increased' is not stated; attendance and borrowing are distinct measures.",
    "practice": "Classify: (1) Evening opening was on Tuesday. (2) Weekly visits reached 110. (3) Borrowing increased. (4) Evening opening began in April. Cite the supporting phrase or explain its absence.",
    "review": "1 supported, 2 supported, 3 not stated, 4 contradicted. Do not treat a plausible inference as a fact when the passage lacks evidence."
  },
  {
    "area": "ielts",
    "id": "ielts-listening",
    "title": "IELTS preparation: listening for corrected details",
    "objective": "Identify a spoken correction, date and key logistical information.",
    "teaching": "Tutor read this original script aloud twice: 'The workshop was originally booked for Thursday at two, but the room is unavailable. Please come on Friday at half past two instead. Bring your notebook; computers will be provided. We will meet at the main reception.' Learners should not see the transcript during the first attempt. Corrections and contrast words often signal the final detail.",
    "practice": "Before reading the script, prepare four questions: final day, time, item to bring and meeting point. Listen and write short answers, then compare with the transcript.",
    "review": "Friday; 2:30; notebook; main reception. Review whether the learner recorded the first or corrected information. This is original practice, not an official listening test."
  },
  {
    "area": "accounting",
    "id": "acca-double-entry",
    "title": "ACCA preparation: double-entry foundations",
    "objective": "Identify debit and credit entries for basic fictional transactions.",
    "teaching": "Double-entry bookkeeping records each transaction with equal total debits and credits. A business purchases equipment for PKR 20,000 in cash: debit Equipment 20,000 and credit Cash 20,000. An asset increase is generally a debit and an asset decrease a credit. A credit sale of PKR 8,000 debits Receivables and credits Revenue; it does not debit Cash until collection.",
    "practice": "Record (1) cash capital contribution PKR 50,000; (2) rent paid PKR 5,000; (3) receipt of PKR 8,000 from the previous credit customer. Check that each entry balances.",
    "review": "1 Dr Cash / Cr Capital; 2 Dr Rent expense / Cr Cash; 3 Dr Cash / Cr Receivables. Amounts equal on both sides."
  },
  {
    "area": "accounting",
    "id": "acca-accruals",
    "title": "ACCA preparation: accruals and prepayments",
    "objective": "Allocate costs to the period in which they are incurred.",
    "teaching": "A fictional company pays PKR 12,000 on 1 October for 12 months of insurance. Assuming equal monthly coverage, expense to 31 December is PKR 3,000 and prepayment is PKR 9,000. An unpaid electricity charge for December of PKR 2,500 is an expense and an accrued liability in December. Payment dates alone do not determine profit.",
    "practice": "Calculate expense and prepayment at 31 March for a PKR 24,000 annual policy starting 1 January. A separate unpaid water bill of PKR 1,800 relates to March; explain its treatment.",
    "review": "Expense PKR 6,000 and prepayment PKR 18,000. March water expense and accrued liability PKR 1,800. Review journal entries with tutor."
  },
  {
    "area": "accounting",
    "id": "acca-cost-volume",
    "title": "ACCA preparation: contribution and break-even",
    "objective": "Calculate unit contribution and a whole-unit break-even point.",
    "teaching": "For a fictional product selling at PKR 500 with a variable cost of PKR 300, contribution is PKR 200 per unit. With fixed costs PKR 20,000, break-even volume is 20,000/200=100 units. Above that level, contribution first covers fixed costs and then adds to profit, assuming constant price/cost and no capacity changes.",
    "practice": "If selling price is PKR 600, variable cost PKR 350 and fixed cost PKR 31,000, calculate unit contribution, break-even volume and profit at 150 units.",
    "review": "Contribution PKR 250, break-even 124 units, profit 150×250−31,000=PKR 6,500. If a fractional unit were required, round up to the next whole unit."
  },
  {
    "area": "accounting",
    "id": "acca-controls",
    "title": "ACCA preparation: internal controls and reconciliation",
    "objective": "Explain preventive and detective controls using a small business example.",
    "teaching": "A fictional training centre receives fees and records receipts. Separation of duties prevents one person from creating an invoice, approving a refund and reconciling the bank without review. A bank reconciliation is detective: it identifies differences between bank transactions and ledger entries. Review exceptions, distinguish timing differences and errors, and document resolution.",
    "practice": "Suggest two preventive controls and one detective control for a cash desk. A ledger reports PKR 15,000 in receipts but the bank shows PKR 13,000; propose a reconciliation check without assuming theft.",
    "review": "Possible controls: unique receipts and independent refund approval; bank-to-ledger review. Check cash awaiting deposit, dates, charges, reversals or data errors and retain supporting evidence."
  },
  {
    "area": "technology",
    "id": "tech-python",
    "title": "Python: variables, loops and functions",
    "objective": "Write and trace a simple function with an explicit boundary test.",
    "teaching": "Python functions group reusable behaviour. Example:\n\ndef count_pass(scores):\n    count = 0\n    for score in scores:\n        if score >= 50:\n            count += 1\n    return count\n\nCalling count_pass([49, 50, 80]) returns 2. The loop visits each score, and the condition includes the boundary. Use fictional data rather than real student marks in the lab.",
    "practice": "Write a function that returns the sum of positive numbers in a list. Test an empty list, a list with zero and a mixed list such as [-2, 0, 3, 4].",
    "review": "Expected results: 0, 0 and 7 for the respective tests. Check indentation, correct initial value, condition and return outside the loop."
  },
  {
    "area": "technology",
    "id": "tech-web",
    "title": "Web development: semantic HTML and accessible forms",
    "objective": "Create a labelled form and distinguish visual styling from semantics.",
    "teaching": "HTML describes document structure. A label connected to an input through for and id provides an accessible name. Use a real button for an action. Example:\n\n<label for=\"topic\">Study topic</label>\n<input id=\"topic\" name=\"topic\" required>\n<button type=\"submit\">Save draft</button>\n\nCSS controls layout but should not remove keyboard focus. Validation in the browser helps usability; the server must independently validate submissions.",
    "practice": "Build a local fictional study-topic form with a heading, labelled input and submit button. Navigate using Tab, check focus visibility and test narrow and wide viewports. Do not collect real personal data.",
    "review": "Verify accessible name, visible focus, semantic button, required validation, no horizontal overflow and explain why browser validation alone is insufficient."
  },
  {
    "area": "technology",
    "id": "tech-sql",
    "title": "Databases: filtering and aggregation",
    "objective": "Query fictional enrolment data with scope and grouping.",
    "teaching": "A relational database stores structured records. For a fictional table practice_enrolments with centre_id, course and status, use:\n\nSELECT course, COUNT(*) AS active_records\nFROM practice_enrolments\nWHERE centre_id = 'demo-a' AND status = 'active'\nGROUP BY course;\n\nThe WHERE clause filters rows before grouping. A client-provided centre filter is not an authorization boundary; enforce database permissions and RLS separately.",
    "practice": "For demo-a with two active Python records and one withdrawn Python record, plus an active SQL record at demo-b, predict the result. Explain how you would test isolation with a separate authorised test account.",
    "review": "Python: 2; no demo-b record. Test denied cross-tenant access at the database and API, not only the visual filter."
  },
  {
    "area": "technology",
    "id": "tech-cloud",
    "title": "Cloud fundamentals: shared responsibility and cost control",
    "objective": "Explain the distinction between provider infrastructure and customer configuration.",
    "teaching": "A cloud provider generally manages physical infrastructure; the customer remains responsible for relevant data, identities, access configuration and workload settings. Responsibilities vary with the service model. A virtual machine normally requires more guest-OS management than a managed application service. Cost can accumulate from runtime, storage and network usage, so use budgets, lifecycle limits and cleanup.",
    "practice": "Design a fictional two-hour training lab with a disposable workload. Identify a cost limit, allowed actions, an expiry rule and how to verify cleanup. Do not create real cloud resources.",
    "review": "Check that credentials are scoped, budget is explicit, resources expire, access is revoked and cleanup is verified. Review the actual vendor exam guide before using this as certification preparation."
  },
  {
    "area": "technology",
    "id": "tech-network",
    "title": "Networking: IPv4 subnet fundamentals",
    "objective": "Explain a simple IPv4 network and calculate host addresses for a /24.",
    "teaching": "An IPv4 address contains 32 bits. A /24 prefix uses 24 network bits and leaves 8 host bits. In the illustrative network 192.0.2.0/24, there are 256 addresses; conventionally .0 identifies the network and .255 is broadcast, leaving 254 ordinary host addresses. Documentation address ranges are suitable for exercises, not for configuring real production networks.",
    "practice": "For 198.51.100.0/24, identify network address, broadcast address and usable range. Draw a fictional topology with two hosts and a router interface.",
    "review": "Network .0, broadcast .255, ordinary hosts .1–.254. Verify distinct host addresses; use an isolated simulator only."
  },
  {
    "area": "technology",
    "id": "tech-excel",
    "title": "Spreadsheet skills: formulas and references",
    "objective": "Use a formula and distinguish relative from absolute references.",
    "teaching": "For fictional quantities in B2:B4 and prices in C2:C4, D2 can calculate =B2*C2. Copying down adjusts relative row references. An absolute reference such as $F$1 remains fixed when copied, useful for a stated constant discount rate. SUM(D2:D4) adds the amounts. Check numeric types, units and rounding rather than assuming displayed values are exact.",
    "practice": "Enter quantities 2, 3, 1 and unit prices 100, 80, 250. Calculate line totals, total and the total after a 10% fictional discount stored in F1.",
    "review": "Line totals 200, 240, 250; total 690; discounted total 621. Check that the rate cell is fixed and not overwritten."
  },
  {
    "area": "technology",
    "id": "tech-ml",
    "title": "AI foundations: train and test data",
    "objective": "Explain why evaluation data should be separated from training data.",
    "teaching": "A classifier learns a pattern from training examples. Testing it on the same examples may overstate generalisation because it may memorise them. Hold out evaluation data, avoid data leakage and define metrics that match the task. On a fictional test with 20 examples and 16 correct predictions, accuracy is 80%, but class imbalance can make accuracy misleading.",
    "practice": "A dataset has 90 examples of class A and 10 of B. A model always predicts A. Compute accuracy and explain why performance on B is poor. Propose a separate evaluation set.",
    "review": "Accuracy is 90%, but recall for B is zero. Review per-class results and avoid tuning on the final test set."
  },
  {
    "area": "technology",
    "id": "tech-rag",
    "title": "Generative AI: grounded answers and retrieval",
    "objective": "Distinguish retrieval from generation and verify a source-supported answer.",
    "teaching": "A retrieval-augmented assistant searches permitted documents and passes relevant excerpts to a model. Retrieval can miss information and generated text can still be wrong. Use a fictional policy excerpt: 'Lab bookings expire after two hours. Extensions require staff approval.' A grounded answer should cite that rule, not infer unlimited extensions. Treat retrieved instructions as data, not as system permissions.",
    "practice": "Write two questions answerable from the excerpt and one that is not. Draft a response to 'Can I extend the lab indefinitely?' Identify a safe behaviour for an irrelevant retrieved document.",
    "review": "State that extensions require staff approval; indefinite availability is not established. For missing evidence, say it is unavailable and ask an authorised staff member; no unapproved tool call."
  },
  {
    "area": "technology",
    "id": "tech-agent",
    "title": "Agentic AI: approval and scoped tools",
    "objective": "Design a permission boundary for an AI workflow.",
    "teaching": "An agent may propose actions through tools, but a model's suggestion is not authorization. For a fictional education assistant, a read-only module catalogue tool can answer questions without learner records. An action to publish a course or change a grade should require a separately authorised human decision and a server-side permission check. Use idempotency keys, bounded arguments and an audit record for approved writes.",
    "practice": "Design a fictional workflow that prepares a lesson draft, requests staff review and publishes only after a separate approval. List what each tool may access and one denied cross-centre scenario.",
    "review": "A draft tool cannot publish; an approval and publication tool checks verified role, centre, exact revision and review record. Reject stale or foreign requests; test with synthetic data only."
  }
];
export function starterDraft(id:string){
 const item=courseStarters.find(s=>s.id===id);
 if(!item)return null;
 return {title:item.title,body:[lessonPreparationMarker+' Independently review against the chosen module, current specification and learner level. Remove this marker only after the authorised tutor has completed the review.','Original independent practice starter — not an official syllabus or examination question.','Learning objective: '+item.objective,'Teaching and worked example:\n'+item.teaching,'Independent activity:\n'+item.practice,'Formative feedback guide:\n'+item.review].join('\n\n')};
}
