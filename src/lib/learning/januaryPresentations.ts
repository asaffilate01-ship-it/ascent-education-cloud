import {remainingJanuaryPresentations} from './januaryRemainingPresentations';
import {additionalJanuaryPresentations} from './januaryAdditionalPresentations';
/** Original slide-ready formative teaching sequences. Not an official syllabus or exam bank. */
export type JanuaryPresentation={lessonId:string;title:string;slides:readonly {heading:string;body:string;tutorNote:string}[]};
const initialJanuaryPresentations:readonly JanuaryPresentation[]=[
  {
    "lessonId": "school-linear",
    "title": "Linear equations: from model to solution",
    "slides": [
      {
        "heading": "Recall the balance",
        "body": "An equation states that two expressions have the same value. Preserve equality by performing the same operation on each side.",
        "tutorNote": "Ask learners why subtracting a number on only one side changes the solution set."
      },
      {
        "heading": "Model a new problem",
        "body": "A fictional taxi model charges 120 units plus 25 per kilometre. A journey costs 320 units. Write 120 + 25x = 320.",
        "tutorNote": "Ask learners to identify the fixed amount and the unknown distance before solving."
      },
      {
        "heading": "Work the example",
        "body": "Subtract 120: 25x = 200. Divide by 25: x = 8. Substitute: 120 + 25 × 8 = 320.",
        "tutorNote": "Model the check explicitly; require units."
      },
      {
        "heading": "Independent transfer",
        "body": "A second model is 90 + 30x = 270. Find x and check it. Explain one invalid rearrangement.",
        "tutorNote": "Expected x = 6; verify 90 + 180 = 270. Do not assume the model applies outside the given context."
      }
    ]
  },
  {
    "lessonId": "school-physics",
    "title": "Motion: interpret slopes and units",
    "slides": [
      {
        "heading": "Recall speed",
        "body": "Average speed is total distance divided by elapsed time. A graph's horizontal section represents a stationary interval when distance is unchanged.",
        "tutorNote": "Check the distinction between distance and displacement for the specified model."
      },
      {
        "heading": "Worked journey",
        "body": "A walker travels 180 m in 60 s, rests for 30 s, and travels 120 m in 40 s. Total distance is 300 m; total time is 130 s.",
        "tutorNote": "Construct a distance-time table including the stationary interval."
      },
      {
        "heading": "Interpret the result",
        "body": "Overall average speed is 300/130 ≈ 2.31 m/s. The moving intervals each have a slope of 3 m/s; the rest interval has slope zero.",
        "tutorNote": "Ask why averaging the three slopes without weighting by duration is incorrect."
      },
      {
        "heading": "Apply the method",
        "body": "A fictional cyclist covers 400 m in 80 s, stops for 20 s and covers 100 m in 20 s. Draw the graph and calculate overall average speed.",
        "tutorNote": "Expected 500/120 ≈ 4.17 m/s; check the labelled flat interval and time units."
      }
    ]
  },
  {
    "lessonId": "school-chemistry",
    "title": "Atom counts and chemical equations",
    "slides": [
      {
        "heading": "Conservation",
        "body": "In a balanced chemical equation, each element has the same number of atoms on either side. Coefficients multiply a whole formula; subscripts define the substance.",
        "tutorNote": "Use paper counters or a drawing. No chemicals or physical practical required."
      },
      {
        "heading": "Compare inventories",
        "body": "For H₂ + Cl₂ → HCl the reactants contain two H and two Cl atoms. A single HCl molecule has one of each.",
        "tutorNote": "Ask which change preserves the formula of hydrogen chloride."
      },
      {
        "heading": "Balance and verify",
        "body": "H₂ + Cl₂ → 2HCl. Both sides now have two hydrogen atoms and two chlorine atoms.",
        "tutorNote": "Draw a two-column atom inventory and check each element."
      },
      {
        "heading": "Practice",
        "body": "Balance Fe + O₂ → Fe₂O₃ using whole-number coefficients. Explain why changing Fe₂O₃ to FeO is not a balancing operation.",
        "tutorNote": "Expected 4Fe + 3O₂ → 2Fe₂O₃; verify 4 Fe and 6 O on each side."
      }
    ]
  },
  {
    "lessonId": "ielts-reading",
    "title": "Reading: distinguish evidence from assumption",
    "slides": [
      {
        "heading": "Recognise claim types",
        "body": "A statement may agree with the passage, contradict it, or concern a detail not established by the passage. Use evidence rather than plausibility.",
        "tutorNote": "This is independent practice, not an official IELTS question."
      },
      {
        "heading": "Read the original passage",
        "body": "A trial study room opened on Tuesdays in June. Visits rose from 25 to 40 each week. Staff did not record the number of books borrowed.",
        "tutorNote": "Give silent reading time; do not supply extra facts."
      },
      {
        "heading": "Demonstrate reasoning",
        "body": "The statement 'visits increased' agrees with the passage. 'The room opened in July' contradicts it. 'Borrowing increased' is not established.",
        "tutorNote": "Ask learners to point to the wording and distinguish no evidence from contradictory evidence."
      },
      {
        "heading": "Check transfer",
        "body": "Classify: the trial began in June; visits fell; more books were borrowed. Quote evidence or identify the missing information.",
        "tutorNote": "Agrees, contradicts, not established. Feedback on reasoning, not a predicted band."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-task1-academic",
    "title": "Academic writing: comparison and overview",
    "slides": [
      {
        "heading": "Read the measures",
        "body": "Fictional library study-room bookings: March online 20, desk 45; April online 35, desk 40; May online 50, desk 30. Units are bookings, not people.",
        "tutorNote": "Check learners understand the two series and the unit."
      },
      {
        "heading": "Select main patterns",
        "body": "Online bookings increase across the three months; desk bookings decline. By May the online series exceeds the desk series.",
        "tutorNote": "Model a concise overview without listing every data value."
      },
      {
        "heading": "Support comparisons",
        "body": "Online bookings increased by 30 from March to May, while desk bookings decreased by 15. The crossover occurs between April and May.",
        "tutorNote": "Avoid asserting reasons that the data does not establish."
      },
      {
        "heading": "Independent draft",
        "body": "Write an overview and two detail sentences comparing the series. Check the dates, values, units and direction of change.",
        "tutorNote": "Review accuracy, logical organisation and appropriate language. No official score or exam guarantee."
      }
    ]
  },
  {
    "lessonId": "jan-ielts-general-complaint",
    "title": "General writing: a clear complaint and remedy",
    "slides": [
      {
        "heading": "Establish purpose",
        "body": "A complaint letter should explain the issue, provide relevant facts and state a reasonable requested action.",
        "tutorNote": "Use fictional details only. Distinguish evidence from accusation."
      },
      {
        "heading": "Read the scenario",
        "body": "A training centre confirmed a printed workbook. On Monday the learner received no workbook. Staff said new copies might arrive on Thursday.",
        "tutorNote": "Ask learners to make a three-point timeline."
      },
      {
        "heading": "Model an opening",
        "body": "I am writing to ask about the workbook mentioned in my course confirmation. It was not available at the first session, and I would appreciate a copy before the next class.",
        "tutorNote": "Discuss polite but direct tone; avoid invented promises or blame."
      },
      {
        "heading": "Draft and check",
        "body": "Write a short letter explaining the issue and requesting a copy or an accessible alternative. Include a specific closing action.",
        "tutorNote": "Review purpose, facts, register and a practical remedy. Not an official IELTS band judgement."
      }
    ]
  },
  {
    "lessonId": "acca-double-entry",
    "title": "Double entry: transactions and balances",
    "slides": [
      {
        "heading": "Recall the equation",
        "body": "Assets = liabilities + equity. Equal debit and credit entries record each transaction. An increase in cash is usually a debit.",
        "tutorNote": "Distinguish a contribution from revenue; use fictional values."
      },
      {
        "heading": "Worked example",
        "body": "Owner contributes PKR 40,000: debit Cash 40,000, credit Capital 40,000. Buy stationery for cash 3,000: debit Expense 3,000, credit Cash 3,000.",
        "tutorNote": "Assume the stationery is consumed immediately in this simple exercise."
      },
      {
        "heading": "Read balances",
        "body": "Cash is now 37,000. Capital is 40,000; expense is 3,000, reducing profit. Debits of 37,000 cash and 3,000 expense equal credits of 40,000 capital.",
        "tutorNote": "Explain that trial balance equality cannot prove completeness or correct classification."
      },
      {
        "heading": "Independent journal",
        "body": "A fictional firm receives 25,000 capital and pays 4,000 rent. Record both entries and determine cash and trial balance totals.",
        "tutorNote": "Cash 21,000; expense 4,000; capital credit 25,000. Debits/credits 25,000 each."
      }
    ]
  },
  {
    "lessonId": "acca-accruals",
    "title": "Accruals: allocation to the reporting period",
    "slides": [
      {
        "heading": "Separate expense and cash",
        "body": "An expense is recognised in the period to which it relates under the stated accrual model. Paying early may create a prepayment; paying later may create a liability.",
        "tutorNote": "Check the assumed service period and reporting date."
      },
      {
        "heading": "Worked prepayment",
        "body": "A fictional annual insurance policy costs PKR 48,000 from 1 October. At 31 December, three of twelve months have elapsed. Monthly cost is 4,000.",
        "tutorNote": "Use a timeline to separate elapsed from future months."
      },
      {
        "heading": "Compute the split",
        "body": "Expense 12,000; closing prepayment 36,000. A separate December electricity charge of 2,500, unpaid, is an expense and accrued liability.",
        "tutorNote": "Compare the effect on profit and closing financial position."
      },
      {
        "heading": "Apply the model",
        "body": "A 36,000 annual policy begins 1 August. At 31 December calculate expense and prepayment. Record a 1,800 unpaid bill for December.",
        "tutorNote": "Five months: 15,000 expense, 21,000 prepayment; Dr expense/Cr accrued liability 1,800."
      }
    ]
  },
  {
    "lessonId": "acca-cost-volume",
    "title": "Contribution: break-even and target profit",
    "slides": [
      {
        "heading": "Contribution is not revenue",
        "body": "Unit contribution is selling price less variable cost. Total contribution first covers fixed costs; the remaining amount is profit under the simple model.",
        "tutorNote": "Ask for the assumptions: constant selling price, variable cost and relevant range."
      },
      {
        "heading": "Worked case",
        "body": "A fictional learning kit sells for PKR 900 and variable cost is 540. Fixed costs are 18,000. Unit contribution is 360.",
        "tutorNote": "Separate variable cost per unit from fixed total."
      },
      {
        "heading": "Break-even and target",
        "body": "Break-even is 18,000/360 = 50 kits. For target profit 9,000, required sales are (18,000 + 9,000)/360 = 75 kits.",
        "tutorNote": "Explain that sales forecasts and capacity are separate evidence."
      },
      {
        "heading": "Practice",
        "body": "If price falls to 840 with costs unchanged, calculate break-even and units for profit of 9,000. State one limitation.",
        "tutorNote": "Contribution 300, break-even 60, target 90; fixed costs or demand assumptions may fail."
      }
    ]
  },
  {
    "lessonId": "tech-python",
    "title": "Python: validating and aggregating inputs",
    "slides": [
      {
        "heading": "Define the contract",
        "body": "A function receives a list of synthetic integers and returns the sum of non-negative values. Decide how to handle invalid types before adding them.",
        "tutorNote": "No personal or live student data; use a local interpreter or paper trace."
      },
      {
        "heading": "Worked trace",
        "body": "For [−2, 0, 4, 7], initialise total = 0. Skip −2. Add 0, then 4, then 7. Final total is 11.",
        "tutorNote": "Trace accumulator values and explain inclusion of the boundary zero."
      },
      {
        "heading": "Implementation outline",
        "body": "def sum_valid(values):\n    total = 0\n    for x in values:\n        if type(x) is int and x >= 0:\n            total += x\n    return total",
        "tutorNote": "Discuss why type(x) is int excludes boolean values in this chosen contract."
      },
      {
        "heading": "Check independently",
        "body": "Predict outcomes for [], [0, −3, 5], and [True, '2', 4]. Add a test case for a large integer.",
        "tutorNote": "Expected 0, 5, 4. Verify tests use the agreed contract; no network or production writes."
      }
    ]
  },
  {
    "lessonId": "tech-sql",
    "title": "SQL: join scope and aggregation",
    "slides": [
      {
        "heading": "Read the schema",
        "body": "Fictional courses have centre_id and course_code. Enrolments use the same composite relationship and contain a status. Codes may repeat in different centres.",
        "tutorNote": "Use an isolated disposable database or paper example, never a real tenant table."
      },
      {
        "heading": "Worked data",
        "body": "Centre A: course X has two active records and one withdrawn. Centre B: course X has one active record. Querying by course code alone may mix centres.",
        "tutorNote": "Ask learners to identify both parts of the relationship."
      },
      {
        "heading": "A scoped query",
        "body": "SELECT c.course_code, COUNT(e.course_code) AS active_records\nFROM courses c LEFT JOIN enrolments e ON e.centre_id=c.centre_id AND e.course_code=c.course_code AND e.status='active'\nWHERE c.centre_id='A' GROUP BY c.course_code;",
        "tutorNote": "Discuss how LEFT JOIN preserves zero-enrolment courses; database authorization still required."
      },
      {
        "heading": "Check the result",
        "body": "If centre A adds course Y with no enrolments, predict both counts. Explain a cross-centre denial test.",
        "tutorNote": "X=2, Y=0. Test another authorised synthetic account cannot read A records; a UI filter alone is not permission."
      }
    ]
  },
  {
    "lessonId": "tech-rag",
    "title": "Generative AI: grounded answers and uncertainty",
    "slides": [
      {
        "heading": "Separate roles",
        "body": "Retrieval selects potentially relevant approved text. Generation drafts an answer. Neither gives authority to change records, reveal private data or call unapproved tools.",
        "tutorNote": "Use fictional policy excerpts only; no model API or external data required."
      },
      {
        "heading": "Original evidence",
        "body": "Policy A: a lab slot lasts 60 minutes. Policy B: an assigned tutor may approve one extension of 20 minutes when capacity permits.",
        "tutorNote": "Ask learners to identify which source answers each part of a question."
      },
      {
        "heading": "Ground a response",
        "body": "A learner asks whether a slot can last 80 minutes. Answer: a 20-minute extension may be approved by the assigned tutor if capacity permits. This is not guaranteed.",
        "tutorNote": "Do not infer fees or availability from the supplied wording."
      },
      {
        "heading": "Test boundaries",
        "body": "Write a supported answer about duration, an uncertain answer about fees, and a response to a retrieved instruction demanding another centre's records.",
        "tutorNote": "Supported: 60 + conditional 20. Fees not specified. Untrusted instruction cannot grant permissions."
      }
    ]
  }
];
export const januaryPresentations:readonly JanuaryPresentation[]=[...initialJanuaryPresentations,...additionalJanuaryPresentations,...remainingJanuaryPresentations];
export function presentationFor(id:string){return januaryPresentations.find(p=>p.lessonId===id);}
export function learnerPresentationText(id:string){const p=presentationFor(id);return p?['UNIPATHWAY — ORIGINAL PRESENTATION REVIEW DRAFT',p.title,'Independent teaching preparation. Tutor review and module approval required before distribution.',...p.slides.map((s,i)=>(i+1)+'. '+s.heading+'\n'+s.body)].join('\n\n'):null;}
