// Original optional formative prompts. Never imported or published automatically.
const subjects: Record<string, [string, string][]> = {
  AVIATION: [
    [
      "Ground handling",
      "A fictional arrival log records 42 bags at the belt and 40 on the handover sheet. Write a two-line discrepancy report that distinguishes the counts from possible explanations.",
    ],
    [
      "Cabin services",
      "A passenger requests a meal that is unavailable. Write a courteous response that checks their preferences and avoids promising a replacement.",
    ],
    [
      "Flight dispatch",
      "Two fictional briefing sheets have the same flight number but different issue times. List three details you would compare before asking the dispatcher which version is current.",
    ],
    [
      "IATA exam preparation and PCAA guidance",
      "A course advert mentions exam coaching and a licence. Write one question about the exam and one about licensing, and name the evidence you would request for each.",
    ],
  ],
  BEAUTY: [
    [
      "Salon hygiene",
      "The equipment log has a date and initials but no item name. Explain why this creates a gap and design a clearer record.",
    ],
    [
      "Client care",
      "A client says “shorter, but not too short”. Write two questions to clarify their goal and a sentence to confirm your understanding.",
    ],
    [
      "Beauty techniques",
      "Compare two practice swatches under the same light. Name one feature you would judge and one variable you would keep constant.",
    ],
  ],
  BUSINESS: [
    [
      "Enterprise",
      "A college shop can trial only one new product. Design a small test of student demand and explain which result would make you reconsider the idea.",
    ],
    [
      "Operations",
      "Three desks handle 18, 12 and 20 requests per hour in sequence. Identify the bottleneck and explain how you would measure an improvement.",
    ],
    [
      "Marketing",
      "Campaign A brings 20 enquiries from 200 visits. Campaign B brings 25 from 500. Calculate both response rates and explain which metric changes your choice.",
    ],
  ],
  CONSTRUCTION: [
    [
      "Measurement",
      "A rectangular floor measures 5.2 m by 3 m. Calculate its area and explain how you would independently check the measurements.",
    ],
    [
      "Bills of quantities",
      "A line reads “paint, 12”. Rewrite it with a clear description and unit, then identify one assumption that needs confirmation.",
    ],
    [
      "Estimating",
      "A fictional order needs 40 units at PKR 125 each plus PKR 600 delivery. Calculate the estimate and show what changes if five more units are required.",
    ],
  ],
  CREATIVE: [
    [
      "Design",
      "A poster has three equally large headlines. Sketch a clearer reading order and justify one change to spacing or contrast.",
    ],
    [
      "Crafts",
      "Two prototypes use different materials. Choose a fair comparison test and draw a table for recording the results.",
    ],
    [
      "Sewing",
      "A rectangular panel must finish at 30 by 20 cm. Add a 1 cm seam allowance on every side and label the cutting dimensions.",
    ],
  ],
  FINANCE: [
    [
      "Bookkeeping",
      "A business buys stationery for PKR 900 in cash. Identify the two accounts affected and explain how you would check the entry.",
    ],
    [
      "ACCA preparation",
      "A practice trial balance agrees even though a sale was omitted entirely. Explain why and suggest a source document to check.",
    ],
    [
      "AAT preparation",
      "A supplier statement shows PKR 8,500 and the ledger shows PKR 8,000. Give two possible reasons and one record to inspect for each.",
    ],
    [
      "Quantminster financial markets",
      "A simulated index moves from 250 to 255. Calculate the percentage change and explain why that single observation cannot predict the next move.",
    ],
  ],
  HEALTH: [
    [
      "Safeguarding",
      "In a fictional training record, separate the observation “the visitor raised their voice” from the interpretation “the visitor was angry”. Explain the difference.",
    ],
    [
      "Communication",
      "Rewrite “Please attend at the aforementioned time” as a clear appointment reminder using a fictional date and time.",
    ],
    [
      "Service administration",
      "A fictional register lists the same booking twice under different spellings. Explain what you would check before requesting a correction.",
    ],
  ],
  HOSPITALITY: [
    [
      "Hotel operations",
      "A hotel has 30 rooms and 24 are occupied. Calculate the occupancy rate and identify one reason the other six may not all be available.",
    ],
    [
      "Guest services",
      "A guest reports noise during the night. Draft a short acknowledgement and an update that makes no unsupported promises.",
    ],
    [
      "Food and beverage service",
      "A table ordered three teas and two juices. The tray contains two teas and three juices. Write a clear correction for the service team.",
    ],
    [
      "Food hygiene",
      "A sample log contains a reading without a time or location. Identify the missing details and explain why an invented entry would undermine the record.",
    ],
  ],
  LANGUAGES: [
    [
      "English",
      "Rewrite “It was good” as two sentences that describe a particular event and give a reason for your opinion.",
    ],
    [
      "IELTS orientation",
      "Plan a one-minute response about a place you enjoy. Include a main point, an example and a reason, then explain how you organised them.",
    ],
    [
      "German",
      "Write a short German introduction giving a fictional name and town. Add one polite question to continue the conversation.",
    ],
  ],
  TECHNOLOGY: [
    [
      "Programming",
      "Write pseudocode that counts numbers greater than 10 in a list. Show the result for 10, 11, 8 and 15 and explain the boundary case.",
    ],
    [
      "Cloud and networks",
      "Draw the path from a learner’s browser to a fictional cloud classroom. Label two components and state what each contributes.",
    ],
    [
      "AI and data",
      "A model learned only from weekday attendance. Identify one limitation of using it at weekends and describe a test for that limitation.",
    ],
    [
      "Certification preparation",
      "Turn one learning objective into a practical task and a short evidence checklist. Explain what the task demonstrates and what remains untested.",
    ],
  ],
  TRAVEL: [
    [
      "Itinerary planning",
      "A train arrives at 13:20 and a coach departs at 14:05. The walk takes 15 minutes. Calculate the remaining buffer and propose a contingency.",
    ],
    [
      "Ticketing",
      "A fictional fare is PKR 9,000 plus a PKR 600 fee each way. Calculate a return total and list two conditions you would confirm before quoting it.",
    ],
    [
      "Reservations and GDS",
      "A mock reservation shows a requested seat and a confirmed journey. Explain the different statuses and draft a precise customer update.",
    ],
  ],
  TUITION: [
    [
      "Class 9 STEM",
      "A cyclist travels 12 km in 40 minutes. Calculate the average speed in km/h and show your unit conversion.",
    ],
    [
      "Class 10 STEM",
      "Solve 3(x − 2) = 18 and check your answer by substitution. Identify a likely error when expanding the brackets.",
    ],
    [
      "Class 11 STEM",
      "For f(x) = x² − 4x + 3, find both roots and describe how you would check them on a graph.",
    ],
    [
      "Class 12 STEM",
      "Differentiate f(x) = 2x³ − 5x. Find the gradient at x = 2 and explain its meaning on the curve.",
    ],
  ],
};
export const januaryQuestions = Object.entries(subjects).flatMap(
  ([school, rows]) =>
    rows.map(([title, prompt], i) => ({
      code: "UP-SCH-" + school + "-" + String(i + 1).padStart(2, "0"),
      title,
      prompt,
    })),
);
export function januaryQuestion(code: string, title: string) {
  return januaryQuestions.find((q) => q.code === code && q.title === title)
    ?.prompt;
}
