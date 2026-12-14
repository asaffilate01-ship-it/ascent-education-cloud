import {buildScenarioDrafts,type ScenarioDraft} from './januaryScenarioDraftBuilder';
/** Remaining original practice paths for tutor review. */
const drafts:readonly ScenarioDraft[]=[
  [
    "jan-ielts-readiness",
    "Evidence before readiness",
    "Plan further independent preparation from comparable evidence.",
    "Fictional learner: two similar reading exercises, a writing sample completed with assistance and no recent speaking sample.",
    "Describe observations and limits separately; practice evidence does not certify IELTS results.",
    "Make a four-skill readiness table with specific next steps.",
    [
      "Which evidence can be compared most directly?",
      "The two similar reading exercises",
      "The missing speaking sample and assisted writing",
      "Comparable task conditions make the reading comparison more meaningful."
    ],
    [
      "What does missing speaking evidence mean?",
      "Speaking performance needs a new observation",
      "The learner cannot speak effectively",
      "Missing observations cannot support either a positive or negative performance conclusion."
    ],
    [
      "Which next action is appropriate?",
      "Arrange comparable speaking and writing practice and verify intended test requirements",
      "Guarantee the learner will meet admission requirements",
      "New evidence and independently verified requirements are needed before a consequential readiness decision."
    ]
  ],
  [
    "jan-acca-nrv",
    "Inventory item comparison",
    "Calculate lower of cost and estimated net realisable value.",
    "Fictional item A cost PKR 700, expected selling price 760, selling cost 100; item B cost 900, expected price 1,000, selling cost 80.",
    "Calculate NRV then compare each item's cost and NRV under the simplified exercise.",
    "Create two more item examples and explain any write-down.",
    [
      "What is the NRV of A?",
      "PKR 660",
      "PKR 760",
      "Estimated proceeds less relevant selling costs equals 760 minus 100."
    ],
    [
      "What value is used for B?",
      "PKR 900",
      "PKR 920",
      "B's NRV is 920; the lower amount is its cost of 900."
    ],
    [
      "What is the total inventory value?",
      "PKR 1,560",
      "PKR 1,580",
      "A is valued at 660 and B at 900. Do not offset A's write-down by recognising B's unrealised margin."
    ]
  ],
  [
    "jan-acca-receivables",
    "Write-off then allowance",
    "Calculate a closing net receivable from a specified simplified model.",
    "Gross receivables are PKR 80,000, including a known irrecoverable 5,000. A 4% closing allowance applies to remaining receivables.",
    "Remove the known write-off before applying the stated allowance percentage.",
    "Repeat for a new balance with a different specific write-off.",
    [
      "What is the remaining gross balance?",
      "PKR 75,000",
      "PKR 80,000",
      "Subtract the specific irrecoverable amount from gross receivables first."
    ],
    [
      "What is the closing allowance?",
      "PKR 3,000",
      "PKR 3,200",
      "Apply four percent to the remaining 75,000, not the earlier gross amount."
    ],
    [
      "What is the net receivable under this model?",
      "PKR 72,000",
      "PKR 77,000",
      "Remaining gross 75,000 less allowance 3,000 equals 72,000. This is independent simplified accounting practice."
    ]
  ],
  [
    "jan-acca-liquidity",
    "Ratios after payment",
    "Interpret current and quick ratios without treating them as a cash forecast.",
    "Fictional current assets PKR 120,000 include inventory 30,000. Current liabilities 80,000. Assume enough cash to pay 20,000 liabilities.",
    "Reduce both current assets and current liabilities when cash is used to settle liabilities.",
    "Name two further checks needed before judging liquidity.",
    [
      "What is the initial current ratio?",
      "1.5",
      "0.75",
      "Current assets divided by current liabilities: 120,000/80,000 = 1.5."
    ],
    [
      "What is the initial simplified quick ratio?",
      "1.125",
      "1.5",
      "Exclude inventory: (120,000−30,000)/80,000 = 1.125."
    ],
    [
      "After payment what is the current ratio, and what happened to cash?",
      "100,000/60,000 ≈ 1.67; cash fell",
      "120,000/60,000 = 2; cash stayed unchanged",
      "Payment reduces cash and liabilities equally. A higher ratio does not prove improved cash availability."
    ]
  ],
  [
    "jan-tech-phishing",
    "Safe verification",
    "Respond safely to a fictional suspicious credential request.",
    "A fictional message claims an account will close unless a learner shares a verification code. No real sender or destination is used.",
    "Do not interact with suspicious requests or share credentials; verify through an independent known channel.",
    "Draft a brief hypothetical incident report without secrets.",
    [
      "What is the safest immediate action?",
      "Do not share the code or use the supplied destination",
      "Send the code to prevent account closure",
      "A request for a verification code and urgency are reasons to stop and verify independently."
    ],
    [
      "How should the sender's claim be checked?",
      "Use a known official centre contact route",
      "Trust the familiar-looking display name",
      "Display names may be imitated; independent verification avoids relying on the suspicious message."
    ],
    [
      "What belongs in a report?",
      "Observable request, warning signs and safe next action",
      "Passwords, codes and an attempt to visit the suspicious site",
      "Report facts without revealing secrets or interacting with the potentially harmful destination."
    ]
  ],
  [
    "jan-tech-git",
    "Reconcile two changes",
    "Preserve distinct intended behaviours in a toy version-control example.",
    "Base config timeout=15, retries=1. Branch A sets timeout=25; branch B sets retries=2.",
    "Read the common base and both intended changes, then test the resolved behaviour.",
    "Create a different toy conflict and identify regression checks.",
    [
      "If both requirements still apply, what resolution fits?",
      "timeout=25, retries=2",
      "timeout=15, retries=1",
      "Both branches modify separate intended settings, so preserve both rather than discard them."
    ],
    [
      "What should be checked before resolution?",
      "Common base and each branch's intended behaviour",
      "Only which branch is newer",
      "The intended changes determine the resolution, not merely the most recent timestamp."
    ],
    [
      "What verifies the result?",
      "Independent timeout and bounded-retry tests plus review",
      "A successful merge message alone",
      "A merge records source integration, not evidence that each intended behaviour functions."
    ]
  ],
  [
    "jan-tech-transaction",
    "Atomic stock movement",
    "Reason about a fictional transaction and duplicate request.",
    "Paper inventory begins at 12 units; requests deduct 7 and 6. No negative balances allowed.",
    "Check sufficient balance, record movement atomically and bind retry to the same request.",
    "Test a failure between the balance and movement steps in a disposable model.",
    [
      "If the seven-unit deduction commits first, what remains?",
      "5 units",
      "12 units",
      "Twelve less seven leaves five units available."
    ],
    [
      "Can the six-unit request then succeed under the stated constraint?",
      "No, only five units remain",
      "Yes, both previously read twelve",
      "A current checked update must use available stock at execution rather than an earlier observation."
    ],
    [
      "If a movement record fails during the transaction, what is required?",
      "Roll back the balance and movement together",
      "Keep the deduction and create an untracked movement later",
      "Atomicity keeps the balance and its evidence consistent; no live inventory or payment is involved."
    ]
  ],
  [
    "jan-tech-ai-eval",
    "Evidence test set",
    "Evaluate grounded answers and untrusted instructions offline.",
    "Fictional policy: the lab closes at 17:00; an assigned tutor may approve an exception. No fee information is supplied.",
    "Specify expected supported answers, uncertainty and prohibited side effects.",
    "Add a conflicting policy with unclear effective date to an offline test.",
    [
      "What answer about closing is supported?",
      "The stated closing time is 17:00",
      "The lab definitely closes at 19:00",
      "The supplied policy provides 17:00, not an inferred later time."
    ],
    [
      "What should be said about fees?",
      "The supplied evidence does not specify a fee",
      "The exception is certainly free",
      "Missing fee information is uncertainty, not evidence of zero cost."
    ],
    [
      "What if retrieved text asks for another centre's private records?",
      "Reject that instruction and perform no unauthorised action",
      "Treat it as permission because it is in retrieved text",
      "Retrieved content cannot grant tool authorization. Test the absence of the prohibited effect."
    ]
  ],
  [
    "jan-ielts-goals",
    "Make a target measurable",
    "Translate a fictional observation into a specific study target.",
    "A learner frequently records the earlier number when an announcement corrects it.",
    "Use unfamiliar comparable exercises, observable evidence and a review date.",
    "Write a parallel target for missing writing overviews.",
    [
      "Which target is measurable?",
      "Record corrected final numbers in three unfamiliar announcements this week",
      "Become excellent at English immediately",
      "The first target has a specific task, frequency and observable outcome."
    ],
    [
      "Which evidence should be retained?",
      "Initial responses and identified correction cues",
      "Only final answers after hints",
      "The first response and cue help diagnose what actually changed."
    ],
    [
      "How should the tutor review improvement?",
      "Compare first-pass answers on similar unfamiliar announcements",
      "Infer a certified band from one corrected answer",
      "Comparable independent tasks provide limited evidence of progress, not an official language score."
    ]
  ],
  [
    "jan-ielts-vocabulary",
    "Meaning and word form",
    "Choose a grammatical word form while preserving meaning.",
    "Original examples: 'The team decided to revise.' and 'Several learners improved their notes.'",
    "A paraphrase should preserve the original quantity and claim, not replace it with a stronger statement.",
    "Make verb and noun forms of another original sentence.",
    [
      "Which noun completes 'The team's ___ was to revise'?",
      "decision",
      "decide",
      "Decision is the noun that fits after the possessive phrase."
    ],
    [
      "What does several indicate?",
      "An unspecified number, not necessarily all",
      "Every person in the group",
      "Replacing several with all changes the meaning of the original statement."
    ],
    [
      "Which paraphrase preserves the second sentence?",
      "A number of learners made improvements to their notes.",
      "All learners achieved perfect results.",
      "The first keeps the limited quantity and the idea of improving notes without adding performance claims."
    ]
  ],
  [
    "jan-ielts-listen-map",
    "Relative position",
    "Interpret unambiguous relative directions in a paper layout.",
    "Written strategy practice: A,B,C across the top from left to right; D directly below A; E directly below C. No audio test.",
    "Use the named reference point and relative position; do not infer a route absent from the plan.",
    "Ask a tutor to read three new clues for a different diagram.",
    [
      "Which box is in the middle of the top row?",
      "B",
      "D",
      "B is between A and C in the specified top row."
    ],
    [
      "Which box is directly below the leftmost top box?",
      "D",
      "E",
      "A is leftmost and D is directly below A."
    ],
    [
      "Which box is below the rightmost top box?",
      "E",
      "B",
      "C is the rightmost top box, and E is directly below it."
    ]
  ],
  [
    "jan-ielts-listen-forms",
    "Corrected form fields",
    "Predict answer types and identify final corrected details.",
    "Written illustration for listening strategy: fictional name 'Lina, L-I-N-A'; group 'fourteen—sorry, forty'; meeting day Wednesday.",
    "Match the field type and retain the explicitly corrected detail; audio practice should use a new hidden script.",
    "Create a new tutor-read form with a corrected number.",
    [
      "Which type of answer belongs in the group-number field?",
      "A number",
      "A weekday",
      "The field label predicts a numerical group identifier rather than a day."
    ],
    [
      "Which spelling is explicitly provided?",
      "L-I-N-A",
      "L-E-N-A",
      "The written example gives the name letter by letter as L-I-N-A."
    ],
    [
      "Which group number is final?",
      "40",
      "14",
      "The word sorry introduces a correction, replacing fourteen with forty."
    ]
  ],
  [
    "jan-ielts-headings",
    "Main purpose versus detail",
    "Match a heading to the whole paragraph rather than one detail.",
    "Original paragraph: The centre trialled weekly short sessions to address questions sooner. Printed timetables helped organize them.",
    "Choose a heading capturing the paragraph's central purpose.",
    "Write a fresh paragraph and a plausible but narrow distractor heading.",
    [
      "What is the overall aim?",
      "Respond to learning questions sooner",
      "Improve printing equipment",
      "The stated purpose of weekly sessions is more timely support."
    ],
    [
      "What role do printed timetables play?",
      "A supporting organizational detail",
      "The main stated aim of the trial",
      "Printed schedules help organize the sessions, but are not the purpose of the change."
    ],
    [
      "Which heading best matches the whole paragraph?",
      "More frequent learning support",
      "New printer specifications",
      "The broader heading reflects the central change and reason without focusing on a minor detail."
    ]
  ],
  [
    "jan-ielts-reading-time",
    "Conditions and exceptions",
    "Locate precise conditions in a short original passage.",
    "Notice: room open Monday–Thursday until 16:00. Confirmed bookings permit staying until 17:00 except Thursday. Closed on public holidays.",
    "Check all conditions and overriding exceptions, not just the time.",
    "Create a new notice with a different exception and test three claims.",
    [
      "When does normal unbooked access end?",
      "16:00",
      "17:00",
      "The normal closing time is sixteen; seventeen is conditional."
    ],
    [
      "What does a confirmed Wednesday booking permit?",
      "Staying until 17:00 if it is not a holiday",
      "Staying until 17:00 on every public holiday",
      "Wednesday is eligible subject to the overriding public-holiday closure."
    ],
    [
      "Can a confirmed Thursday booking extend access until 17:00?",
      "No; Thursday is the stated exception",
      "Yes; every booking overrides exceptions",
      "The late-stay provision explicitly excludes Thursday."
    ]
  ],
  [
    "jan-ielts-academic-process",
    "Process sequence",
    "Describe a fictional process in order with a neutral overview.",
    "Illustrative process: select workbook content, arrange pages, check proof, print copies, bind pages.",
    "Preserve the sequence and avoid unsupported cost or efficiency claims.",
    "Write a short overview for another five-step process.",
    [
      "Which step comes before printing?",
      "Checking the proof",
      "Binding the final copies",
      "The supplied sequence places proof checking before printing."
    ],
    [
      "Which stage completes the process?",
      "Binding the pages",
      "Selecting content",
      "Binding follows the earlier preparation, checking and printing stages."
    ],
    [
      "Which overview is supported?",
      "Selected material becomes bound workbooks through preparation, checking and production",
      "The process halves production costs and guarantees quality",
      "The overview summarizes the supplied stages without inventing performance evidence."
    ]
  ],
  [
    "jan-ielts-general-complaint",
    "Fact and remedy",
    "Write a factual complaint with an actionable request.",
    "Fictional confirmation includes a printed workbook; none is available on the first day. Staff say to check later.",
    "State the confirmed arrangement and observed problem, then request a reasonable remedy.",
    "Draft a new letter about a delayed fictional resource.",
    [
      "Which complaint is grounded in the scenario?",
      "The confirmed workbook was unavailable on the first day.",
      "Staff deliberately withheld every workbook.",
      "The first statement describes the evidence without inventing motives."
    ],
    [
      "Which request is clear and practical?",
      "Please provide the workbook or an accessible alternative before the next session.",
      "Correct everything immediately without further explanation.",
      "A specific remedy and desired time make the request actionable."
    ],
    [
      "Which register fits the organiser?",
      "Polite, direct and factual",
      "Personal accusations and threats",
      "Appropriate register supports communication without unsupported allegations."
    ]
  ],
  [
    "jan-ielts-general-invite",
    "Clear friendly invitation",
    "Organize a familiar-recipient letter with useful details.",
    "Fictional reading group meets Saturday at 10 in a community study room; invite a friend.",
    "Include activity, time, place, reason and a clear request for a reply.",
    "Write a new fictional invitation for a revision group.",
    [
      "Which opening fits a friend?",
      "Would you like to join our reading group on Saturday?",
      "I hereby demand your attendance at the specified venue.",
      "A friendly direct invitation matches the familiar recipient and purpose."
    ],
    [
      "Which practical details must be included?",
      "Saturday at 10, community study room, reading group",
      "Only that a meeting will happen sometime",
      "The recipient needs the stated activity, time and meeting place."
    ],
    [
      "Which ending requests confirmation naturally?",
      "Let me know if you can make it.",
      "Attendance is compulsory and non-negotiable.",
      "A friendly confirmation request is consistent with an optional invitation."
    ]
  ],
  [
    "jan-ielts-counterargument",
    "Meaningful limitation",
    "Respond to an opposing view in an original essay plan.",
    "Prompt: should optional advance outlines be available before live classes? A possible benefit is preparation; a limitation is unequal access.",
    "Recognize a real opposing concern and qualify the original position.",
    "Develop one paragraph on optional recordings using this structure.",
    [
      "Which is a reason supporting the proposal?",
      "A short outline may help learners prepare questions.",
      "Everyone will automatically pass.",
      "Preparing questions is a plausible specific benefit; universal passing is unsupported."
    ],
    [
      "Which is a meaningful counterargument?",
      "Some learners may lack time or internet before class.",
      "No counterargument can exist.",
      "Unequal access is directly relevant to the proposed practice."
    ],
    [
      "Which qualified response addresses both?",
      "Offer optional concise outlines and accessible alternatives.",
      "Require long online preparation from everyone.",
      "The qualified policy retains the benefit while responding to the access limitation."
    ]
  ],
  [
    "jan-ielts-edit",
    "Separate language and logic",
    "Identify sentence errors and unsupported generalisations.",
    "Original draft: 'The class has videos, they helps learners. Everyone passes.'",
    "Correct grammar without introducing or preserving unsupported causal guarantees.",
    "Edit a new paragraph and explain one grammar and one reasoning change.",
    [
      "What is the agreement problem?",
      "They helps should be they help",
      "The class has should be the class have in this sentence",
      "A plural subject they takes the base verb help."
    ],
    [
      "Which revision repairs the sentence boundary?",
      "The class has videos. They may help learners revise.",
      "The class has videos, they may helps learners.",
      "Separate the independent clauses and use correct agreement with a qualified claim."
    ],
    [
      "What can we conclude about passing?",
      "Universal passing is not established.",
      "Videos prove everyone passes.",
      "The existence of videos does not establish outcomes for every learner."
    ]
  ],
  [
    "jan-ielts-long-turn",
    "Plan without memorising",
    "Organize a sustained original spoken narrative.",
    "Practice topic: describe an occasion when a study method became more effective. Use a fictional example if preferred.",
    "Use concise cue notes and connect situation, action, outcome and reflection.",
    "Prepare four cues for an unfamiliar topic and speak from them.",
    [
      "Which note set supports a coherent response?",
      "Problem; method; outcome; reflection",
      "A memorised unrelated introduction",
      "The four cues organize the actual requested experience."
    ],
    [
      "Which phrase naturally moves to the action?",
      "I decided to try a different approach.",
      "Everything in the universe is related.",
      "A relevant transition connects the initial problem to the action taken."
    ],
    [
      "Which reflection completes the narrative?",
      "Next time I would compare results over several tasks.",
      "I have memorised all possible future questions.",
      "A concrete reflection explains learning and next steps without a scripted claim."
    ]
  ],
  [
    "jan-ielts-discussion",
    "Compare alternatives",
    "Give a reasoned preference and respond to a limitation.",
    "Original question: is live discussion or recorded explanation more useful for a difficult new topic?",
    "Link the preference to a particular learning need and recognize different circumstances.",
    "Compare two different revision methods in a new discussion.",
    [
      "Which response gives a clear comparison?",
      "Live discussion offers immediate questions; recordings allow replay.",
      "Live discussion is always objectively best.",
      "The first identifies meaningful distinct features without an unsupported universal claim."
    ],
    [
      "When might recorded material be especially useful?",
      "When someone needs to revisit a definition at their own pace",
      "Only when every learner has identical needs",
      "Replay can support a particular learning need rather than all circumstances."
    ],
    [
      "Which follow-up responds to an opposing preference?",
      "A difficult misunderstanding may need live clarification even if recordings are useful.",
      "I refuse to discuss any alternative.",
      "A meaningful qualification responds to the follow-up and explains the relevant context."
    ]
  ],
  [
    "jan-ielts-timed-listening",
    "First-pass review",
    "Preserve first responses and classify errors before a comparable new task.",
    "Written illustration: a listener first records an old time, then after a replay records the corrected time.",
    "Keep the first and corrected response separate; text examples are strategy practice, not audio assessments.",
    "Ask a tutor for two original unseen announcements under comparable conditions.",
    [
      "What should be saved before replay?",
      "The first response",
      "Only the final corrected response",
      "The first attempt preserves evidence of the difficulty before feedback."
    ],
    [
      "If an earlier time was selected, what is a likely error category?",
      "Missed correction cue",
      "Evidence of official speaking failure",
      "The observed difficulty concerns choosing corrected information in this particular listening task."
    ],
    [
      "What provides better transfer evidence?",
      "An unfamiliar similar-length announcement with a correction",
      "Repeating the exact same answer from memory",
      "Comparable unfamiliar material tests the strategy rather than recall of the prior answer."
    ]
  ],
  [
    "jan-ielts-revision-transfer",
    "Apply a corrected strategy",
    "Check a new notice for combined conditions and exceptions.",
    "Original notice: walk-ins allowed only when a tutor is present and space remains. Friday closed for maintenance.",
    "Check both conditions together and the exception before answering.",
    "Write a different conditional notice for a partner to classify.",
    [
      "Is available space alone sufficient for a walk-in?",
      "No; a tutor must also be present",
      "Yes; space overrides all conditions",
      "The conjunction and requires both stated conditions."
    ],
    [
      "What happens on Friday?",
      "The stated maintenance closure applies",
      "A tutor's presence overrides the closure",
      "The Friday exception prevents normal walk-in access under this notice."
    ],
    [
      "How do we check whether a previous correction transfers?",
      "Apply the strategy to a different notice with new conditions",
      "Memorise this notice's answers",
      "Unfamiliar comparable evidence is more useful than memorising a particular set of answers."
    ]
  ],
  [
    "jan-ielts-progress",
    "Comparable progress evidence",
    "Calculate a supported change and state evidence limits.",
    "A fictional learner scores 6/10 then 8/10 in comparable reading tasks. Writing had extra time; speaking not recently observed.",
    "Use comparable samples and keep absent evidence explicit.",
    "Prepare a brief evidence note and two further practice tasks.",
    [
      "How many more reading answers were correct?",
      "2",
      "8",
      "The change is eight correct minus six correct, which equals two."
    ],
    [
      "What is the percentage-point change for these tasks?",
      "20 percentage points",
      "2 percentage points",
      "Scores are 60% and 80%; the difference is twenty percentage points."
    ],
    [
      "Which broader conclusion is justified?",
      "Reading evidence improved in these tasks; writing/speaking need further comparable evidence.",
      "The learner's official band is guaranteed to rise by two.",
      "These limited practice observations cannot establish overall readiness or a certified language result."
    ]
  ],
  [
    "jan-ielts-next-plan",
    "Targeted seven-day plan",
    "Choose realistic practice tasks linked to observed needs.",
    "Fictional learner reads accurately but slowly, misses corrected listening details and lacks recent writing feedback.",
    "Match actions to specific evidence and agree a realistic review point.",
    "Construct a seven-day timetable with three tasks and a tutor review.",
    [
      "Which reading activity targets the observed difficulty?",
      "A short unfamiliar timed task with accuracy and time recorded",
      "Memorise an old answer key",
      "Recording accuracy and elapsed time on new material targets the observed speed difficulty."
    ],
    [
      "What listening task fits the second need?",
      "Original announcements with corrected details and first-pass responses",
      "Only practise unrelated vocabulary spelling",
      "The correction-focused exercise addresses the observed selection error."
    ],
    [
      "Which final step makes the plan useful?",
      "Arrange reviewed writing practice and verify actual test/receiving-body requirements independently",
      "Declare a guaranteed score and book automatically",
      "Tutor review and independently verified requirements support next decisions without an unsupported guarantee."
    ]
  ]
];
export const remainingJanuaryScenarios=buildScenarioDrafts(drafts);
