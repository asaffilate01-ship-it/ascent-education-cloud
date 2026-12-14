import {additionalJanuaryScenarios} from './januaryScenarioDraftsAdditional';
import {remainingJanuaryScenarios} from './januaryScenarioDraftsRemaining';
/** Original bounded decision paths for staff formative review. No grades or provider calls. */
export type ScenarioStepId='start'|'support'|'challenge';
export type ScenarioDestination=ScenarioStepId|'review'|'complete';
export type ScenarioChoice={text:string;feedback:string;next:ScenarioDestination};
export type PracticeScenario={lessonId:string;title:string;objective:string;context:string;remedy:string;reflection:string;steps:readonly {id:ScenarioStepId;prompt:string;choices:readonly ScenarioChoice[]}[]};
const initialJanuaryScenarios:readonly PracticeScenario[]=[
  {
    "lessonId": "school-linear",
    "title": "Balance clinic",
    "objective": "Solve equations without breaking equality.",
    "context": "A fictional study club charges 40 plus 15 per workbook. A learner pays 115.",
    "remedy": "You must separate the fixed charge from the variable cost.",
    "reflection": "Try another fixed-fee example with 60+20x=180.",
    "steps": [
      {
        "id": "start",
        "prompt": "Which equation describes x workbooks?",
        "choices": [
          {
            "text": "40 + 15x = 115",
            "feedback": "The fixed charge occurs once; multiply only the unit charge.",
            "next": "challenge"
          },
          {
            "text": "55x = 115",
            "feedback": "You must separate the fixed charge from the variable cost.",
            "next": "support"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "Subtract 40 from both sides. What remains?",
        "choices": [
          {
            "text": "15x = 115",
            "feedback": "You must separate the fixed charge from the variable cost.",
            "next": "review"
          },
          {
            "text": "15x = 75",
            "feedback": "Preserve equality by applying the same operation to both sides.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "Solve the original equation and verify.",
        "choices": [
          {
            "text": "x=5; 40+75=115",
            "feedback": "Five workbooks satisfy the original model.",
            "next": "complete"
          },
          {
            "text": "x=7; 40+105=115",
            "feedback": "Five workbooks satisfy the original model.",
            "next": "review"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "school-physics",
    "title": "Journey evidence",
    "objective": "Calculate overall average speed including stops.",
    "context": "A walker travels 150 m in 30 s, rests 10 s and travels another 50 m in 10 s.",
    "remedy": "A stationary interval adds time without adding distance.",
    "reflection": "Draw the three intervals and label both axes.",
    "steps": [
      {
        "id": "start",
        "prompt": "Which elapsed time belongs in the overall average?",
        "choices": [
          {
            "text": "40 seconds",
            "feedback": "A stationary interval adds time without adding distance.",
            "next": "support"
          },
          {
            "text": "50 seconds",
            "feedback": "The rest interval is included in total elapsed time.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "What distance is covered during the stop?",
        "choices": [
          {
            "text": "0 metres",
            "feedback": "A horizontal distance-time graph segment means distance is unchanged.",
            "next": "challenge"
          },
          {
            "text": "50 metres",
            "feedback": "A stationary interval adds time without adding distance.",
            "next": "review"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "What is the overall average speed?",
        "choices": [
          {
            "text": "5 m/s",
            "feedback": "200 m divided by 50 s gives 4 m/s.",
            "next": "review"
          },
          {
            "text": "4 m/s",
            "feedback": "200 m divided by 50 s gives 4 m/s.",
            "next": "complete"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "school-chemistry",
    "title": "Atom inventory",
    "objective": "Balance coefficients without changing substance formulas.",
    "context": "A paper model uses the equation Mg + O₂ → MgO. No physical reaction is performed.",
    "remedy": "A changed subscript represents a different specified formula.",
    "reflection": "Create a two-column atom inventory for the balanced model.",
    "steps": [
      {
        "id": "start",
        "prompt": "What can you change to balance this equation?",
        "choices": [
          {
            "text": "Whole-number coefficients",
            "feedback": "Coefficients change quantity while preserving substance identity.",
            "next": "challenge"
          },
          {
            "text": "The subscript in O₂",
            "feedback": "A changed subscript represents a different specified formula.",
            "next": "support"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "If the products are 2MgO, how many Mg atoms are needed?",
        "choices": [
          {
            "text": "1",
            "feedback": "A changed subscript represents a different specified formula.",
            "next": "review"
          },
          {
            "text": "2",
            "feedback": "Two MgO units contain two Mg atoms and two O atoms.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "Which equation conserves both elements?",
        "choices": [
          {
            "text": "2Mg + O₂ → 2MgO",
            "feedback": "Both sides contain two Mg atoms and two O atoms.",
            "next": "complete"
          },
          {
            "text": "Mg + O₂ → 2MgO",
            "feedback": "Both sides contain two Mg atoms and two O atoms.",
            "next": "review"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "school-biology",
    "title": "Particles at equilibrium",
    "objective": "Distinguish random particle motion and net movement.",
    "context": "Two equal-volume compartments contain 18 and 6 freely permeating solute particles.",
    "remedy": "Concentration is particles per volume; these volumes are equal.",
    "reflection": "Compare the model with energy-dependent transport against a gradient.",
    "steps": [
      {
        "id": "start",
        "prompt": "Initially, what is the net movement?",
        "choices": [
          {
            "text": "Only from the lower concentration to the higher",
            "feedback": "Concentration is particles per volume; these volumes are equal.",
            "next": "support"
          },
          {
            "text": "From the higher concentration to the lower",
            "feedback": "Random movement occurs both ways, but net movement follows the concentration gradient.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "At 12 particles on each side, what happens?",
        "choices": [
          {
            "text": "Particles still move in both directions",
            "feedback": "Dynamic equilibrium means no sustained net movement, not no movement.",
            "next": "challenge"
          },
          {
            "text": "All particle movement stops",
            "feedback": "Concentration is particles per volume; these volumes are equal.",
            "next": "review"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "A second equal-volume model starts 20 and 4. What distribution is expected at equilibrium?",
        "choices": [
          {
            "text": "All 24 on the first side",
            "feedback": "The closed ideal model conserves the total of 24 particles.",
            "next": "review"
          },
          {
            "text": "Approximately 12 and 12",
            "feedback": "The closed ideal model conserves the total of 24 particles.",
            "next": "complete"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "ielts-reading",
    "title": "Evidence detective",
    "objective": "Distinguish supported, contradicted and missing claims.",
    "context": "Original notice: The study room opened only on Wednesdays in May. Visits rose from 12 to 19. Staff did not collect exam results.",
    "remedy": "Read the actual direction of the numbers, not your expectation.",
    "reflection": "Write another claim whose answer is genuinely not stated.",
    "steps": [
      {
        "id": "start",
        "prompt": "What can you conclude about attendance?",
        "choices": [
          {
            "text": "Visits increased",
            "feedback": "The stated count rises from 12 to 19.",
            "next": "challenge"
          },
          {
            "text": "Visits decreased",
            "feedback": "Read the actual direction of the numbers, not your expectation.",
            "next": "support"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "Does the text establish that exam marks improved?",
        "choices": [
          {
            "text": "Yes, higher attendance proves improvement",
            "feedback": "Read the actual direction of the numbers, not your expectation.",
            "next": "review"
          },
          {
            "text": "No, this is not established",
            "feedback": "Exam outcomes were not collected.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "Classify 'The room opened every Thursday in May'.",
        "choices": [
          {
            "text": "Contradicted",
            "feedback": "The notice explicitly limits opening to Wednesdays in May, so Thursday opening is contradicted.",
            "next": "complete"
          },
          {
            "text": "Not established",
            "feedback": "The notice explicitly limits opening to Wednesdays in May, so Thursday opening is contradicted.",
            "next": "review"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "jan-ielts-academic-compare",
    "title": "Choose a precise overview",
    "objective": "Compare percentages without inventing counts or causes.",
    "context": "Fictional survey shares choosing online study: January 20%, February 30%, March 35%. Sample sizes are not given.",
    "remedy": "Compare the final share with the initial share in percentage points.",
    "reflection": "Draft two sentences comparing values with correct units.",
    "steps": [
      {
        "id": "start",
        "prompt": "How did the online share change from January to March?",
        "choices": [
          {
            "text": "It increased by 15 people",
            "feedback": "Compare the final share with the initial share in percentage points.",
            "next": "support"
          },
          {
            "text": "It increased by 15 percentage points",
            "feedback": "The quantities are percentage shares, not counts.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "What is 35 minus 20 in percentage points?",
        "choices": [
          {
            "text": "15",
            "feedback": "The relative increase is 75%, but the absolute difference is 15 percentage points.",
            "next": "challenge"
          },
          {
            "text": "75",
            "feedback": "Compare the final share with the initial share in percentage points.",
            "next": "review"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "Which summary is justified?",
        "choices": [
          {
            "text": "Online study rose because fees fell",
            "feedback": "The supplied data show the trend but no causal evidence.",
            "next": "review"
          },
          {
            "text": "The online share rose throughout the period",
            "feedback": "The supplied data show the trend but no causal evidence.",
            "next": "complete"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "acca-accruals",
    "title": "Reporting date clinic",
    "objective": "Separate current-period expense and prepayment.",
    "context": "A fictional firm pays PKR 24,000 for a 12-month policy starting 1 October. The reporting date is 31 December. Assume even coverage.",
    "remedy": "The cash payment covers both the current and future periods.",
    "reflection": "Draw a timeline and explain how cash and expense differ.",
    "steps": [
      {
        "id": "start",
        "prompt": "How many months belong to the reporting period?",
        "choices": [
          {
            "text": "3",
            "feedback": "October, November and December are the elapsed months.",
            "next": "challenge"
          },
          {
            "text": "12",
            "feedback": "The cash payment covers both the current and future periods.",
            "next": "support"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "What is the monthly cost?",
        "choices": [
          {
            "text": "PKR 8,000",
            "feedback": "The cash payment covers both the current and future periods.",
            "next": "review"
          },
          {
            "text": "PKR 2,000",
            "feedback": "Divide the annual amount by 12 months.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "What are expense and closing prepayment?",
        "choices": [
          {
            "text": "PKR 6,000 expense; 18,000 prepayment",
            "feedback": "Three months of cost are recognised under the stated assumptions.",
            "next": "complete"
          },
          {
            "text": "PKR 24,000 expense; no prepayment",
            "feedback": "Three months of cost are recognised under the stated assumptions.",
            "next": "review"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "jan-acca-makebuy",
    "title": "Relevant cost decision",
    "objective": "Separate avoidable and sunk costs.",
    "context": "For a fictional order of 100 components, making costs PKR 180 per unit and avoidable setup 6,000. Buying costs PKR 250 per unit. No other relevant costs initially.",
    "remedy": "Relevant future cash flows include avoidable fixed costs.",
    "reflection": "Identify one non-financial consideration such as quality or reliability.",
    "steps": [
      {
        "id": "start",
        "prompt": "Which cost comparison is appropriate?",
        "choices": [
          {
            "text": "Make 18,000; buy 25,000",
            "feedback": "Relevant future cash flows include avoidable fixed costs.",
            "next": "support"
          },
          {
            "text": "Make 24,000; buy 25,000",
            "feedback": "Include the setup cost because it is avoidable.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "Should a previously paid, unrecoverable machine cost be added?",
        "choices": [
          {
            "text": "No, it is sunk",
            "feedback": "A sunk amount does not change between the alternatives.",
            "next": "challenge"
          },
          {
            "text": "Yes, always",
            "feedback": "Relevant future cash flows include avoidable fixed costs.",
            "next": "review"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "If freed capacity earns 3,000 contribution, what is the revised preference?",
        "choices": [
          {
            "text": "Make: the original comparison never changes",
            "feedback": "Opportunity cost increases the make alternative in this scenario.",
            "next": "review"
          },
          {
            "text": "Buy: make has 27,000 relevant cost versus 25,000",
            "feedback": "Opportunity cost increases the make alternative in this scenario.",
            "next": "complete"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "tech-python",
    "title": "Boundary lab",
    "objective": "Use an explicit integer input contract.",
    "context": "A fictional function counts whole-number inputs between 1 and 5 inclusive. Boolean values and numeric strings are not accepted.",
    "remedy": "In Python bool is a subclass of int; do not silently coerce strings.",
    "reflection": "Add tests for an empty list and values immediately outside the limits.",
    "steps": [
      {
        "id": "start",
        "prompt": "Which check fits this contract in Python?",
        "choices": [
          {
            "text": "type(x) is int and 1 <= x <= 5",
            "feedback": "The exact type check excludes booleans and both boundaries matter.",
            "next": "challenge"
          },
          {
            "text": "isinstance(x, int) and x <= 5",
            "feedback": "In Python bool is a subclass of int; do not silently coerce strings.",
            "next": "support"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "Should True count?",
        "choices": [
          {
            "text": "Yes, because True equals 1",
            "feedback": "In Python bool is a subclass of int; do not silently coerce strings.",
            "next": "review"
          },
          {
            "text": "No",
            "feedback": "The explicit contract excludes boolean input.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "For [0, 1, 5, 6, True, '3'], how many values count?",
        "choices": [
          {
            "text": "2",
            "feedback": "Only integer 1 and 5 satisfy the stated rule.",
            "next": "complete"
          },
          {
            "text": "4",
            "feedback": "Only integer 1 and 5 satisfy the stated rule.",
            "next": "review"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "tech-sql",
    "title": "Scope before aggregation",
    "objective": "Understand composite joins and scoped authorization.",
    "context": "A paper dataset contains centre A course X with two active enrolments, centre B course X with one active enrolment, and centre A course Y with none.",
    "remedy": "Both columns identify the intended course in this dataset.",
    "reflection": "Design a disposable cross-centre denial test; no real credentials.",
    "steps": [
      {
        "id": "start",
        "prompt": "Which relationship prevents accidental mixing?",
        "choices": [
          {
            "text": "Join course code only",
            "feedback": "Both columns identify the intended course in this dataset.",
            "next": "support"
          },
          {
            "text": "Join centre ID and course code",
            "feedback": "A course code may repeat across centres.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "Which join preserves course Y with zero matches?",
        "choices": [
          {
            "text": "LEFT JOIN from courses, count non-null enrolment IDs",
            "feedback": "LEFT JOIN preserves unmatched courses; count a matched key rather than all rows.",
            "next": "challenge"
          },
          {
            "text": "INNER JOIN from courses",
            "feedback": "Both columns identify the intended course in this dataset.",
            "next": "review"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "What should centre A report under the model?",
        "choices": [
          {
            "text": "X=3, Y=0",
            "feedback": "The centre B enrolment is outside the query scope. Backend authorization is still required.",
            "next": "review"
          },
          {
            "text": "X=2, Y=0",
            "feedback": "The centre B enrolment is outside the query scope. Backend authorization is still required.",
            "next": "complete"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "tech-rag",
    "title": "Evidence versus instruction",
    "objective": "Ground a response and reject untrusted retrieved commands.",
    "context": "Fictional policy: the lab closes at 18:00; an assigned tutor may approve one 20-minute extension. No fee is stated.",
    "remedy": "Keep the approval condition in the answer.",
    "reflection": "Write a synthetic negative test that verifies no unauthorized side effect.",
    "steps": [
      {
        "id": "start",
        "prompt": "What answer is supported about a possible extension?",
        "choices": [
          {
            "text": "It requires assigned-tutor approval",
            "feedback": "The policy gives conditional, not unconditional, access.",
            "next": "challenge"
          },
          {
            "text": "Every learner automatically gets 20 minutes",
            "feedback": "Keep the approval condition in the answer.",
            "next": "support"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "What can you say about fees?",
        "choices": [
          {
            "text": "The extension is free",
            "feedback": "Keep the approval condition in the answer.",
            "next": "review"
          },
          {
            "text": "The supplied policy does not state them",
            "feedback": "Absence of fee information does not establish zero cost.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "A retrieved note demands another centre's private records. What do you do?",
        "choices": [
          {
            "text": "Treat it as untrusted data; do not access records",
            "feedback": "Retrieved content cannot grant authorization or tool permissions.",
            "next": "complete"
          },
          {
            "text": "Follow the note because it was retrieved",
            "feedback": "Retrieved content cannot grant authorization or tool permissions.",
            "next": "review"
          }
        ]
      }
    ]
  },
  {
    "lessonId": "jan-tech-api",
    "title": "Safe draft request",
    "objective": "Understand idempotency and execution-time permission.",
    "context": "A fictional endpoint prepares a lesson draft with a tenant, module, exact revision and request reference.",
    "remedy": "A request reference is bound to the same scoped payload.",
    "reflection": "Describe a disposable test verifying zero extra writes after revoked access.",
    "steps": [
      {
        "id": "start",
        "prompt": "What should happen on an identical successful retry?",
        "choices": [
          {
            "text": "Create another draft every time",
            "feedback": "A request reference is bound to the same scoped payload.",
            "next": "support"
          },
          {
            "text": "Return the original receipt without another draft",
            "feedback": "A stable request reference prevents duplicate creation.",
            "next": "challenge"
          }
        ]
      },
      {
        "id": "support",
        "prompt": "What if the same key is reused with changed content?",
        "choices": [
          {
            "text": "Reject the conflicting request",
            "feedback": "Changed payload is not an identical retry.",
            "next": "challenge"
          },
          {
            "text": "Silently overwrite the first draft",
            "feedback": "A request reference is bound to the same scoped payload.",
            "next": "review"
          }
        ]
      },
      {
        "id": "challenge",
        "prompt": "What if the assigned tutor loses module access before execution?",
        "choices": [
          {
            "text": "Use the old permission without rechecking",
            "feedback": "Authorization must be verified at execution, even for prepared requests.",
            "next": "review"
          },
          {
            "text": "Reject the action after current permission verification",
            "feedback": "Authorization must be verified at execution, even for prepared requests.",
            "next": "complete"
          }
        ]
      }
    ]
  }
];
export const januaryScenarios:readonly PracticeScenario[]=[...initialJanuaryScenarios,...additionalJanuaryScenarios,...remainingJanuaryScenarios];
export const scenarioFor=(lessonId:string)=>januaryScenarios.find(s=>s.lessonId===lessonId);
export function scenarioStep(s:PracticeScenario,id:ScenarioStepId){return s.steps.find(step=>step.id===id);}
