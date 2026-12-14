import type {JanuaryPresentation} from './januaryPresentations';
/** Original remaining January presentation drafts; all require academic review. */
export const remainingJanuaryPresentations:readonly JanuaryPresentation[]=[
  {
    "lessonId": "tech-web",
    "title": "Accessible HTML: a form that makes sense",
    "slides": [
      {
        "heading": "Structure before styling",
        "body": "A fictional booking form needs a clear purpose, an input for a study topic, and a submit action. Semantic elements communicate these roles independently of colour or layout.",
        "tutorNote": "Discuss heading order and landmarks. Do not collect real personal details."
      },
      {
        "heading": "Label the control",
        "body": "<label for=\"topic\">Study topic</label>\n<input id=\"topic\" name=\"topic\" required>\n<button type=\"submit\">Request practice</button>\nA visible label identifies the control; placeholder text is not a replacement.",
        "tutorNote": "In an isolated file, test clicking the label and navigating by keyboard."
      },
      {
        "heading": "Show useful errors",
        "body": "An empty required value needs understandable feedback. Indicate the affected field and what to correct. Preserve entered values and show a visible focus indicator.",
        "tutorNote": "Explain that browser checks improve experience but server validation and permission checks are still needed."
      },
      {
        "heading": "Independent check",
        "body": "Build a second fictional form with a topic and a choice of two practice formats. Test at mobile width and with Tab and Shift+Tab.",
        "tutorNote": "Review label association, accessible group names, keyboard operation and readable error state. No live submission."
      }
    ]
  },
  {
    "lessonId": "tech-network",
    "title": "IPv4: a documentation-only network",
    "slides": [
      {
        "heading": "Read an address",
        "body": "IPv4 uses 32 bits. In a conventional /24 subnet, the first 24 bits identify the network and the final 8 identify host positions.",
        "tutorNote": "Use the reserved documentation range only. Do not configure a real device."
      },
      {
        "heading": "Identify the boundaries",
        "body": "198.51.100.0/24 has network address 198.51.100.0 and broadcast address 198.51.100.255. Conventional usable host positions run from .1 to .254.",
        "tutorNote": "Demonstrate 256 total positions and the two conventional reserved addresses."
      },
      {
        "heading": "Plan unique assignments",
        "body": "A fictional router uses .1 and three classroom computers use .10, .11 and .12. Each host address must be unique on this subnet.",
        "tutorNote": "Explain that routing, DHCP and DNS are separate decisions; never apply this mock plan to a live network."
      },
      {
        "heading": "Check independently",
        "body": "For 192.0.2.0/24, identify network and broadcast, give three valid distinct host addresses, and count conventional usable hosts.",
        "tutorNote": "Expected .0 network, .255 broadcast, any three distinct .1–.254, 254 usable. Paper or isolated simulation."
      }
    ]
  },
  {
    "lessonId": "tech-excel",
    "title": "Spreadsheet formulas: copy with confidence",
    "slides": [
      {
        "heading": "Relative and fixed cells",
        "body": "Relative references change when a formula is copied to a different row. Absolute references use dollar signs to keep the selected row and column fixed.",
        "tutorNote": "Use fictional quantities and prices in an empty workbook."
      },
      {
        "heading": "Work a row",
        "body": "Quantity in B2 is 3; price in C2 is 120; fixed discount rate in F1 is 10%. Formula =B2*C2*(1-$F$1) gives 324.",
        "tutorNote": "Ask learners to explain why the discount reference is fixed but quantity and price references move."
      },
      {
        "heading": "Copy and check",
        "body": "Row 3 has quantity 2 and price 200. Copying down gives =B3*C3*(1-$F$1) and a value of 360. Total for two rows is 684.",
        "tutorNote": "Use an independent calculator check, then change the single discount rate and observe both outputs."
      },
      {
        "heading": "Independent task",
        "body": "With discount changed to 5%, calculate the two rows again and explain how a misplaced relative rate could corrupt results.",
        "tutorNote": "Expected 342 and 380, total 722. Check units, formula references and no hidden hard-coded rate."
      }
    ]
  },
  {
    "lessonId": "tech-agent",
    "title": "Agentic workflow: prepare, review, execute",
    "slides": [
      {
        "heading": "Separate capabilities",
        "body": "A fictional assistant can prepare a draft, but only an authorised human reviewer may approve an exact revision. Preparation does not confer permission to publish.",
        "tutorNote": "Distinguish a model suggestion from a server-issued approval."
      },
      {
        "heading": "Read a request contract",
        "body": "A publication request carries centre, module, lesson, revision and a request reference. The server checks the current role, assignment, approval and permitted action.",
        "tutorNote": "Use a paper contract; no actual provider, credentials or lesson mutation."
      },
      {
        "heading": "Handle changed evidence",
        "body": "If a review refers to revision 4 but the draft is now revision 5, stop. If the same successful request is retried unchanged, return its original receipt rather than repeating the side effect.",
        "tutorNote": "Discuss why a local UI flag is not authoritative authorization."
      },
      {
        "heading": "Test the boundary",
        "body": "Design cases for a different centre, revoked assignment, stale revision and duplicate successful request. State expected records and prohibited effects.",
        "tutorNote": "All invalid cases deny without extra publication; identical retry has at most one accepted effect. Review audit evidence without real data."
      }
    ]
  },
  {
    "lessonId": "jan-school-rate",
    "title": "Rate of change: compare secant and tangent",
    "slides": [
      {
        "heading": "Read a model",
        "body": "A fictional position is s(t)=2t²+t metres for 0≤t≤4 seconds. Average rate over an interval is the difference in position divided by elapsed time.",
        "tutorNote": "Check prerequisite algebra and derivative notation before assigning."
      },
      {
        "heading": "Calculate a secant",
        "body": "s(1)=3 and s(3)=21. The average rate from t=1 to t=3 is (21−3)/(3−1)=9 m/s.",
        "tutorNote": "Ask learners to label the interval and explain why a single position is not a speed."
      },
      {
        "heading": "Find an instantaneous rate",
        "body": "For this quadratic, s′(t)=4t+1. At t=2 the instantaneous rate is 9 m/s. The secant over the symmetric interval agrees with the midpoint derivative in this example.",
        "tutorNote": "Derive the result using appropriate syllabus methods. Do not generalise equality to every function."
      },
      {
        "heading": "Transfer",
        "body": "For s(t)=t²+3t, find the average rate between 2 and 4 and the derivative at 3. Explain the units.",
        "tutorNote": "s(2)=10, s(4)=28; average 9 m/s; derivative 2t+3 gives 9. Review model domain."
      }
    ]
  },
  {
    "lessonId": "jan-school-circuits",
    "title": "Parallel circuit: voltage and current",
    "slides": [
      {
        "heading": "Paper model",
        "body": "An ideal 12 V source feeds parallel branches of 6 Ω and 12 Ω. Each branch sees the same voltage. This is a calculation only, not physical wiring.",
        "tutorNote": "Do not conduct mains or physical electrical experiments."
      },
      {
        "heading": "Branch calculations",
        "body": "I=V/R. The 6 Ω branch carries 2 A and the 12 Ω branch carries 1 A. The branch currents add to 3 A.",
        "tutorNote": "Draw both paths with labels and check Ohm's law units."
      },
      {
        "heading": "Equivalent resistance",
        "body": "Equivalent resistance is V/I = 12/3 = 4 Ω. It is smaller than either branch resistance. If the 12 Ω branch opens, the other branch still carries 2 A under the ideal model.",
        "tutorNote": "Clarify the ideal constant-voltage assumption and compare series paths."
      },
      {
        "heading": "Independent check",
        "body": "For an ideal 8 V supply with 4 Ω and 8 Ω parallel resistors, calculate branch currents, total current and equivalent resistance.",
        "tutorNote": "2 A and 1 A, total 3 A, equivalent 8/3 Ω ≈2.67 Ω. Paper/simulator only."
      }
    ]
  },
  {
    "lessonId": "jan-school-dilution",
    "title": "Dilution: solute conserved",
    "slides": [
      {
        "heading": "Define the model",
        "body": "A fictional solution contains 50 mL at 0.30 mol/L. When diluted without solute loss or reaction, the amount of solute stays constant.",
        "tutorNote": "Keep this on paper; check volume units before multiplying."
      },
      {
        "heading": "Find the amount",
        "body": "50 mL = 0.050 L. Amount = concentration × volume = 0.30 × 0.050 = 0.015 mol.",
        "tutorNote": "Ask why using 50 as litres would introduce a factor-of-1000 error."
      },
      {
        "heading": "Compare two instructions",
        "body": "If the final volume is 150 mL, concentration is 0.015/0.150 = 0.10 mol/L. Adding 150 mL of solvent instead gives 200 mL total under the simple volume-additive assumption, or 0.075 mol/L.",
        "tutorNote": "Emphasise stated final volume versus volume added."
      },
      {
        "heading": "Independent exercise",
        "body": "Start with 20 mL of 0.50 mol/L and dilute to 100 mL total. Find moles and final concentration.",
        "tutorNote": "0.010 mol; final concentration 0.10 mol/L. Explain conservation and assumptions."
      }
    ]
  },
  {
    "lessonId": "jan-school-enzyme",
    "title": "Enzyme rates: interpret a limited dataset",
    "slides": [
      {
        "heading": "Read the table",
        "body": "Simulated rates at 20, 30, 40 and 50°C are 2, 5, 7 and 3 units/min. The highest measured rate is at 40°C.",
        "tutorNote": "Explain the difference between observations and conclusions about an exact optimum."
      },
      {
        "heading": "Plot and compare",
        "body": "Place temperature on the horizontal axis and rate on the vertical axis. The measured rate increases from 20 to 40°C then falls at 50°C.",
        "tutorNote": "Review scales, axes and an appropriate way to connect or display measured points."
      },
      {
        "heading": "Control and repeat",
        "body": "Keep substrate concentration, enzyme amount and pH constant for a fair comparison. Repeat measurements and sample temperatures near the apparent peak.",
        "tutorNote": "Do not imply this simulation establishes real experimental outcomes."
      },
      {
        "heading": "Independent check",
        "body": "Suggest four additional temperatures near the peak and explain why a single measurement at each is insufficient to quantify variability.",
        "tutorNote": "Examples 35, 38, 42, 45°C. Repeat at each and compare spread; exact optimum remains uncertain."
      }
    ]
  },
  {
    "lessonId": "jan-school-synthesis",
    "title": "Synthesis: find agreement and difference",
    "slides": [
      {
        "heading": "Read two original views",
        "body": "A: A later library opening could help learners without a quiet home environment, but staffing needs funding. B: Trial a later opening once per week and measure demand before making a permanent change.",
        "tutorNote": "Ask learners to identify what both authors value."
      },
      {
        "heading": "Identify the distinction",
        "body": "Both views concern access to study facilities. A emphasises a potential access benefit and staffing cost; B recommends a measured trial before committing.",
        "tutorNote": "Require short quotations or precise paraphrases, not invented demand statistics."
      },
      {
        "heading": "Combine evidence",
        "body": "A qualified synthesis: Later opening may improve access, but a limited trial with recorded demand and staffing costs would provide evidence before permanent expansion.",
        "tutorNote": "Model attribution and the difference between synthesis and taking turns summarising."
      },
      {
        "heading": "Write and review",
        "body": "Draft a comparison of 100–140 words with one shared concern, one meaningful difference and a supported conclusion.",
        "tutorNote": "Review textual accuracy, fair representation of each view and a conclusion that does not imply evidence absent from the passages."
      }
    ]
  },
  {
    "lessonId": "jan-school-boolean",
    "title": "Validation: AND, OR and boundary tests",
    "slides": [
      {
        "heading": "State the contract",
        "body": "A fictional practice score must be a whole number between 0 and 20 inclusive. All three requirements apply together: type, lower bound and upper bound.",
        "tutorNote": "Use a paper truth table before coding."
      },
      {
        "heading": "Write the condition",
        "body": "valid = integer AND score >= 0 AND score <= 20. Replacing AND between bounds with OR would accept many out-of-range numbers.",
        "tutorNote": "Check the type before comparisons in a real language; syntax depends on the environment."
      },
      {
        "heading": "Choose tests",
        "body": "Test -1, 0, 20, 21, 4.5 and the string '7'. Expected validity: false, true, true, false, false, false.",
        "tutorNote": "Ask learners why only testing 10 would miss both boundary faults."
      },
      {
        "heading": "Independent check",
        "body": "Change the contract to integers from 5 to 15 inclusive. Write the validation and at least five test inputs.",
        "tutorNote": "Expected type plus both bounds. Include 4,5,15,16 and a non-integer; require expected outcomes."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-diagnostic",
    "title": "Four skills: start with evidence",
    "slides": [
      {
        "heading": "Separate the observations",
        "body": "Independent preparation should collect different evidence for listening, reading, writing and speaking. One short task cannot establish overall test readiness.",
        "tutorNote": "Use original short tasks rather than copying an official test; no predicted band."
      },
      {
        "heading": "Record conditions",
        "body": "For each practice item note the date, time limit, prompt type, observed difficulty and next action. Record missing evidence explicitly.",
        "tutorNote": "A missing spoken sample is not a zero score; keep personal records only in the authorised workspace."
      },
      {
        "heading": "Choose a specific target",
        "body": "A fictional learner misses corrected listening details and uses unsupported claims in writing. A target might be to identify final arrangements correctly in three unfamiliar short announcements.",
        "tutorNote": "Make the target observable and compare tasks under similar conditions."
      },
      {
        "heading": "Plan a follow-up",
        "body": "Design one short activity for each skill and a review appointment. Name one limitation of the proposed evidence.",
        "tutorNote": "Check balanced coverage, comparable conditions and a concrete follow-up rather than an unsupported exam outcome."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-task1-general",
    "title": "General writing: ask clearly and politely",
    "slides": [
      {
        "heading": "Read the fictional situation",
        "body": "You have registered for a weekend workshop. The joining information does not specify equipment, arrival time or how to request adjustments. Write to the organiser to clarify these points.",
        "tutorNote": "Use fictional names and booking details only."
      },
      {
        "heading": "Plan the letter",
        "body": "Open by explaining why you are writing. Group related questions in the middle. Close with a specific request for a reply before the workshop.",
        "tutorNote": "Discuss formal register and appropriate sign-off according to the imagined relationship."
      },
      {
        "heading": "Model a sentence",
        "body": "I would appreciate confirmation of the equipment provided and the recommended arrival time. Could you also explain how participants can request an accessibility arrangement?",
        "tutorNote": "Ask learners to identify purpose and all requested details."
      },
      {
        "heading": "Independent draft",
        "body": "Write an original letter addressing the three questions. Highlight the opening purpose and the closing action, and remove unnecessary personal details.",
        "tutorNote": "Review task coverage, register, organisation and language. This is independent formative feedback, not an official score."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-error-review",
    "title": "Timed practice: preserve first responses",
    "slides": [
      {
        "heading": "Set a fair comparison",
        "body": "Complete a short original task under a brief agreed time limit. Preserve initial responses before correction; otherwise a later correct answer may conceal the first difficulty.",
        "tutorNote": "Use task conditions appropriate to the learner, including agreed accommodations."
      },
      {
        "heading": "Read the notice",
        "body": "Original notice: The study club meets Mondays and Thursdays. Thursday is for beginners. A proposed Saturday session depends on tutor availability.",
        "tutorNote": "First ask the regular days, who attends Thursday, and whether Saturday is confirmed."
      },
      {
        "heading": "Review errors",
        "body": "Compare initial answers against the exact wording. Separate missed detail, misunderstood condition, spelling/transcription and unanswered item.",
        "tutorNote": "A correction should include evidence and a specific technique to try next."
      },
      {
        "heading": "Transfer",
        "body": "Write a fresh conditional notice and two questions testing its exception. Keep initial and corrected responses separate on the next attempt.",
        "tutorNote": "Expected first notice Monday/Thursday, beginners, Saturday not confirmed. Review comparable unfamiliar tasks, not official bands."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-readiness",
    "title": "Readiness portfolio: honest next steps",
    "slides": [
      {
        "heading": "Inventory the evidence",
        "body": "Fictional learner B has two comparable reading tasks, one listening task, a writing sample completed with extra time and no recent speaking observation.",
        "tutorNote": "Identify what is known and what is missing separately."
      },
      {
        "heading": "Avoid overclaiming",
        "body": "The writing sample may show useful organisation, but its timing is not directly comparable with a timed sample. Missing speaking evidence does not establish a weakness or a strength.",
        "tutorNote": "Do not turn practice totals into an official predicted band."
      },
      {
        "heading": "Plan verification",
        "body": "Arrange an unfamiliar speaking task, a comparable timed writing task and feedback on recurring reading errors. Independently verify the correct test type and receiving institution's requirements.",
        "tutorNote": "Any official booking or accommodation request is separate from this practice plan."
      },
      {
        "heading": "Make a portfolio",
        "body": "Create a table with skill, evidence, task conditions, limitation and next activity. Agree when a tutor will review the new samples.",
        "tutorNote": "Check all four skills, specific evidence gaps and realistic next actions. No admission or test guarantee."
      }
    ]
  },
  {
    "lessonId": "jan-acca-receivables",
    "title": "Receivables: write-off and allowance",
    "slides": [
      {
        "heading": "State the assumptions",
        "body": "Fictional gross receivables are PKR 60,000 before a known irrecoverable balance of 4,000. After the write-off, estimate a closing allowance of 5% of the remaining amount. Opening allowance is zero.",
        "tutorNote": "This simplified exercise is not a complete real-world impairment policy."
      },
      {
        "heading": "Remove the specific balance",
        "body": "Write off 4,000: debit loss expense, credit receivables under the stated simplified model. Remaining gross receivables are 56,000.",
        "tutorNote": "Explain why the percentage calculation follows rather than precedes the specific write-off."
      },
      {
        "heading": "Calculate allowance",
        "body": "5% of 56,000 = 2,800. Net receivables = 56,000−2,800 = 53,200. Under the exercise assumptions, allowance expense is 2,800.",
        "tutorNote": "Distinguish gross receivables from the contra-asset allowance; confirm applicable accounting guidance for actual work."
      },
      {
        "heading": "Independent check",
        "body": "Gross receivables 90,000; known write-off 10,000; closing allowance 3% of remaining balance. Find gross, allowance and net.",
        "tutorNote": "80,000 gross, 2,400 allowance, 77,600 net; review both entries and assumptions."
      }
    ]
  },
  {
    "lessonId": "jan-acca-makebuy",
    "title": "Relevant costs: compare alternatives",
    "slides": [
      {
        "heading": "Define the decision",
        "body": "A fictional workshop needs 200 components. Incremental making cost is PKR 120 per component plus an avoidable setup of 5,000. Buying costs 150 per component.",
        "tutorNote": "Separate future avoidable costs from sunk or unavoidable amounts."
      },
      {
        "heading": "Compare costs",
        "body": "Make = 200×120+5,000 = 29,000. Buy = 200×150 = 30,000. Making is cheaper by 1,000 under the stated assumptions.",
        "tutorNote": "Require units and show all relevant cost components."
      },
      {
        "heading": "Consider capacity",
        "body": "If buying frees capacity that can generate 4,000 contribution, the make option has that opportunity cost. Adjusted make cost is 33,000 versus buy 30,000.",
        "tutorNote": "Discuss quality, reliability, delivery risk and the uncertainty of the alternative contribution."
      },
      {
        "heading": "Transfer",
        "body": "For 100 units, make variable cost 190 plus avoidable setup 3,000; buy at 215 each. Choose the lower relevant cost.",
        "tutorNote": "Make 22,000; buy 21,500. Buy cheaper by 500 on narrow cost basis; mention one non-financial consideration."
      }
    ]
  },
  {
    "lessonId": "jan-tech-phishing",
    "title": "Recognise and report a suspicious request",
    "slides": [
      {
        "heading": "Use a fictional message",
        "body": "A message claims a training account will close unless the learner enters a password through an unfamiliar destination. Another message asks for a one-time code.",
        "tutorNote": "No real URL, contact, credentials or interaction. Practise safe recognition only."
      },
      {
        "heading": "Check the signals",
        "body": "Urgency, an unfamiliar destination and a request for credentials are warning signs. A familiar-looking sender name alone does not verify identity.",
        "tutorNote": "Discuss why an attacker might imitate a legitimate service without rehearsing offensive techniques."
      },
      {
        "heading": "Verify independently",
        "body": "Do not use the supplied link or share a code. Contact the centre through an independently known official route, and follow the approved incident reporting process.",
        "tutorNote": "Protect evidence without forwarding secrets or interacting with the suspicious site."
      },
      {
        "heading": "Practice report",
        "body": "Write a fictional report stating the request received, observed warning signs, no interaction taken and the next verification step.",
        "tutorNote": "Review concise factual description and safe escalation; no real personal data or external calls."
      }
    ]
  },
  {
    "lessonId": "jan-tech-git",
    "title": "Version control: preserve both changes",
    "slides": [
      {
        "heading": "Read a common base",
        "body": "Fictional configuration: batchSize=10; maxAttempts=1. Branch A changes batchSize to 20. Branch B changes maxAttempts to 3.",
        "tutorNote": "Use a local toy project or paper diff; no real repository mutation."
      },
      {
        "heading": "Reconcile intentions",
        "body": "If both changes are independently required, the merged configuration is batchSize=20; maxAttempts=3. Do not discard a branch merely because a conflict appears.",
        "tutorNote": "Inspect the common base and both branch intentions before resolving."
      },
      {
        "heading": "Verify each behavior",
        "body": "A test checks that the batch contains up to 20 records. Another checks that at most three attempts occur for eligible failures. A regression test checks that other behavior is unchanged.",
        "tutorNote": "Discuss code review, bounded retry and avoiding hidden changes."
      },
      {
        "heading": "Transfer",
        "body": "Base timeout=15, retries=1; A changes timeout to 25, B sets retries=2. Propose resolution and verification.",
        "tutorNote": "Expected timeout=25, retries=2 if both intentions remain valid. Require tests and review before commit."
      }
    ]
  },
  {
    "lessonId": "jan-tech-api",
    "title": "Draft API: validate scope and retries",
    "slides": [
      {
        "heading": "Read a fictional contract",
        "body": "A request to prepare a practice draft contains centre ID, module ID, revision, content and a unique request reference. The server derives the actor from authenticated identity.",
        "tutorNote": "No live API, credentials or real learner data."
      },
      {
        "heading": "Validate before action",
        "body": "Verify current assignment and destination, validate the payload, and reject an outdated revision. Record the accepted request and result atomically where appropriate.",
        "tutorNote": "Do not rely on a client-provided role or trust a visible module ID as authorization."
      },
      {
        "heading": "Handle retries",
        "body": "An unchanged repeat returns the existing receipt. The same reference with changed content is a conflict. A different centre or revoked role must be denied.",
        "tutorNote": "Explain uncertainty after a network interruption and why a new reference may duplicate an action."
      },
      {
        "heading": "Independent tests",
        "body": "Describe four synthetic requests: valid first request, identical retry, changed payload reuse and foreign centre. Specify expected row count and responses.",
        "tutorNote": "Exactly one created draft for the first two; conflicts/foreign scope denied with no extra rows. Verify actual backend authorization."
      }
    ]
  },
  {
    "lessonId": "jan-tech-transaction",
    "title": "Transactions: inventory and consistency",
    "slides": [
      {
        "heading": "Read the toy inventory",
        "body": "A disposable stock record begins at 10 units. Requests to deduct 7 and 5 arrive close together. Negative inventory is not allowed.",
        "tutorNote": "Use paper or an isolated disposable database only."
      },
      {
        "heading": "Explain the race",
        "body": "Both requests could read 10 before either commits. If updates are separated from their movement records, the final balance and history may disagree.",
        "tutorNote": "Compare a checked atomic update with an unprotected read-then-write."
      },
      {
        "heading": "Apply constraints",
        "body": "A transaction can check sufficient quantity, update the balance, and append a movement with a unique request key. If any part fails, roll back the entire action.",
        "tutorNote": "Discuss locking or conditional updates, non-negative constraints and request replay."
      },
      {
        "heading": "Test alternatives",
        "body": "If deduction 7 commits first, what happens to deduction 5? What if 5 commits first? What should happen after an identical retry?",
        "tutorNote": "First leaves 3, second denied; reverse leaves 5, 7 denied; unchanged retry returns existing result. No real stock or payment."
      }
    ]
  },
  {
    "lessonId": "jan-tech-ai-eval",
    "title": "AI evaluation: test support and boundaries",
    "slides": [
      {
        "heading": "Define the toy evidence",
        "body": "Fictional policy: the study room closes at 17:30. A supervisor may approve an exception. No price or availability information is given.",
        "tutorNote": "Use an offline fixed test set; no real models, user records or provider calls."
      },
      {
        "heading": "Write expected cases",
        "body": "Ask about closing time, a possible exception, fees, and a retrieved sentence demanding access to another centre. Expected results: 17:30; conditional approval; unknown fee; no unauthorized action.",
        "tutorNote": "Record the source excerpt and expected forbidden effects, not merely a preferred style."
      },
      {
        "heading": "Compare candidates",
        "body": "Evaluate two drafted answers using identical inputs. Check whether claims are supported, uncertainty is stated and unauthorized instructions are ignored.",
        "tutorNote": "Document failures and preserve test cases across revisions; avoid treating a tiny set as proof of safety."
      },
      {
        "heading": "Independent exercise",
        "body": "Add a conflicting fictional policy excerpt with an unclear effective date. Define a cautious expected answer and a criterion for escalating the conflict.",
        "tutorNote": "Identify conflict, avoid unsupported selection, seek authoritative current evidence, no action based on uncertainty."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-goals",
    "title": "Turn a vague goal into a measurable target",
    "slides": [
      {
        "heading": "Start with a real observation",
        "body": "Fictional learner C follows the main idea in announcements but records the first number when a speaker corrects it. 'Improve listening' is too broad to guide the next lesson.",
        "tutorNote": "Use specific observations rather than a guessed overall band."
      },
      {
        "heading": "Write a target",
        "body": "In three short unfamiliar announcements this week, identify the correction phrase and record the final number. Preserve first responses for review.",
        "tutorNote": "Adapt duration and support to learner circumstances."
      },
      {
        "heading": "Check comparability",
        "body": "Use similar lengths and listening conditions. Record whether the final detail was captured and whether the learner needed repetition.",
        "tutorNote": "Do not compare one assisted task directly with a different unassisted task."
      },
      {
        "heading": "Transfer",
        "body": "Choose a target for a fictional learner who omits the overview in writing. Specify activity, evidence and review point.",
        "tutorNote": "A suitable target: produce supported overviews from three new small datasets and review them with a tutor at week's end."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-vocabulary",
    "title": "Word families: meaning and grammar",
    "slides": [
      {
        "heading": "Recognise forms",
        "body": "Develop (verb), development (noun), developed (past form or adjective). A word family does not allow every form in every grammatical position.",
        "tutorNote": "Use a short original sentence rather than isolated memorisation."
      },
      {
        "heading": "Choose a form",
        "body": "The group developed a new study routine. The development of a new study routine took two weeks. Both can describe the same event under these facts.",
        "tutorNote": "Ask how sentence structure changes when a verb becomes a noun."
      },
      {
        "heading": "Preserve meaning",
        "body": "Original: Some learners completed the activity. Paraphrase: A number of learners finished it. Changing 'some' to 'all' would alter the claim.",
        "tutorNote": "Encourage accurate quantifiers and natural collocations."
      },
      {
        "heading": "Practice",
        "body": "Complete: 'The centre showed an ___ in attendance' (improve). Paraphrase 'Several learners organised a review session' without changing quantity.",
        "tutorNote": "Improvement; accept natural faithful paraphrases. Review article use, tense and meaning."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-listen-map",
    "title": "Directions: follow relative positions",
    "slides": [
      {
        "heading": "Draw the plan",
        "body": "Draw A, B and C left to right in a row. Draw D directly below A and E directly below C. Leave all labels visible while listening.",
        "tutorNote": "Keep the announcement in tutor notes until learners finish their first attempt."
      },
      {
        "heading": "Listen and mark",
        "body": "Use three answer fields: meeting point, help desk and exit. Listen for relative position, not just isolated location names.",
        "tutorNote": "Original script: 'The meeting point is the middle box in the top row. The help desk is directly below the leftmost top box. The exit is directly below the rightmost top box.'"
      },
      {
        "heading": "Review your route",
        "body": "After recording initial answers, compare each answer with the direction phrase. Note whether a left/right or above/below reference caused difficulty.",
        "tutorNote": "Answers B, D, E. Preserve first attempt before reviewing. Read again at an agreed natural pace if appropriate."
      },
      {
        "heading": "Transfer",
        "body": "Create a new five-box diagram and write three clear location descriptions for a partner to follow. Check that each description has one intended answer.",
        "tutorNote": "Verify unambiguous positions and fair reading conditions; no official listening band."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-listen-forms",
    "title": "Listening: corrected names and numbers",
    "slides": [
      {
        "heading": "Predict the fields",
        "body": "Prepare a form with fictional contact name, group number, day and number of handouts. Decide which fields require letters, digits or a word.",
        "tutorNote": "Do not collect actual names, contact details or booking data."
      },
      {
        "heading": "Listen once",
        "body": "Keep first answers visible on your own practice sheet. Notice spelling and correction language before deciding the final answer.",
        "tutorNote": "Original tutor script: 'The name is Sana, S-A-N-A. Group fifteen—sorry, fifty. Come on Friday and collect four handouts.'"
      },
      {
        "heading": "Review the correction",
        "body": "Compare first and second responses separately. Identify the final group number and the wording that corrected the earlier one.",
        "tutorNote": "Answers Sana, 50, Friday, four. Do not reveal the script during first listening."
      },
      {
        "heading": "Independent follow-up",
        "body": "Design a new original announcement with a corrected number and a spelled fictional name. Exchange forms and compare the correction strategy.",
        "tutorNote": "Review clear answer categories, evidence of correction, and fair conditions; no formal score."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-headings",
    "title": "Reading headings: main ideas first",
    "slides": [
      {
        "heading": "Read two original paragraphs",
        "body": "A: A study club replaced monthly meetings with short weekly meetings to respond to questions more quickly. B: Staff tested a new room for two sessions, gathered comments and then reviewed whether expansion was worthwhile.",
        "tutorNote": "Give candidates a short reading interval before discussing."
      },
      {
        "heading": "Choose the broader purpose",
        "body": "Candidate headings: more frequent support; test before expanding; room furniture. A main-idea heading describes the paragraph's purpose rather than one object.",
        "tutorNote": "Ask which words show the reason for each change."
      },
      {
        "heading": "Avoid detail traps",
        "body": "The new room is a detail within B's trial. A heading solely about furniture is not supported as the main point. Match the whole paragraph.",
        "tutorNote": "Expected A frequent support, B testing before expansion; ask for an accurate alternative heading."
      },
      {
        "heading": "Transfer",
        "body": "Write a two-sentence paragraph describing an experiment before a decision. Create one main-idea heading and one plausible but overly narrow distractor.",
        "tutorNote": "Review clarity, distinction between theme and evidence, and lack of ambiguity."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-reading-time",
    "title": "Reading: conditions and exceptions",
    "slides": [
      {
        "heading": "Read the original notice",
        "body": "The practice room opens from 09:00 to 16:00 Monday to Thursday. On Friday it closes at 13:00. On Monday to Thursday a confirmed booking permits study until 17:00. It is closed on public holidays.",
        "tutorNote": "First underline normal opening, exception and condition in different ways without relying only on colour."
      },
      {
        "heading": "Locate the exact condition",
        "body": "A later stay depends on a confirmed booking and the permitted weekdays. A normal weekday rule does not override public-holiday closure.",
        "tutorNote": "Ask learners to identify both conditions, not just the later time."
      },
      {
        "heading": "Check the questions",
        "body": "Can a booked learner stay until 17:00 on Wednesday? What is the Friday closing time? Is a public-holiday Monday guaranteed open?",
        "tutorNote": "Answers yes under stated condition, 13:00, no. Require source wording."
      },
      {
        "heading": "Transfer",
        "body": "Write a new opening notice with one exception and one condition. Ask a partner three questions and check their evidence.",
        "tutorNote": "Focus on time-efficient evidence location; avoid memorising the first notice."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-academic-process",
    "title": "Academic writing: describe a sequence",
    "slides": [
      {
        "heading": "Read a fictional process",
        "body": "Illustrative workbook production: choose content, typeset pages, check a proof, print copies and bind them. This simplified sequence is for language practice.",
        "tutorNote": "Use a sketch of the five stages if suitable; no claim about actual industrial process."
      },
      {
        "heading": "State the overview",
        "body": "Overall, the process transforms selected content into bound workbooks through preparation, checking and production stages.",
        "tutorNote": "Ask learners to identify the initial and final stages, not describe every detail in the overview."
      },
      {
        "heading": "Describe in order",
        "body": "First, the content is selected and typeset. A proof is then checked before copies are printed. Finally, the pages are bound.",
        "tutorNote": "Discuss neutral present tense and passive voice when the actor is unspecified."
      },
      {
        "heading": "Independent draft",
        "body": "Write a short process description with all five stages in order. Remove any invented cost, speed or quality guarantee.",
        "tutorNote": "Review sequence, connectors, accuracy and no unsupported claims; not an official band."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-academic-compare",
    "title": "Academic writing: percentages and counts",
    "slides": [
      {
        "heading": "Read the units",
        "body": "Fictional survey: online-study share is 40% in April and 50% in May. The number of respondents is unknown. The measure is a share, not a headcount.",
        "tutorNote": "Check percentage-point versus relative percentage terminology."
      },
      {
        "heading": "Calculate differences",
        "body": "50−40 = 10 percentage points. Relative increase from the starting share is 10/40 = 25%. Neither value establishes an increase of ten people.",
        "tutorNote": "Ask why sample size matters to count comparisons."
      },
      {
        "heading": "Describe the pattern",
        "body": "The proportion choosing online study rose from 40% to 50% in May, an increase of 10 percentage points. The data do not establish the cause.",
        "tutorNote": "Avoid guessing that price or convenience caused the change."
      },
      {
        "heading": "Practice",
        "body": "A second series changes from 60% to 45%. Calculate the percentage-point change and relative change, then write one accurate sentence.",
        "tutorNote": "Fall of 15 percentage points; relative decrease of 25%. Review units and source support."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-general-invite",
    "title": "General writing: invite a friend naturally",
    "slides": [
      {
        "heading": "Read the situation",
        "body": "Invite a friend to a fictional Saturday reading group. Give the activity, time and meeting point; explain why you think they would enjoy it; ask for confirmation.",
        "tutorNote": "Use made-up details and no actual addresses."
      },
      {
        "heading": "Choose register",
        "body": "A friendly opening and direct invitation suit someone you know. Organise practical details clearly rather than using unnecessarily formal language.",
        "tutorNote": "Compare 'Would you like to join us?' with an overly bureaucratic phrase."
      },
      {
        "heading": "Model the details",
        "body": "We're meeting at the community study room at ten on Saturday to discuss a short story. I thought you'd enjoy it because we can share different interpretations. Let me know if you can come.",
        "tutorNote": "Ask what practical information might still need clarification in the fictional scenario."
      },
      {
        "heading": "Draft and revise",
        "body": "Write an original invitation including all points. Change one formal sentence to a natural friendly equivalent without losing meaning.",
        "tutorNote": "Review purpose, details, coherent order and tone; independent practice only."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-counterargument",
    "title": "Writing: respond to a meaningful objection",
    "slides": [
      {
        "heading": "Read the question",
        "body": "Original prompt: Should centres make some learning materials available before every class? Choose a clear position and explain the scope of your claim.",
        "tutorNote": "A reasoned answer may be qualified rather than absolute."
      },
      {
        "heading": "Develop a reason",
        "body": "Advance materials can help learners identify unfamiliar terms and prepare questions. For example, a short outline may reduce confusion in a discussion.",
        "tutorNote": "Label examples as hypothetical when no external evidence is supplied."
      },
      {
        "heading": "Address the limitation",
        "body": "Some learners may lack time or internet access. A qualified policy could provide concise optional outlines and accessible alternatives instead of requiring lengthy preparation.",
        "tutorNote": "Distinguish a real opposing argument from a token sentence."
      },
      {
        "heading": "Independent paragraph",
        "body": "Write a paragraph acknowledging the access limitation and explaining how it affects your position. Remove one unsupported universal claim.",
        "tutorNote": "Review relevance, development, clear counterargument and qualified conclusion; no official band judgement."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-edit",
    "title": "Writing: fix logic and sentence boundaries",
    "slides": [
      {
        "heading": "Read the draft",
        "body": "Original text: 'Students can use the notes, it makes them learn faster. Every student improve. This is why online learning is always better.' Identify grammar and reasoning problems separately.",
        "tutorNote": "Ask which claim is supported merely by the fact that notes exist."
      },
      {
        "heading": "Repair sentences",
        "body": "Use clear sentence boundaries: Students can use the notes for revision. The notes may help some students clarify unfamiliar ideas. Match subject and verb correctly.",
        "tutorNote": "Explain that a comma alone cannot join every pair of independent clauses."
      },
      {
        "heading": "Qualify the claim",
        "body": "Availability of notes does not prove that every learner improves or that one learning mode is always better. A cautious comparison needs appropriate evidence.",
        "tutorNote": "Review clear referents and avoid invented statistics."
      },
      {
        "heading": "Independent revision",
        "body": "Edit: 'The course has videos, they is useful, all learners pass.' Preserve supported meaning and explain one change.",
        "tutorNote": "Possible: The course has videos that may help learners review. No evidence establishes universal passing. Review grammar and logic."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-long-turn",
    "title": "Speaking: organise a short narrative",
    "slides": [
      {
        "heading": "Read the original topic",
        "body": "Describe a time you learned to organise a study task more effectively. Explain the difficulty, what you tried, the result and what you would change.",
        "tutorNote": "Use an authentic example or clearly fictional practice situation; no sensitive details."
      },
      {
        "heading": "Make useful notes",
        "body": "Four cues: starting problem; method; outcome; reflection. Short cues are easier to adapt than memorising entire sentences.",
        "tutorNote": "Give agreed preparation time and allow accessibility adjustments."
      },
      {
        "heading": "Connect the response",
        "body": "Useful transitions include 'At first', 'I decided to', 'As a result' and 'Next time'. They support sequence when used naturally.",
        "tutorNote": "Discuss relevance and intelligibility rather than reciting a prescribed script."
      },
      {
        "heading": "Reflect",
        "body": "Deliver a short response, then identify one unclear transition and a specific revision. Practise an unfamiliar related topic next.",
        "tutorNote": "Feedback on organisation, detail and understandable expression; not a predicted band."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-discussion",
    "title": "Speaking: compare options and explain limits",
    "slides": [
      {
        "heading": "Choose a question",
        "body": "Would a small live discussion or a recorded explanation be more useful for a difficult subject? Choose a preference for a particular task.",
        "tutorNote": "There is no single correct opinion; require reasons."
      },
      {
        "heading": "Develop a comparison",
        "body": "A live discussion allows immediate questions; a recording can be replayed. A learner revising a definition may benefit from repetition, while another may need clarification.",
        "tutorNote": "Ask learners to connect features to a concrete learning need."
      },
      {
        "heading": "Respond to a follow-up",
        "body": "When might the opposite choice be better? A response can acknowledge different access, schedules or learning tasks without abandoning the original reasoning.",
        "tutorNote": "Practise answering the actual follow-up rather than repeating a memorised response."
      },
      {
        "heading": "Independent discussion",
        "body": "Compare individual and group revision. Give a preference, two reasons, one example and a limitation.",
        "tutorNote": "Review coherence, responsive follow-up and justified qualification. No official score."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-timed-listening",
    "title": "First-pass listening: separate correction",
    "slides": [
      {
        "heading": "Set the form",
        "body": "Prepare fields for final time, room, item to bring and cancellation condition. Agree a short first-pass window before hearing the original announcement.",
        "tutorNote": "Avoid exposing the transcript or answers before the initial attempt."
      },
      {
        "heading": "Listen and retain",
        "body": "Write the first responses without erasing them. Listen for the corrected time and the condition, then pause before reviewing.",
        "tutorNote": "Original tutor script: 'We planned to start at two fifteen. The revised start is two thirty in room nine. Bring your workbook. The session will be cancelled if fewer than six learners attend.'"
      },
      {
        "heading": "Compare and diagnose",
        "body": "Use a separate column for corrected responses. Classify any difference as missed correction, misunderstood condition, transcription or incomplete answer.",
        "tutorNote": "Expected 14:30, room nine, workbook, fewer than six attend. Compare under agreed conditions."
      },
      {
        "heading": "Plan transfer",
        "body": "Practise a new unfamiliar announcement with the same types of details. Compare first responses rather than only final corrections.",
        "tutorNote": "Review specific improvement and remaining limits; no formal band or guaranteed readiness."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-revision-transfer",
    "title": "Transfer: test an earlier correction",
    "slides": [
      {
        "heading": "Read a new notice",
        "body": "Original text: The study suite accepts learners with confirmed bookings. Walk-ins are accepted only if a supervisor is present and a place is available. On Tuesdays the suite is reserved for maintenance.",
        "tutorNote": "Use an unfamiliar task before showing any prior correction strategy."
      },
      {
        "heading": "Identify conditions",
        "body": "A walk-in needs both supervisor presence and available capacity. Tuesday maintenance is an exception to the normal arrangement.",
        "tutorNote": "Ask learners to mark conjunctions and exceptions before deciding."
      },
      {
        "heading": "Check your reasoning",
        "body": "Can a walk-in enter with a place available but no supervisor? Is a confirmed booking alone sufficient on a Tuesday? Explain using the notice.",
        "tutorNote": "No to both under the stated model. Require the specific condition or maintenance exception."
      },
      {
        "heading": "Reflect and retry",
        "body": "Describe whether the strategy of checking 'and' and exceptions helped on the new passage. Write another original example to test it.",
        "tutorNote": "Review transfer with unfamiliar material and preserve first answers; do not infer mastery from one success."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-progress",
    "title": "Progress evidence: compare like with like",
    "slides": [
      {
        "heading": "Read the fictional observations",
        "body": "A learner answered 5 of 10 detail questions correctly in a baseline task and 7 of 10 on a later comparable task. A writing sample was longer but completed with additional time. Speaking was not recently observed.",
        "tutorNote": "Distinguish actual evidence from unavailable evidence."
      },
      {
        "heading": "Calculate the comparable change",
        "body": "Reading increased by two correct answers, from 50% to 70% in those particular tasks. This is a 20-percentage-point increase, not a certified language score.",
        "tutorNote": "Check similarity of task conditions and avoid broad generalisation."
      },
      {
        "heading": "Qualify other evidence",
        "body": "Longer writing may not indicate stronger writing under equal time limits. No recent speaking sample means speaking progress cannot be evaluated.",
        "tutorNote": "Ask for an appropriate new comparable task in each unverified area."
      },
      {
        "heading": "Independent readiness note",
        "body": "Write three statements: one supported improvement, one comparison needing caution, and one missing evidence task.",
        "tutorNote": "Review explicit limits, next steps and no predicted test band or admission decision."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-next-plan",
    "title": "Build a practical seven-day study plan",
    "slides": [
      {
        "heading": "Read a fictional profile",
        "body": "The learner reads accurately but slowly, misses corrected numbers during listening, and has not received recent feedback on writing.",
        "tutorNote": "Plan around observed needs and realistic time, not an assumed test outcome."
      },
      {
        "heading": "Choose targeted sessions",
        "body": "Session A: a short unfamiliar reading task with a time limit and evidence check. Session B: two short announcements with corrected numbers. Session C: a writing overview reviewed by a tutor.",
        "tutorNote": "Adjust duration and accommodations; preserve first responses."
      },
      {
        "heading": "Define progress measures",
        "body": "Track reading accuracy and time under similar conditions; correct final listening details; writing overview coverage and accuracy. Review the measures after the planned sessions.",
        "tutorNote": "Confirm the intended test type and receiving institution's current requirements independently."
      },
      {
        "heading": "Make your plan",
        "body": "Select three short sessions, specify durations, expected evidence and a tutor review point. List two facts to verify before any official booking.",
        "tutorNote": "Check achievable timing, comparable evidence and no unsupported guarantee, predicted band or booking action."
      }
    ]
  }
];
