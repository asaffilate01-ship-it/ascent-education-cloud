import type {JanuaryPresentation} from './januaryPresentations';
/** Original classroom-ready sequences for tutor review, not approved qualifications. */
export const additionalJanuaryPresentations:readonly JanuaryPresentation[]=[
  {
    "lessonId": "school-biology",
    "title": "Cell transport: explain the concentration gradient",
    "slides": [
      {
        "heading": "Particles and net movement",
        "body": "Particles in a fluid move randomly. If a permeable solute has a higher concentration on one side of a membrane, its net movement tends towards the lower concentration.",
        "tutorNote": "Distinguish individual random motion from net movement; use a diagram rather than an experiment."
      },
      {
        "heading": "Read a model",
        "body": "Two equal-volume compartments contain 16 and 8 solute particles. The membrane permits that solute to pass. Initially, net movement is from the first compartment to the second.",
        "tutorNote": "Ask learners to label high and low concentration and draw arrows in both directions."
      },
      {
        "heading": "Dynamic equilibrium",
        "body": "When concentration becomes equal, molecules still move in both directions. There is no sustained net movement in this simple closed model.",
        "tutorNote": "Use the equal volumes assumption explicitly; avoid suggesting that particles stop."
      },
      {
        "heading": "Independent check",
        "body": "A second equal-volume model starts with 20 and 4 particles. Predict the initial net direction, the approximate equilibrium distribution, and how active transport differs.",
        "tutorNote": "From 20 to 4 initially; about 12 each at equilibrium. Active transport uses energy to move a substance against its gradient."
      }
    ]
  },
  {
    "lessonId": "school-english",
    "title": "English: build an evidence-led interpretation",
    "slides": [
      {
        "heading": "Read closely",
        "body": "Original passage: The classroom was empty. Rain tapped against the windows, and a forgotten notebook lay open beside the door. Noor paused before turning off the light.",
        "tutorNote": "Give quiet reading time. Ask learners to distinguish literal events from inferred mood."
      },
      {
        "heading": "Make a claim",
        "body": "A possible interpretation is that the setting conveys a sense of absence. An analytical claim should be focused and open to evidence, rather than a summary of everything that happens.",
        "tutorNote": "Ask for a second plausible interpretation, such as anticipation or reflection."
      },
      {
        "heading": "Link words to effect",
        "body": "The adjective 'forgotten' suggests an interrupted routine. The verb 'paused' slows the final action. Explain how those details support a particular reading.",
        "tutorNote": "Model the difference between quoting and analysing; accept supported alternatives."
      },
      {
        "heading": "Independent paragraph",
        "body": "Write a paragraph about the atmosphere, using two short accurate quotations. Then qualify one inference with a phrase such as 'may suggest'.",
        "tutorNote": "Check claim, evidence, explanation and precise qualification; do not reward memorised analysis."
      }
    ]
  },
  {
    "lessonId": "school-computing",
    "title": "Computing: trace an algorithm and test the boundary",
    "slides": [
      {
        "heading": "Define the rule",
        "body": "A fictional study app awards a badge when a user completes at least four practice activities. To count eligible entries, begin with eligible = 0 and add one for each count >= 4.",
        "tutorNote": "No real accounts or records. Clarify that a count and a Boolean condition are different."
      },
      {
        "heading": "Trace inputs",
        "body": "For [3, 4, 6, 1], test each element in order. The accumulator changes from 0 to 0, then 1, then 2, and remains 2.",
        "tutorNote": "Ask learners to draw columns for input, condition and accumulator."
      },
      {
        "heading": "Compare conditions",
        "body": "Replacing >= with > excludes exactly four. The second algorithm counts only six from this example, yielding one rather than two.",
        "tutorNote": "Focus on equality as a boundary. Explain why normal inputs alone may not expose the bug."
      },
      {
        "heading": "Check independently",
        "body": "Trace [0, 4, 4, 5] for both rules. Add an empty-list test and three tests around the threshold.",
        "tutorNote": "Expected counts 3 and 1; empty gives 0. Boundary tests 3, 4, 5."
      }
    ]
  },
  {
    "lessonId": "school-commerce",
    "title": "Commerce: revenue, contribution and cash",
    "slides": [
      {
        "heading": "Separate terms",
        "body": "Revenue records sales. Variable costs depend on the quantity sold in a simple model. Fixed costs stay the same over the relevant range. Profit and cash are not interchangeable.",
        "tutorNote": "Use fictional figures and distinguish inventory purchases from the cost of goods sold."
      },
      {
        "heading": "Worked sale",
        "body": "A stall sells 30 units at PKR 150. Variable cost per unit sold is PKR 90. Fixed event cost is PKR 600. Revenue = 4,500 and variable costs = 2,700.",
        "tutorNote": "Ask learners to explain each multiplication and label the units."
      },
      {
        "heading": "Calculate profit",
        "body": "Contribution is 60 per unit, or 1,800 in total. After fixed costs, profit is 1,200. Break-even is 600 / 60 = 10 units.",
        "tutorNote": "Point out that unpaid sales and stock purchases affect cash differently."
      },
      {
        "heading": "Transfer task",
        "body": "If 20 units sell at PKR 160 with variable cost 100 and fixed cost 720, find revenue, profit and break-even. Name one possible cash-flow difference.",
        "tutorNote": "Revenue 3,200; profit 480; break-even 12. Accept valid examples such as credit customers or stock held."
      }
    ]
  },
  {
    "lessonId": "ielts-listening",
    "title": "Listening: predict the kind of answer",
    "slides": [
      {
        "heading": "Prepare before listening",
        "body": "Look at four fields: day, time, room and item to bring. Predict whether each answer is a word, number or short phrase. Do not fill answers before hearing the announcement.",
        "tutorNote": "Original independent exercise. Keep the reading script in tutor guidance only until first-pass answers are recorded."
      },
      {
        "heading": "Listen for corrections",
        "body": "An announcement may mention the old arrangement before correcting it. Focus on the final instruction. Write what you hear rather than assuming a familiar timetable.",
        "tutorNote": "Read the original script naturally: 'We planned to meet on Wednesday at eleven. The final booking is Thursday at eleven thirty in room six. Bring your notebook, not a tablet.'"
      },
      {
        "heading": "Record first answers",
        "body": "Write one response for each field, preserving your first attempt. Listen again only after the agreed first-pass time ends.",
        "tutorNote": "Answers: Thursday, 11:30, room six, notebook. Compare old and new details; don't show this guidance during the task."
      },
      {
        "heading": "Review your strategy",
        "body": "Identify one clue that signals a changed arrangement and one way to prevent transcription errors. Repeat the method later using unfamiliar material.",
        "tutorNote": "Record specific feedback, not a predicted IELTS band."
      }
    ]
  },
  {
    "lessonId": "ielts-speaking",
    "title": "Speaking: extend a response naturally",
    "slides": [
      {
        "heading": "Build a short response",
        "body": "Answer the question directly, give a reason and add a specific example. A useful response is relevant and intelligible, not a memorised list of advanced words.",
        "tutorNote": "Original independent speaking practice. Encourage natural pausing and avoid penalising an accent merely for being different."
      },
      {
        "heading": "Model a response",
        "body": "Question: Do you prefer studying in the morning or evening? Model: I prefer mornings because I can concentrate before the day becomes busy. For example, I review notes before breakfast.",
        "tutorNote": "Discuss why the example supports the preference; do not require learners to repeat the model."
      },
      {
        "heading": "Handle a follow-up",
        "body": "When asked about the opposite preference, consider a different situation. Evening study may suit someone with morning commitments. Explain a limitation of your original answer.",
        "tutorNote": "Ask a genuine follow-up and allow time to formulate an independent response."
      },
      {
        "heading": "Practice and reflect",
        "body": "Describe a useful place to study, explain why it helps, then compare it with another place. Identify one phrase you could make clearer.",
        "tutorNote": "Give feedback on relevance, coherence, intelligibility and one next action; no certified band score."
      }
    ]
  },
  {
    "lessonId": "ielts-writing",
    "title": "Writing: develop a reasoned position",
    "slides": [
      {
        "heading": "Read the prompt",
        "body": "Original question: Should schools offer optional practical projects alongside academic study? Identify the issue and write a clear position that answers it.",
        "tutorNote": "Remind learners this is independent Task 2-style practice, not an official test item."
      },
      {
        "heading": "Develop a reason",
        "body": "Projects may help learners apply knowledge. For example, a fictional budget-planning task links arithmetic to choices about cost and priorities.",
        "tutorNote": "Separate the reason, example and explanation of why the example matters."
      },
      {
        "heading": "Recognise a limitation",
        "body": "Practical projects can take time away from other study. A qualified position may support short optional projects with clear objectives rather than every project in every subject.",
        "tutorNote": "Discuss counterarguments without making unsupported universal claims."
      },
      {
        "heading": "Write and edit",
        "body": "Draft an introduction and a developed body paragraph. Check that each sentence supports your position, and qualify claims not established by evidence.",
        "tutorNote": "Formative feedback: clear position, reasoned development, coherence and sentence control; no predicted official score."
      }
    ]
  },
  {
    "lessonId": "acca-controls",
    "title": "Internal controls: reconciliation and independent review",
    "slides": [
      {
        "heading": "Two kinds of controls",
        "body": "Preventive controls reduce the chance of an unauthorised transaction. Detective controls help identify discrepancies after transactions occur. Neither guarantees error-free records.",
        "tutorNote": "Use a fictional training-centre cash desk. Distinguish segregation of duties from simply having two people present."
      },
      {
        "heading": "Read the evidence",
        "body": "The ledger records PKR 18,000 in receipts. The statement shows PKR 16,700. A deposit of 1,000 is awaiting bank processing and a 300 bank charge has not yet been recorded.",
        "tutorNote": "Ask learners to identify timing differences and ledger adjustments separately."
      },
      {
        "heading": "Reconcile and document",
        "body": "18,000 less the unprocessed deposit and bank charge equals 16,700 for this simplified comparison. Retain evidence and verify the deposit subsequently clears.",
        "tutorNote": "The bank charge should be recorded; the deposit is a timing item. Do not treat an unexplained difference as proof of theft."
      },
      {
        "heading": "Independent control plan",
        "body": "Propose one control for issuing refunds, one for reconciling receipts, and an escalation for a remaining difference.",
        "tutorNote": "Independent refund authorisation, regular reconciliation and retained exception evidence are acceptable; no real allegations."
      }
    ]
  },
  {
    "lessonId": "jan-acca-nrv",
    "title": "Inventory valuation: lower of cost and NRV",
    "slides": [
      {
        "heading": "Define the comparison",
        "body": "Net realisable value (NRV) is the estimated selling price less relevant completion and selling costs. Compare it with cost under the applicable inventory measurement rules.",
        "tutorNote": "This is a simplified original accounting exercise; confirm current syllabus and applicable guidance."
      },
      {
        "heading": "Work item A",
        "body": "A fictional product cost PKR 800. Expected selling price is 950 and selling costs are 100. NRV = 850.",
        "tutorNote": "The lower value is cost, 800; do not recognise the unrealised margin as inventory."
      },
      {
        "heading": "Work item B",
        "body": "A second product cost 1,200. Expected selling price is 1,150 and relevant selling costs 90. NRV = 1,060. The simplified carrying amount is 1,060.",
        "tutorNote": "Explain the 140 write-down from cost, subject to the relevant accounting rules."
      },
      {
        "heading": "Independent check",
        "body": "Item C cost 700, sells for 760 and incurs 100 relevant selling costs. Item D cost 900, sells for 1,000 and incurs 80 costs. Calculate the total valuation.",
        "tutorNote": "C NRV 660, D NRV 920; values 660 and 900, total 1,560; write-down 40."
      }
    ]
  },
  {
    "lessonId": "jan-acca-liquidity",
    "title": "Liquidity: interpret ratios carefully",
    "slides": [
      {
        "heading": "Read the definitions",
        "body": "Current ratio = current assets / current liabilities. A simplified quick ratio excludes inventory. Ratios are point-in-time measurements, not a promise of future cash availability.",
        "tutorNote": "Confirm the exact exam definition and all relevant current asset categories."
      },
      {
        "heading": "Worked snapshot",
        "body": "Fictional current assets are cash 30,000, receivables 50,000 and inventory 40,000; current liabilities are 80,000. Current ratio is 120,000 / 80,000 = 1.5.",
        "tutorNote": "Quick ratio = 80,000 / 80,000 = 1.0 under the stated simplified definition."
      },
      {
        "heading": "Change one balance",
        "body": "Pay 20,000 of current liabilities using cash. Current assets become 100,000 and liabilities 60,000. Current ratio is about 1.67; quick ratio is 1.0.",
        "tutorNote": "Ask why a cash payment can increase the current ratio even though cash decreases."
      },
      {
        "heading": "Apply and qualify",
        "body": "Another firm has current assets of 90,000, including inventory of 30,000, and current liabilities of 60,000. Find both ratios and name two further checks.",
        "tutorNote": "Current 1.5; quick 1.0. Investigate receivable recoverability, payment dates, inventory liquidity and cash forecast."
      }
    ]
  },
  {
    "lessonId": "tech-cloud",
    "title": "Cloud lab planning: access, cost and expiry",
    "slides": [
      {
        "heading": "Separate responsibilities",
        "body": "Cloud services shift some infrastructure responsibilities to the provider, but customers remain responsible for relevant identities, data and workload configuration. The split varies by service.",
        "tutorNote": "Use an offline tabletop scenario; no provider sign-in, deployment or real price claim."
      },
      {
        "heading": "Calculate a fictional budget",
        "body": "A training VM costs 15 fictional units per hour and retained storage costs 4 units per day. A two-hour lab with one day of storage costs 34 units.",
        "tutorNote": "Ask which resources might incur costs after compute stops. Actual billing and vendor rates require verification."
      },
      {
        "heading": "Design a lifecycle",
        "body": "A lab request specifies learner entitlement, duration, permitted resources and a unique request key. Use least privilege, a concurrency limit, expiry and verified teardown.",
        "tutorNote": "No real resources, credentials or production access. Explain the distinction between requested cleanup and confirmed removal."
      },
      {
        "heading": "Independent exercise",
        "body": "Plan four two-hour labs with one day of storage each. Calculate fictional cost, name an expiry action and explain what to do if cleanup cannot be verified.",
        "tutorNote": "136 fictional units; revoke access and request verified teardown. Escalate missing cleanup evidence and do not assume cost has stopped."
      }
    ]
  },
  {
    "lessonId": "tech-ml",
    "title": "AI evaluation: precision, recall and leakage",
    "slides": [
      {
        "heading": "Read the matrix",
        "body": "For a fictional classification task: true positives are correctly detected positives; false positives are incorrect positive predictions; false negatives are missed positives; true negatives are correctly rejected negatives.",
        "tutorNote": "Use no real learner profile or automated academic decision."
      },
      {
        "heading": "Worked evaluation",
        "body": "Suppose TP = 18, FP = 6, FN = 12, TN = 64. Precision = 18/24 = 75%. Recall = 18/30 = 60%. Accuracy = (18+64)/100 = 82%.",
        "tutorNote": "Ask which errors are hidden by accuracy alone."
      },
      {
        "heading": "Check the evaluation design",
        "body": "Keep a separate evaluation set that was not used to train or tune the model. Duplicated examples and information about the target may create leakage.",
        "tutorNote": "Explain that different metrics matter for different tasks; this exercise is not evidence of real AI safety."
      },
      {
        "heading": "Independent calculation",
        "body": "For TP = 15, FP = 5, FN = 10, TN = 70, calculate precision, recall and accuracy. Name a way to evaluate generalisation.",
        "tutorNote": "75% precision, 60% recall, 85% accuracy. Use a representative held-out set and document limitations."
      }
    ]
  }
];
