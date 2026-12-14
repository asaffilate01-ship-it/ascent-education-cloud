import {buildScenarioDrafts,type ScenarioDraft} from './januaryScenarioDraftBuilder';
/** Original practice paths, not official assessments. */
const drafts:readonly ScenarioDraft[]=[
  [
    "school-english",
    "Interpretation clinic",
    "Support a literary interpretation with precise evidence.",
    "Original passage: 'The gate creaked. A single light remained in the empty hall. Ali stopped before stepping inside.'",
    "Distinguish observable details from plausible but uncertain interpretations.",
    "Write a different supported reading of the passage.",
    [
      "Which is a supported observation?",
      "Ali stopped before entering",
      "Ali was definitely afraid of a ghost",
      "The text explicitly describes a pause but gives no certain explanation for it."
    ],
    [
      "Which detail could support an atmosphere of isolation?",
      "A single light in the empty hall",
      "A crowd cheering in the hall",
      "The word empty and the solitary light are evidence available in the passage."
    ],
    [
      "Which analytical sentence is appropriately qualified?",
      "The pause may suggest hesitation, although its cause is unstated",
      "The pause proves Ali had experienced a frightening event",
      "An interpretation may be supported without being the only possible explanation."
    ]
  ],
  [
    "school-commerce",
    "Stall economics",
    "Separate contribution, profit and cash timing.",
    "A fictional stall sells 25 kits at PKR 200 each; variable cost is 120 per kit; fixed fee is 800.",
    "Contribution is sales less variable costs, before deducting fixed costs.",
    "Recalculate at 30 kits, keeping price and costs fixed.",
    [
      "What is sales revenue?",
      "PKR 5,000",
      "PKR 2,000",
      "Revenue equals 25 times 200; 2,000 is contribution, not revenue."
    ],
    [
      "What is unit contribution?",
      "PKR 80",
      "PKR 120",
      "Subtract variable cost per unit from price: 200 minus 120 equals 80."
    ],
    [
      "What is profit, and does credit sales guarantee cash?",
      "PKR 1,200; no cash guarantee",
      "PKR 2,000; all sales guarantee cash",
      "Total contribution 2,000 less fixed 800 equals 1,200; receipts depend on payment timing."
    ]
  ],
  [
    "school-computing",
    "Trace and boundary",
    "Trace a count and test the equality boundary.",
    "A paper algorithm counts entries of at least 6 in [5,6,9,6,0].",
    "Use >= for inclusive thresholds and initialise the accumulator once.",
    "Test an empty list and a different inclusive threshold.",
    [
      "Which condition implements the rule?",
      "value >= 6",
      "value > 6",
      "The words at least include the boundary value six."
    ],
    [
      "Which of the five entries satisfy the rule?",
      "6, 9 and 6",
      "9 only",
      "Both instances of six meet the inclusive condition as does nine."
    ],
    [
      "For [3,4,4,5] with threshold at least 4, what is the count?",
      "3",
      "1",
      "The two fours and five satisfy the inclusive condition; a strict comparison misses both fours."
    ]
  ],
  [
    "ielts-speaking",
    "Develop the response",
    "Give a direct reasoned spoken answer and respond to follow-up.",
    "Original practice question: Do you prefer revising alone or with a partner? This is not an official test.",
    "A relevant response states a preference, reason and example rather than a memorised speech.",
    "Record a short response to an unfamiliar comparison question.",
    [
      "Which opening addresses the question directly?",
      "I usually revise alone because it helps me concentrate.",
      "Education is a very important topic in modern society.",
      "The first answer establishes a relevant position and a specific reason."
    ],
    [
      "Which sentence develops that reason?",
      "For example, I can spend longer on a difficult calculation.",
      "There are many different things in the world.",
      "A concrete example links the preference to an observable learning task."
    ],
    [
      "If asked when a partner might help, which response fits?",
      "When I need someone to challenge my explanation.",
      "I prefer revising alone, as I said before.",
      "The follow-up calls for a new condition or limitation, not a repeated opening."
    ]
  ],
  [
    "ielts-writing",
    "Reasoned paragraph",
    "Connect a claim, explanation and relevant example.",
    "Original question: Should centres provide optional advance reading?",
    "A reasoned position should not imply evidence or guarantees that have not been supplied.",
    "Draft a qualified paragraph on optional recordings.",
    [
      "Which position is precise?",
      "Short optional outlines could help learners prepare questions.",
      "Advance reading always makes every learner pass.",
      "A qualified claim is more defensible than an unsupported universal promise."
    ],
    [
      "Which example directly develops the position?",
      "A brief vocabulary list can help a learner identify unfamiliar terms before class.",
      "A centre has a large car park.",
      "The vocabulary example explains the preparation benefit in the stated claim."
    ],
    [
      "Which ending acknowledges a meaningful limitation?",
      "Provide accessible alternatives for learners who lack internet or time.",
      "Make all preparation mandatory regardless of access.",
      "An appropriate limitation addresses access and supports a realistic qualified policy."
    ]
  ],
  [
    "ielts-listening",
    "Corrections and final details",
    "Recognise corrected information in a text-based listening-strategy example.",
    "Written illustration: 'We planned room four, but the final booking is room seven. Bring a notebook, not a tablet.'",
    "This is practice in interpreting correction cues, not an audio listening test.",
    "Ask a tutor to read an unfamiliar announcement without showing the script.",
    [
      "Which room is the final arrangement?",
      "Room seven",
      "Room four",
      "The phrase final booking explicitly replaces the earlier room."
    ],
    [
      "Which cue signals a change?",
      "but the final booking",
      "We planned",
      "The contrast followed by final booking signals the updated arrangement."
    ],
    [
      "A new written example says 'Tuesday—sorry, Thursday.' Which detail should be retained?",
      "Thursday",
      "Tuesday",
      "The correction supersedes the first mentioned day; preserve the first answer separately in practice."
    ]
  ],
  [
    "acca-double-entry",
    "Cash and credit",
    "Record fictional capital, sales and collection without double counting.",
    "A fictional service firm receives PKR 25,000 capital, makes a 6,000 credit sale and collects 2,000 of that debt.",
    "Each journal has equal debit and credit entries; collecting a receivable does not make a second sale.",
    "Journal a further 1,000 receipt and reconcile balances.",
    [
      "How is the capital recorded?",
      "Debit cash 25,000; credit capital 25,000",
      "Debit capital 25,000; credit cash 25,000",
      "Capital introduced increases the cash asset and the owner's equity."
    ],
    [
      "What is recorded for the credit sale?",
      "Debit receivables 6,000; credit revenue 6,000",
      "Debit cash 6,000; credit revenue 6,000",
      "No cash is received yet, so recognise the receivable under the stated exercise."
    ],
    [
      "After collecting 2,000, what are cash and receivables?",
      "Cash 27,000; receivables 4,000",
      "Cash 33,000; receivables zero",
      "Collection increases cash by 2,000 and reduces the original receivable; revenue remains 6,000."
    ]
  ],
  [
    "acca-cost-volume",
    "Contribution and target",
    "Calculate break-even and target-profit units.",
    "A fictional product sells for PKR 500, variable cost 300, fixed costs 8,000.",
    "Use unit contribution to cover fixed costs and any required profit.",
    "Recalculate if price changes to 460, holding costs constant.",
    [
      "What is unit contribution?",
      "PKR 200",
      "PKR 500",
      "Price less variable cost is 500 minus 300, not total revenue."
    ],
    [
      "What quantity breaks even?",
      "40 units",
      "16 units",
      "Fixed costs divided by contribution: 8,000 divided by 200 equals 40."
    ],
    [
      "What quantity gives target profit 4,000?",
      "60 units",
      "20 units",
      "Cover both fixed costs and desired profit: (8,000+4,000)/200 equals 60."
    ]
  ],
  [
    "acca-controls",
    "Reconciliation check",
    "Separate timing items and ledger adjustments.",
    "A fictional ledger records PKR 13,000, bank shows 11,600, deposit in transit 1,000 and unrecorded bank fee 400.",
    "Adjust each side for the items that affect that record; investigate unexplained differences.",
    "Describe a preventive control for refunds.",
    [
      "Which item adjusts the ledger?",
      "The 400 bank fee",
      "The deposit already recorded in the ledger",
      "The unrecorded fee reduces the ledger balance; the deposit is a bank timing item."
    ],
    [
      "What is the adjusted bank balance?",
      "PKR 12,600",
      "PKR 10,600",
      "Add the in-transit deposit to the bank statement for this simplified reconciliation."
    ],
    [
      "What is the adjusted ledger balance and next step?",
      "12,600; retain evidence and verify the deposit clears",
      "13,000; ignore remaining differences",
      "Ledger less bank fee equals 12,600. Matching requires actual supporting evidence, not an assumption."
    ]
  ],
  [
    "tech-web",
    "Accessible form check",
    "Identify semantic HTML controls and distinguish frontend validation from authorization.",
    "A local fictional form uses placeholder-only text input and a styled div to submit.",
    "Use an associated visible label and native button; enforce permission and validation separately on the server.",
    "Test a second local form using only keyboard navigation.",
    [
      "What makes a field name accessible and visible?",
      "A label associated using for and id",
      "Placeholder text alone",
      "An associated label remains visible after typing and provides the field's accessible name."
    ],
    [
      "Which action element has native keyboard behaviour?",
      "A button element",
      "A clickable generic div",
      "Native buttons provide expected focus and activation semantics without recreating them manually."
    ],
    [
      "Does HTML required establish server permission?",
      "No; server must check actual identity and access",
      "Yes; client validation is authorization",
      "A browser validation rule can be bypassed and does not grant permission to change records."
    ]
  ],
  [
    "tech-cloud",
    "Confirm resource teardown",
    "Distinguish stopped compute from verified resource cleanup.",
    "A fictional lab costs 12 units per compute hour and 4 per retained disk day; run time is two hours, retained disk two days.",
    "Account for each stated billed resource and verify cleanup independently.",
    "Design an offline lab expiry checklist and escalation.",
    [
      "What is the compute charge?",
      "24 fictional units",
      "12 fictional units",
      "Two hours at twelve units per hour gives twenty-four."
    ],
    [
      "What is the retained disk charge?",
      "8 fictional units",
      "Zero because the VM stopped",
      "Disk retention is a separate charge in the stated model."
    ],
    [
      "What is total and what confirms cost has stopped?",
      "32 units; verify deletion and billing evidence",
      "24 units; the stop request proves all resources ended",
      "Compute plus disk equals 32; a stop request alone does not prove storage was removed."
    ]
  ],
  [
    "tech-network",
    "Subnet boundaries",
    "Identify conventional /24 host and reserved addresses.",
    "Use only the reserved paper documentation network 198.51.100.0/24.",
    "A conventional /24 has 256 addresses; network and broadcast addresses are not ordinary hosts.",
    "Repeat on paper for 192.0.2.0/24.",
    [
      "Which is the network address?",
      "198.51.100.0",
      "198.51.100.1",
      "All eight host bits zero identify the network in this conventional /24."
    ],
    [
      "Which is the broadcast address?",
      "198.51.100.255",
      "198.51.100.254",
      "All host bits one identify the conventional subnet broadcast address."
    ],
    [
      "Which pair can be assigned as distinct conventional hosts?",
      "198.51.100.10 and 198.51.100.11",
      "198.51.100.0 and 198.51.100.255",
      "Ordinary host assignments range from .1 to .254; do not configure this example on a live network."
    ]
  ],
  [
    "tech-excel",
    "Fixed reference practice",
    "Copy formulas using correct relative and absolute references.",
    "In a fictional sheet B2=4, C2=100, F1=10% discount; row 3 has B3=2 and C3=150.",
    "Fix the shared discount cell and let quantity and price move with the copied row.",
    "Change the discount and calculate both outputs independently.",
    [
      "Which formula belongs in D2?",
      "=B2*C2*(1-$F$1)",
      "=$B$2*$C$2*(1-F1)",
      "The row references for quantity and price move; the shared discount must stay fixed."
    ],
    [
      "What is D2?",
      "360",
      "400",
      "Four at 100 less ten percent gives 360."
    ],
    [
      "After copying to D3, what is the value?",
      "270",
      "360",
      "Row three has 2 times 150 times 0.9 = 270; it must not reuse row two quantity."
    ]
  ],
  [
    "tech-ml",
    "Hold-out evidence",
    "Distinguish training, evaluation and leakage.",
    "A toy classifier gets 9 of 10 correct on examples used in its training, including duplicates.",
    "Use an untouched representative evaluation set; explain what a metric measures.",
    "Design a synthetic train/test split that keeps near-duplicates together.",
    [
      "Does the 9/10 establish generalisation?",
      "No; these training examples may inflate performance",
      "Yes; it proves 90% on all future data",
      "Training-set performance is not independent evidence of performance on new examples."
    ],
    [
      "What helps avoid duplicate leakage?",
      "Group near-duplicates before splitting the data",
      "Place copies of each example in both sets",
      "Keeping related examples together prevents nearly identical training and test content."
    ],
    [
      "With TP=8, FP=2, FN=4, what is precision?",
      "80%",
      "66.7%",
      "Precision = 8/(8+2). Recall instead uses 8/(8+4); both need appropriate evaluation data."
    ]
  ],
  [
    "tech-agent",
    "Permission at execution",
    "Design an exact human approval boundary for a toy workflow.",
    "A fictional assistant proposes publishing lesson revision 4. A tutor approves revision 4, then revision 5 is saved.",
    "Approval applies to the named revision and authorized actor; stale approvals must not execute.",
    "Design a negative test for a revoked assignment.",
    [
      "Can revision 5 be published using the old approval?",
      "No; obtain exact current revision review",
      "Yes; the lesson ID stayed the same",
      "The approved content differs from the current revision, even if the lesson ID is unchanged."
    ],
    [
      "Who authorizes an actual action?",
      "A verified human reviewer and server permission check",
      "The model's own recommendation",
      "A model recommendation does not confer institutional authority or backend access."
    ],
    [
      "What should an unchanged successful request retry do?",
      "Return the original receipt without another effect",
      "Publish again with a fresh key",
      "Stable request identity and exact scope prevent duplicate consequential operations."
    ]
  ],
  [
    "jan-school-rate",
    "Secant to tangent",
    "Calculate a rate of change for a simple quadratic model.",
    "Fictional position s(t)=t²+3t metres for time in seconds.",
    "Average rate uses differences over an interval; instantaneous rate uses the derivative at one point.",
    "Try another quadratic and label units.",
    [
      "What is s(2)?",
      "10 metres",
      "7 metres",
      "Substitute t=2: 4+6 gives ten metres."
    ],
    [
      "What is the average rate from 2 to 4?",
      "9 m/s",
      "18 m/s",
      "s(4)=28; subtract 10 and divide the difference of 18 by two seconds."
    ],
    [
      "What is the instantaneous rate at t=3?",
      "9 m/s",
      "6 m/s",
      "The derivative is 2t+3, so at three the result is nine; the midpoint agreement is specific to this model."
    ]
  ],
  [
    "jan-school-circuits",
    "Parallel branch model",
    "Use ideal branch voltage and Ohm's law on paper.",
    "An ideal 12 V supply has parallel branches of 4 Ω and 6 Ω. This is paper only.",
    "Each parallel branch sees the same ideal voltage; currents add.",
    "Repeat a paper model with different resistances.",
    [
      "What current flows in the 4 Ω branch?",
      "3 A",
      "2 A",
      "I=V/R gives twelve divided by four = three amperes."
    ],
    [
      "What is the total current?",
      "5 A",
      "3 A",
      "The second branch is 12/6=2 A; parallel branch currents add to five."
    ],
    [
      "If the 6 Ω branch opens, what remains under the ideal model?",
      "3 A total",
      "Zero current in every branch",
      "The other parallel path remains connected to the ideal voltage source. No physical experiment required."
    ]
  ],
  [
    "jan-school-dilution",
    "Amount and final volume",
    "Compute dilution under a conservation model.",
    "Paper example: 50 mL at 0.4 mol/L, diluted to 200 mL final volume without reaction or loss.",
    "Convert volumes to litres and conserve amount of solute.",
    "Compare a final volume instruction with an amount-added instruction.",
    [
      "How much solute is initially present?",
      "0.020 mol",
      "20 mol",
      "Fifty millilitres is 0.050 litres; multiply by 0.4 mol/L."
    ],
    [
      "What is final concentration?",
      "0.10 mol/L",
      "0.40 mol/L",
      "Divide 0.020 mol by final volume 0.200 L."
    ],
    [
      "If instead 200 mL of solvent is added, assuming additive volumes, what is the concentration?",
      "0.080 mol/L",
      "0.10 mol/L",
      "The final volume would be 0.250 L; 0.020/0.250 gives 0.080. Paper model only."
    ]
  ],
  [
    "jan-school-enzyme",
    "Observed peak versus optimum",
    "Interpret simulated rate data with limitations.",
    "Fictional rates at 20,30,40,50°C are 2,6,8,3 units/min.",
    "A measured maximum does not establish an exact optimum between sampled points.",
    "Propose additional temperatures and controlled variables.",
    [
      "Which temperature has the highest measured rate?",
      "40°C",
      "50°C",
      "The maximum observed rate is eight units per minute at forty degrees."
    ],
    [
      "Can we prove the exact optimum is 40°C?",
      "No; other temperatures were not sampled",
      "Yes; the table contains a peak",
      "The table is limited to four temperatures and does not establish all possible rates."
    ],
    [
      "Which follow-up improves the investigation?",
      "Repeat measurements near the peak while holding pH and substrate constant",
      "Change pH and substrate at every temperature",
      "Repeats and controlled variables help distinguish temperature effects from other changes."
    ]
  ],
  [
    "jan-school-synthesis",
    "Combine viewpoints",
    "Create a qualified synthesis using both original sources.",
    "A says later library hours may help learners but require funding. B suggests a limited trial to measure demand.",
    "Identify the common goal and distinction before making a supported combined proposal.",
    "Write a short paragraph with explicit attribution.",
    [
      "What concern is shared?",
      "Improving access to study facilities",
      "A proven increase in exam marks",
      "Both address study access; neither provides exam performance evidence."
    ],
    [
      "What difference matters?",
      "A identifies a possible benefit; B proposes testing demand first",
      "Both state that costs have been fully measured",
      "B calls for a trial, while A notes the potential benefit and funding need."
    ],
    [
      "Which conclusion fairly synthesizes the views?",
      "Trial extended hours and evaluate demand and cost before expansion",
      "Extend permanently because results are already proven",
      "A qualified trial incorporates both concerns without inventing results."
    ]
  ],
  [
    "jan-school-boolean",
    "Boolean boundaries",
    "Choose correct integer validation and distinguish AND from OR.",
    "A fictional score must be an integer between 3 and 12 inclusive.",
    "All requirements must hold together; test outside both boundaries.",
    "Write a truth table for a different inclusive range.",
    [
      "Which rule represents the bounds?",
      "score >= 3 AND score <= 12",
      "score >= 3 OR score <= 12",
      "An OR between the bounds would accept values outside the permitted interval."
    ],
    [
      "Which test exposes the upper bound?",
      "12 and 13",
      "6 and 7 only",
      "Twelve is valid and thirteen invalid; middle values alone do not test the boundary."
    ],
    [
      "Which input must be rejected even though its numeric value is in range?",
      "The string '8' under the stated integer-only contract",
      "Integer 8",
      "The type condition is a separate requirement, not implied by the numerical comparison."
    ]
  ],
  [
    "jan-ielts-diagnostic",
    "Evidence inventory",
    "Choose a four-skill starting plan without unsupported score claims.",
    "A fictional learner has comparable reading samples, one short listening exercise, assisted writing and no recent speaking observation.",
    "Record conditions and missing evidence separately for each skill.",
    "Design a balanced follow-up week using unfamiliar practice tasks.",
    [
      "What can be concluded about speaking?",
      "Recent speaking performance is not established",
      "Speaking ability is zero",
      "Missing evidence is not proof of weak or strong performance."
    ],
    [
      "How should assisted writing be recorded?",
      "With its assistance and timing conditions",
      "As identical to every timed task",
      "Conditions affect comparability and should be visible in the evidence record."
    ],
    [
      "Which next plan is defensible?",
      "Collect comparable speaking and writing samples and targeted listening evidence",
      "Predict an official band from reading alone",
      "Readiness needs evidence across skills; independent practice does not certify an official result."
    ]
  ],
  [
    "jan-ielts-task1-academic",
    "Overview from data",
    "Compare a fictional chart without inventing causal claims.",
    "A fictional table gives online bookings 30,40,55 and desk bookings 60,50,45 across three months.",
    "Identify the overall trends and support them with correct measures.",
    "Write a two-sentence overview of another dataset.",
    [
      "What is the main trend?",
      "Online rises while desk bookings fall",
      "Both categories increase",
      "The online series increases and desk series decreases across the three observations."
    ],
    [
      "What is the change in online bookings?",
      "25 bookings",
      "25 percentage points",
      "The unit is number of bookings; 55 minus 30 gives twenty-five bookings."
    ],
    [
      "Which interpretation is justified?",
      "Online exceeded desk bookings in the third month; causes are not given",
      "The online increase proves desk fees were raised",
      "Fifty-five exceeds forty-five in the third month, but the table supplies no causal explanation."
    ]
  ],
  [
    "jan-ielts-task1-general",
    "Letter purpose and register",
    "Cover requested points in a clear formal letter.",
    "Fictional prompt: ask a course organiser to confirm equipment, arrival time and how to request access arrangements.",
    "Use the relationship and task points to choose clear register and organization.",
    "Draft a short original letter about a changed workshop date.",
    [
      "Which opening states the purpose?",
      "I am writing to clarify the joining arrangements for the workshop.",
      "I am writing about many interesting experiences.",
      "The first sentence identifies a specific reason for contacting the organiser."
    ],
    [
      "What should the middle cover?",
      "Equipment, arrival time and access-arrangement process",
      "Only equipment",
      "All three requested points need to be addressed in the draft."
    ],
    [
      "Which closing is appropriate?",
      "I would appreciate confirmation before the workshop.",
      "You must guarantee everything immediately.",
      "A specific courteous request suits the relationship and avoids unsupported demands."
    ]
  ],
  [
    "jan-ielts-error-review",
    "First-pass and correction",
    "Classify mistakes and select a follow-up practice method.",
    "Original notice: the room opens Monday and Wednesday; Wednesday is for beginners; Saturday depends on staffing.",
    "Keep initial responses, locate exact evidence and choose a similar unfamiliar task.",
    "Create a new notice with an exception and condition.",
    [
      "What type of mistake is 'Saturday is confirmed'?",
      "Misunderstood condition",
      "Incorrect spelling only",
      "The phrase depends on staffing makes the Saturday session conditional."
    ],
    [
      "What should be preserved before correction?",
      "The learner's initial answer",
      "Only the final corrected answer",
      "Keeping the first response makes the observed difficulty visible."
    ],
    [
      "Which follow-up tests transfer?",
      "Read a new notice with a different conditional opening",
      "Repeat the original answer until it is memorised",
      "An unfamiliar comparable task provides better evidence of whether the strategy transfers."
    ]
  ]
];
export const additionalJanuaryScenarios=buildScenarioDrafts(drafts);
