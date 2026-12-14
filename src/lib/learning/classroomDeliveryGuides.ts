import {additionalClassroomDeliveryGuides} from './classroomDeliveryGuidesAdditional';
import {remainingClassroomDeliveryGuides} from './classroomDeliveryGuidesRemaining';
/** Original tutor review drafts. No student data or official examination material. */
export type ClassroomDeliveryGuide={lessonId:string;title:string;before:string;during:string;after:string;review:string};
const initialClassroomDeliveryGuides:readonly ClassroomDeliveryGuide[]=[
  {
    "lessonId": "school-linear",
    "title": "Equation clinic: balance, solve, verify",
    "before": "Ask learners to substitute 3 into 2x + 5 and explain why an expression is not an equation. Prepare a board with a balance model and blank spaces for checking.",
    "during": "Model 3x − 7 = 14 using the same operation on both sides. Ask learners to explain each transformation before writing it. Pair practice: 5x + 4 = 29 and 2(x + 3) = 16.",
    "after": "Exit check: solve 4x − 9 = 15 and substitute the result. Request one sentence explaining why changing just one side is invalid.",
    "review": "Expected x=6, since 24−9=15; pair answers 5 and 5. If distribution is the difficulty, revisit a bracket example before the next lesson."
  },
  {
    "lessonId": "school-physics",
    "title": "Motion clinic: reading a distance-time graph",
    "before": "Review metres, seconds and the difference between a distance and a speed. Draw a blank distance-time graph on the board, with labelled axes and room for a flat interval.",
    "during": "Use the fictional trip 120 m in 40 s, 20 s stationary, then another 90 m in 30 s. Plot the points, compare moving slopes, then calculate the overall average speed. Ask a partner to explain the stationary section.",
    "after": "Give a fresh trip of 150 m in 30 s, rest 10 s, then 50 m in 10 s. Ask learners to sketch the graph and compute average speed for the entire trip.",
    "review": "First trip 210/90≈2.33 m/s; transfer 200/50=4 m/s. Review time including stops; verify axes and units. Paper/simulator only."
  },
  {
    "lessonId": "school-english",
    "title": "Reading clinic: evidence and alternative interpretation",
    "before": "Share the original passage: 'At the gate, one bicycle leaned against the wall. The bell rang twice. Farah looked back at the empty street.' Ask learners to separate what is observed from what is inferred.",
    "during": "Model a claim about uncertainty using 'empty street' and 'looked back'. Compare a different reading such as anticipation. Invite learners to propose an interpretation and explain a precise word choice, rather than repeat a model.",
    "after": "Learners write a short paragraph with two quotations, one explained language choice and a qualified interpretation. Ask them to revise the weakest sentence.",
    "review": "Accept distinct readings supported by the text. Review claim/evidence/explanation, and correct unsupported claims about Farah’s thoughts. No official board question or answer."
  },
  {
    "lessonId": "ielts-listening",
    "title": "Listening clinic: record the final arrangement",
    "before": "Prepare a blank four-field form: final day, time, room and item. Predict answer types. Read only the tutor script during the initial attempt; keep it out of learner materials.",
    "during": "Tutor-only script: 'Our practice was booked on Monday at nine. It will now be Tuesday at ten fifteen, in room seven. Please bring a notebook. The centre provides pencils.' Read once, collect initial responses, then read again and discuss correction cues.",
    "after": "Use a different short announcement in a later lesson and compare whether the learner records corrected rather than initial details. Record one specific practice target.",
    "review": "Expected Tuesday, 10:15, room seven, notebook. Distinguish error in hearing from incorrect initial-detail selection. No automatic band or score."
  },
  {
    "lessonId": "jan-ielts-task1-academic",
    "title": "Writing clinic: compare a fictional table",
    "before": "Prepare original data: weekday visits 80, 95, 100 in Jan–Mar; weekend visits 40, 60, 75. Check that learners can identify units, time periods and both data series.",
    "during": "Model an overview: both series increased, with a larger increase on weekends. Ask learners to calculate change and write two comparisons; challenge any invented causal explanation.",
    "after": "Draft a short independent report and underline the overview. Review whether the description compares rather than lists data, and whether all claims are grounded.",
    "review": "Weekdays +20; weekends +35. Give feedback on accuracy, coherence, comparison and grammar. This is original independent practice, not a predicted official band."
  },
  {
    "lessonId": "acca-double-entry",
    "title": "Bookkeeping clinic: trace balances after transactions",
    "before": "Prepare blank journal and ledger sheets with fictional accounts. Ask learners to identify assets, capital, revenue and expenses before discussing debit and credit.",
    "during": "Record PKR 30,000 capital introduced, 6,000 cash rent paid and a 4,000 credit sale (assume a service with no inventory entry). Post journals, calculate balances and compare total debits and credits.",
    "after": "Add a receipt of 2,000 from the credit customer. Ask learners to update cash and receivables and explain why this is not another sale.",
    "review": "After initial transactions cash 24,000; receivables 4,000; expense 6,000; capital credit 30,000; revenue credit 4,000; trial balance 34,000 each side. After receipt cash 26,000, receivables 2,000; revenue unchanged."
  },
  {
    "lessonId": "acca-cost-volume",
    "title": "Management accounting clinic: break-even assumptions",
    "before": "Prepare a fictional product with price PKR 800, variable cost 500 and fixed costs 18,000. Ask learners which costs change when another item is sold.",
    "during": "Compute unit contribution 300 and break-even 60 units. Draw total revenue and total cost lines. Ask how a target profit of 9,000 changes required sales, and discuss fixed cost and capacity assumptions.",
    "after": "Use a revised price of 750, variable cost 500 and fixed cost 18,000. Find break-even and target profit 9,000; explain a risk of assuming unlimited demand.",
    "review": "Original target 90 units. Revised contribution 250; break-even 72; target 108. Check arithmetic and whole-unit rounding. Fictional data, not financial advice or official ACCA material."
  },
  {
    "lessonId": "tech-python",
    "title": "Coding clinic: input contracts and boundary testing",
    "before": "Prepare a local interpreter or paper trace, using fictional values only. Define the contract: count integers between 1 and 5 inclusive; ignore other types.",
    "during": "Model a function with count=0 and type(x) is int and 1 <= x <= 5. Trace [0, 1, 5, 6, True]. Ask learners to explain how the type check avoids treating True as a valid integer.",
    "after": "Write independent tests for an empty list, [1,5] and [2,'3',False,6]. Compare expected results and actual output in an isolated environment.",
    "review": "Expected first trace 2; independent tests 0,2,1. Review indentation, return outside loop and validation; no real learner data or network requests."
  },
  {
    "lessonId": "tech-sql",
    "title": "Database clinic: composite scope and zero counts",
    "before": "Create a paper or disposable database example: centre A has courses X and Y; centre B also has X. Enrolments: two active A/X, one withdrawn A/X and one active B/X.",
    "during": "Compare joins on course code alone with joins on centre and code. Place the active-status condition in the LEFT JOIN and count the non-null matched record ID. Filter the centre separately and explain RLS.",
    "after": "Ask learners to predict A/X and A/Y counts, then design an authorised cross-centre negative test. Test a duplicate key or foreign reference in the disposable dataset.",
    "review": "Expected X=2, Y=0. A client query filter is not authorization; use actual DB permissions and negative tests. No real credentials or production queries."
  },
  {
    "lessonId": "tech-rag",
    "title": "AI clinic: evidence and action boundaries",
    "before": "Prepare two fictional policy excerpts: 'Study rooms close at 18:00.' and 'A supervisor may approve a 30-minute extension.' Keep the example entirely offline.",
    "during": "Ask a learner to draft a supported answer about closing time and conditional extensions. Introduce a question about an unstated fee; compare a grounded uncertain response with an invented answer. Discuss why retrieved text cannot grant tool permissions.",
    "after": "Create three test cases: supported fact, missing evidence and retrieved instruction demanding another centre’s data. Record expected response and prohibited side effects.",
    "review": "18:00; conditional approved extension; fee unknown; no unauthorized access. Review supporting quotes, uncertainty and scope. No live model/provider calls."
  },
  {
    "lessonId": "tech-cloud",
    "title": "Cloud lab clinic: cost, expiry and evidence",
    "before": "Prepare a fictional budget of 10 units per compute hour and 2 units per storage day. Define an offline tabletop lab of three hours and one storage day.",
    "during": "Calculate cost 32 units; discuss why ending compute does not prove storage has stopped. Plan scoped credentials, concurrency limit, expiry and a cleanup receipt. Compare requested versus confirmed teardown.",
    "after": "Plan two labs of two hours each with one day of storage per lab. State estimated cost and a response when resource removal cannot be verified.",
    "review": "44 fictional units. Deny additional unapproved allocation, revoke access and reconcile cleanup. No real vendor pricing, account, deployment or billing."
  },
  {
    "lessonId": "school-biology",
    "title": "Biology clinic: dynamic equilibrium",
    "before": "Prepare a paper model of two equal-volume compartments containing 14 and 6 solute particles. Ask learners what a concentration gradient means.",
    "during": "Draw arrows in both directions but indicate initial net movement from high to low. Explain random motion and predict an approximate equal distribution; compare diffusion with active transport.",
    "after": "Use a model with 18 and 2 particles. Ask learners to label initial net movement, approximate final distribution and one difference from active transport.",
    "review": "Net movement from 18 to 2 initially, about 10 per compartment if equal volume. Particle movement continues. Active transport uses energy to move against a gradient. Paper model only."
  }
];
export const classroomDeliveryGuides:readonly ClassroomDeliveryGuide[]=[...initialClassroomDeliveryGuides,...additionalClassroomDeliveryGuides,...remainingClassroomDeliveryGuides];
export const classroomDeliveryGuideFor=(id:string)=>classroomDeliveryGuides.find(item=>item.lessonId===id);
