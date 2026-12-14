import type {ClassroomDeliveryGuide} from './classroomDeliveryGuides';
/** Original classroom plans for tutor review. */
export const additionalClassroomDeliveryGuides:readonly ClassroomDeliveryGuide[]=[
  {
    "lessonId": "school-chemistry",
    "title": "Atom-count workshop",
    "before": "Prepare paper molecule cards for N₂, H₂ and NH₃, with separate element-count columns. Check that learners can interpret subscripts without changing a formula.",
    "during": "Build N₂ + H₂ → NH₃ on paper. Choose coefficients 1, 3, 2 and count each element on both sides. Ask learners to explain why changing NH₃ to NH₂ is not a balancing operation.",
    "after": "Give the new paper equation Al + O₂ → Al₂O₃. Ask pairs to propose coefficients, then verify aluminium and oxygen in an independent inventory.",
    "review": "Expected 4Al + 3O₂ → 2Al₂O₃, with 4 Al and 6 O on each side. Diagnose confusion between coefficients and subscripts; no physical chemicals or reaction required."
  },
  {
    "lessonId": "school-commerce",
    "title": "Profit and cash clinic",
    "before": "Prepare a fictional stall with 20 items sold at PKR 250, variable cost PKR 150 per item and fixed event fee PKR 900. Ask which amounts change with volume.",
    "during": "Have learners calculate revenue 5,000, variable costs 3,000, contribution 2,000 and profit 1,100. Discuss a customer paying later and why revenue does not guarantee cash.",
    "after": "Change volume to 25, holding the given price and unit cost fixed. Ask for profit and an example of a cash movement not represented by profit.",
    "review": "Expected revenue 6,250, variable costs 3,750, contribution 2,500, profit 1,600. Accept supported cash-flow examples and note the fixed-cost assumption."
  },
  {
    "lessonId": "school-computing",
    "title": "Algorithm trace clinic",
    "before": "Provide a blank trace table with input, comparison result and count columns. Establish a fictional rule: count readings greater than or equal to 8.",
    "during": "Trace [7,8,12,0,8] starting from zero; count becomes 0,1,2,2,3. Ask learners to compare >8 with >=8 and explain how equality changes the outcome.",
    "after": "Set a different threshold of 3 and provide [2,3,3,4]. Ask learners to trace both comparisons and design an empty-input test.",
    "review": "Expected >=3 count 3, >3 count 1, empty list 0. Check each intermediate value and whether the accumulator was initialised once outside the loop."
  },
  {
    "lessonId": "ielts-speaking",
    "title": "Direct answer and follow-up",
    "before": "Prepare original questions about preferred study times, familiar learning activities and a helpful place to revise. Agree short speaking turns and accessible recording or note-taking.",
    "during": "Model a direct preference, a reason and one concrete example. Ask a partner to follow up with 'When might the opposite preference be better?' Practise answering the new question.",
    "after": "Ask for an unfamiliar response comparing individual and group revision, followed by a limitation. Each learner identifies one unclear phrase and repeats that section.",
    "review": "Review relevance, intelligibility and developed reasons. Accept varied viewpoints; do not judge accent alone or treat this independent practice as an official band."
  },
  {
    "lessonId": "ielts-writing",
    "title": "Argument-building workshop",
    "before": "Provide the original prompt: Should centres offer optional practical projects alongside academic study? Ask learners to identify the issue, audience and possible qualified positions.",
    "during": "Model a reason with a fictional example of a budgeting project. Have learners distinguish explanation from example, and develop a counterpoint about time or access.",
    "after": "Ask for an introduction and one developed paragraph on the new question of optional advance reading. Learners underline their position and remove an unsupported generalisation.",
    "review": "Assess logical connection, relevance and sentence control. A strong response can qualify its claim; no invented statistics or official IELTS band prediction."
  },
  {
    "lessonId": "ielts-reading",
    "title": "Claims and evidence clinic",
    "before": "Prepare the original notice: 'The club met only on Wednesdays in March. Attendance increased from 14 to 20. Staff did not collect learners’ exam results.' Set a brief reading interval.",
    "during": "Ask learners to classify: attendance increased; regular meetings were on Tuesdays; exam marks improved. Require precise wording for supported and contradicted claims.",
    "after": "Provide a new notice: 'The lab opened only on Mondays in April. Six learners attended the first session; transport was not surveyed.' Create three classifications with evidence.",
    "review": "First notice: supported, contradicted, not stated. Second: Monday opening supported, Tuesday opening contradicted, transport patterns not stated. Separate absence of evidence from contradiction."
  },
  {
    "lessonId": "acca-accruals",
    "title": "Reporting-period workshop",
    "before": "Prepare a timeline for a fictional PKR 36,000 annual insurance policy beginning 1 September, reporting at 31 December. Confirm even monthly coverage and no opening adjustment.",
    "during": "Divide by 12 to obtain 3,000 monthly; four elapsed months give 12,000 expense and 24,000 prepayment. Add an unpaid December electricity cost of 2,500.",
    "after": "Use a new 48,000 annual policy beginning 1 November. At December year end, calculate expense, prepayment and explain the entry for an unpaid 1,800 bill.",
    "review": "Expected 8,000 expense and 40,000 prepayment; debit expense and credit accrual 1,800. Distinguish cash, expense and liabilities; simplified practice, verify applicable syllabus."
  },
  {
    "lessonId": "acca-controls",
    "title": "Reconciliation and exceptions",
    "before": "Provide a fictional receipts ledger of PKR 12,000, a bank statement of 10,600, deposit in transit 1,000 and bank fee 400. Ask for evidence categories.",
    "during": "Reconcile ledger after bank fee to 11,600 and bank statement plus deposit in transit to 11,600. Distinguish preventive refund approval from detective reconciliation.",
    "after": "Give another ledger of 15,000, bank 13,800, in-transit deposit 1,000, bank fee 200. Ask for the adjusted balances and an exception escalation plan.",
    "review": "Both adjusted balances 14,800. Require supporting deposit/fee evidence and independent reviewer; unresolved discrepancies must be investigated without assuming dishonesty."
  },
  {
    "lessonId": "tech-web",
    "title": "Accessible form lab",
    "before": "Prepare a local blank HTML page and a fictional study request requiring a topic and practice-format choice. No real names, accounts or network submissions are needed.",
    "during": "Demonstrate label-for/id associations, fieldset/legend for related choices and keyboard focus. Compare a placeholder-only control with a visible label. Add understandable validation feedback.",
    "after": "Ask learners to build a local form with two labelled fields and keyboard-test it at narrow width. Record whether labels, focus and errors remain visible.",
    "review": "Check semantic names, unique IDs, native buttons, readable errors and no real submission. Explain that server validation and authorization are separate from client UX."
  },
  {
    "lessonId": "tech-network",
    "title": "Documentation subnet clinic",
    "before": "Use the reserved example network 192.0.2.0/24 on paper. Ask learners to explain the difference between a network prefix, host address and broadcast address.",
    "during": "List .0 as the network, .255 as broadcast and .1–.254 as conventional host addresses. Assign three unique example hosts and discuss why duplicates conflict.",
    "after": "For 198.51.100.0/24, ask for network, broadcast, usable range and conventional host count. Explain why no example should be configured on a live network.",
    "review": "Expected .0 network, .255 broadcast, .1–.254, 254 usable hosts. Check notation and unique assignments; use isolated simulation or paper only."
  },
  {
    "lessonId": "tech-excel",
    "title": "Formula-copy workshop",
    "before": "Prepare a fictional sheet with quantities 2 and 5, prices 120 and 60, and a single discount of 10% in F1. Ask which cells must move when copied.",
    "during": "Write =B2*C2*(1-$F$1) in D2, then copy to D3. Compare independent arithmetic of 216 and 270 with the sheet. Change the rate to test both rows.",
    "after": "Add a new quantity 4, price 80 and change the discount to 5%. Predict all three discounted amounts and the total before inspecting the formulas.",
    "review": "Expected 228,285,304; total 817. Check relative row movement, fixed discount and no hidden hard-coded rate. Use synthetic data only."
  },
  {
    "lessonId": "tech-ml",
    "title": "Training and evaluation workshop",
    "before": "Prepare twelve invented labelled examples of short messages, with a few near-duplicates. Ask learners why testing on training examples may overstate performance.",
    "during": "Group near-duplicates before splitting, hold a separate evaluation set aside and define an expected error count. Discuss not tuning repeatedly on the final test set.",
    "after": "Given fictional results TP=9, FP=3, FN=6, TN=12, calculate precision, recall and accuracy. Identify one limitation of the small sample.",
    "review": "Precision 75%, recall 60%, accuracy 70%. Discuss representation and leakage; no actual learner data, model training, consequential decisions or mastery inference."
  },
  {
    "lessonId": "tech-agent",
    "title": "Approval and action workshop",
    "before": "Give a paper workflow with a draft, exact revision, requested action, assigned tutor and review record. Ask which actor has authority to execute each stage.",
    "during": "Walk through valid approval, changed revision, revoked assignment and identical retry. Have learners specify the server checks and what evidence a receipt should contain.",
    "after": "Design a fictional action that proposes a revised lesson but must not publish it before a human approves. Write four denial or replay tests with expected side effects.",
    "review": "Check current tenant, actor, module, revision, approval and unique request reference. Stale/foreign/revoked attempts must not write; identical successful retry must not repeat an effect."
  },
  {
    "lessonId": "jan-school-rate",
    "title": "Secant and tangent clinic",
    "before": "Prepare the toy motion model s(t)=t²+2t metres for 0≤t≤5 seconds. Check substitution, differences and units before introducing a local rate.",
    "during": "Calculate s(1)=3, s(3)=15 and average rate 6 m/s. Derive s′=2t+2, then evaluate at t=2. Discuss why the symmetric quadratic example agrees.",
    "after": "Use s(t)=3t²−t over 1≤t≤3. Ask for average and instantaneous rate at t=2, and a statement explaining the meaning of each.",
    "review": "s(1)=2,s(3)=24; average 11 m/s, derivative 6t−1 gives 11 m/s. Avoid generalising equality to every function; verify learner prerequisites."
  },
  {
    "lessonId": "jan-school-circuits",
    "title": "Parallel-path paper clinic",
    "before": "Draw an ideal 6 V source and two parallel resistors 3 Ω and 6 Ω, with labelled branches. No real components, batteries or mains wiring.",
    "during": "Use I=V/R to find 2 A and 1 A; sum current 3 A. Calculate equivalent resistance 2 Ω, then compare a branch opened under the ideal source assumption.",
    "after": "For 10 V across parallel 5 Ω and 10 Ω resistors, predict branch and total currents, equivalent resistance and what changes if the 10 Ω branch opens.",
    "review": "Expected 2 A,1 A,3 A,10/3 Ω; opening second branch leaves 2 A. Check equal branch voltage and correct units. Paper or isolated simulator."
  },
  {
    "lessonId": "jan-school-dilution",
    "title": "Concentration and units clinic",
    "before": "Prepare an arithmetic model: 40 mL of a 0.25 mol/L solution, with no reaction or loss. Distinguish millilitres from litres and amount from concentration.",
    "during": "Calculate 0.040×0.25=0.010 mol. Compare dilution to 100 mL total (0.10 mol/L) with addition of 100 mL solvent (140 mL total, approximately 0.0714 mol/L).",
    "after": "Give a fresh model of 25 mL at 0.80 mol/L, diluted to 200 mL total. Ask learners to show amount, volume conversion and concentration.",
    "review": "Expected 0.020 mol and 0.10 mol/L. Require explicit final volume and stated assumptions; no preparation or handling of actual chemicals."
  },
  {
    "lessonId": "jan-school-enzyme",
    "title": "Simulated rate-data workshop",
    "before": "Give fictional rates 2,5,9,6,1 units/min at 10,20,30,40,50°C. Ask learners to label axes and identify the maximum observed measurement.",
    "during": "Plot points, compare trends, explain why the exact optimum may lie between sampled temperatures. Discuss pH and substrate concentration as controls and repeated observations.",
    "after": "Plan an extra set of four temperatures close to 30°C and describe how to report repeat variation, including one limitation of the simplified data.",
    "review": "Measured maximum 9 units/min at 30°C only. Accept sensible sampling, repeated measurements and controlled conditions; no real wet lab or claim of precise optimum."
  },
  {
    "lessonId": "jan-school-synthesis",
    "title": "Two viewpoints writing workshop",
    "before": "Share original views: A favours later library hours to widen access, noting staffing cost; B proposes one weekly trial to measure demand. Ask learners to find a shared concern.",
    "during": "Create a comparison table with claim, evidence and limitation for each view. Model a qualified synthesis using both without inventing attendance or costs.",
    "after": "Ask learners to write a new synthesis of 100–140 words and identify one piece of evidence they would need before making a permanent decision.",
    "review": "Check accurate attribution and meaningful difference, plus a supported qualified conclusion. Do not require one prescribed opinion; distinguish evidence from speculation."
  },
  {
    "lessonId": "jan-school-boolean",
    "title": "Boundary and truth-table clinic",
    "before": "Give the fictional rule: accept whole-number scores from 2 through 12 inclusive. Ask what the type check, lower bound and upper bound each accomplish.",
    "during": "Build a truth table for 1,2,12,13 and 4.5. Compare AND versus OR between the bounds, showing why OR admits out-of-range numbers.",
    "after": "Change the range to 0 through 15 and ask for six tests, including each boundary, values outside both ends, a decimal and numeric text.",
    "review": "Expect whole-number type AND lower AND upper. Test cases -1,0,15,16,2.5,'3'; only 0 and 15 valid under the stated contract."
  },
  {
    "lessonId": "jan-ielts-diagnostic",
    "title": "Four-skill evidence workshop",
    "before": "Prepare four short independent tasks: an original notice, a tutor-read announcement, a two-sentence writing prompt and a short spoken description. Agree comparable conditions.",
    "during": "Record task, observed difficulty and next action for each skill. Keep missing evidence explicit and separate performance observations from a formal assessment result.",
    "after": "Select one specific follow-up per skill, and one measurable target to revisit next week using an unfamiliar task under comparable conditions.",
    "review": "Check the four separate evidence types, realistic actions and no invented band. Use authorised records only; a missing sample is not evidence of zero ability."
  },
  {
    "lessonId": "jan-ielts-task1-general",
    "title": "Purpose and register clinic",
    "before": "Set a fictional letter: ask a course organiser to confirm arrival time, equipment provided and how to request a learning adjustment. Use made-up details.",
    "during": "Map each requested point to a sentence or paragraph. Model a polite direct opening and specific closing. Compare formal and friendly phrasing according to the relationship.",
    "after": "Ask for a fresh letter about a postponed practice workshop covering reason, alternative date and requested confirmation. Review all three task points.",
    "review": "Look for accurate task coverage, appropriate register and coherent purpose. Do not invent a confirmed remedy or official test score. Review grammar separately."
  },
  {
    "lessonId": "jan-ielts-error-review",
    "title": "First-answer error log",
    "before": "Prepare an original notice with normal opening days, a Friday exception and an unconfirmed additional session. Set a short agreed time limit and preserve initial responses.",
    "during": "Learners classify first-pass errors by detail, condition, transcription or incomplete response. Require evidence for corrected answers and a strategy linked to the observed error.",
    "after": "Use a fresh notice: 'The lab opens Mondays and Wednesdays; Wednesday is for beginners. Saturday opening depends on staffing.' Ask three detail questions under similar conditions.",
    "review": "Expected Monday/Wednesday, beginners, Saturday not confirmed. Compare initial responses, not just final corrections, and avoid formal band predictions."
  },
  {
    "lessonId": "jan-ielts-readiness",
    "title": "Evidence portfolio clinic",
    "before": "Give a fictional portfolio with recent reading and listening samples, writing completed with additional time, and no current speaking task. Ask what is comparable.",
    "during": "Construct a four-skill table with task conditions, supported observations, gaps and next steps. Discuss why missing or differently timed evidence requires caution.",
    "after": "Have learners schedule one comparable writing task and a tutor-led speaking sample, then list the test type and institution requirements to verify independently.",
    "review": "Review realistic evidence-led planning and explicitly missing skills. Do not infer an official band, entry eligibility, test booking or an admission outcome."
  },
  {
    "lessonId": "jan-acca-nrv",
    "title": "Inventory measurement clinic",
    "before": "Prepare two fictional inventory items: cost 500, expected price 620, selling cost 80; and cost 900, expected price 860, selling cost 70. Check the NRV formula.",
    "during": "Calculate NRV 540 and 790, compare per item with cost, yielding values 500 and 790. Discuss why a higher NRV is not an unrealised profit entry under the exercise assumptions.",
    "after": "Add item C cost 700, price 720, selling cost 60 and item D cost 400, price 470, selling cost 30. Calculate the two values and total.",
    "review": "Expected C 660, D 400, total 1,060; write-down 40 on C. Confirm costs and assumptions; independent simplified accounting practice, not an official exam item."
  },
  {
    "lessonId": "jan-acca-receivables",
    "title": "Write-off versus allowance clinic",
    "before": "Provide fictional gross receivables of PKR 100,000, a known write-off of 8,000 and a closing allowance of 2.5% of remaining receivables; opening allowance zero.",
    "during": "Record the specific write-off, leaving 92,000 gross; calculate allowance 2,300 and net 89,700. Compare the effects on expense and carrying value.",
    "after": "Give a fresh balance 50,000, specific write-off 2,000, allowance 4% after write-off. Ask for both adjustments and final net amount.",
    "review": "Expected gross 48,000, allowance 1,920, net 46,080. Check write-off ordering and assumptions; no real credit judgement or complete impairment policy."
  }
];
