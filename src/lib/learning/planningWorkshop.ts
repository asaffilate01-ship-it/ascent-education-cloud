import {programmeSchool} from '../schoolRoutes';
import {academyCatalogue} from '@/academyCatalogue';

// Planning prompts only. The authorised management screen supplies the module title.
// No programme identifiers, dates, names, recordings or assignments are persisted.
const cases:Record<string,[string,string,string]>={
 technology:['A test booking form accepts an empty class code and saves duplicate entries.','An empty code is invalid. Two identical requests should return one booking reference.','Specify input, expected output and a test for a repeated request.'],
 business:['A stationery shop sells 30 kits at PKR 600 each. Materials cost PKR 400 per kit and fixed costs are PKR 4,000.','Contribution is PKR 200 per kit. Twenty kits cover fixed costs.','Compare a discount with an increase in material costs and explain your choice.'],
 finance:['A fictional shop starts with PKR 12,000, buys stock for 3,000 and receives 1,500 in cash.','Closing cash is 10,500. Profit cannot be inferred from these cash movements alone.','Prepare a cash reconciliation and identify the evidence needed to explain a difference. Use paper records only.'],
 health:['A fictional adult asks for a private conversation after missing two appointments.','A missed visit is an observation. Its cause is unknown. Avoid assumptions or a diagnosis.','Write a factual handover separating what was said, what was observed and what needs a supervisor.'],
 travel:['A mock journey arrives at 14:10. The onward service departs at 15:00 and the fictional minimum transfer is 60 minutes.','The 50-minute gap falls short by 10 minutes. A later option still needs availability and fare checks.','Create two itineraries with local times and mark every unconfirmed reservation.'],
 hospitality:['A guest needs a quiet room. Two rooms are clean but only one has been checked by the supervisor.','Clean and released are separate states. Confirm room features and release before making a promise.','Prepare a reception handover including an alternative if the preferred room is unavailable.'],
 aviation:['A fictional departure board shows two different gate numbers for the same flight.','A newer timestamp alone does not validate the source. Record the conflict and ask the authorised supervisor.','Draft a desk exercise identifying the source, discrepancy and point of escalation. No operational decisions.'],
 construction:['A sample wall is 6 m by 3 m with a 2 m² opening. A fictional finish costs PKR 500 per m².','Net area is 16 m². The finish costs PKR 8,000 before waste or labour.','Prepare a measured item with units, exclusions and a second calculation for a changed opening.'],
 creative:['A poster must work in print and as a narrow phone image. The date disappears at the smaller size.','The date and action belong near the title. Remove decorative detail before shrinking essential information.','Sketch two versions, test readability at small size and justify one revision.'],
 beauty:['A mock salon has an unlabelled product and an incomplete consultation record.','A booking is not consent. Pause the simulated service and ask a supervisor to verify both records.','Prepare a consultation checklist using a fictional client and identify two reasons to stop. No practical treatment.'],
 languages:['A class moves from Tuesday morning to Thursday at 14:00. A learner has received only the old invitation.','A useful message names the old time, new time and time zone and asks for confirmation.','Write the update in the target language, then practise a reply that checks one missing detail.'],
 tuition:['A fictional class measures 120 m in 30 seconds and 200 m in 50 seconds.','Both average speeds are 4 m/s. Equal averages do not imply identical movement throughout.','Plot the two measurements, label units and predict distance in 45 seconds at constant speed.']
};
// Each specialist uses an original classroom case. No provider systems or live records.
const trackCases:Record<string,[string,string,string]>={
 'AV-001':['A stand report says 48 bags, the desk list says 47.','The difference is one, but neither list proves the physical count.','Prepare a discrepancy handover with two checks for a supervisor.'],
 'AV-002':['A passenger asks for an item marked unavailable in the cabin brief.','Acknowledge the request and confirm an available alternative.','Write the service dialogue and a factual follow-up note.'],
 'AV-003':['A through fare is 180 units. Two separate tickets cost 80 each plus a 30-unit transfer.','The separate journey costs 190 before disruption costs.','Compare total price and flag the terms to verify.'],
 'AV-004':['Of 50 passengers, ten report delays and six of those report poor updates.','Six of 50 is 12% overall, while six of ten is 60% in the subgroup.','Describe each denominator and propose a service measure.'],
 'AV-005':['A sample service has 96 occupied seats out of 120.','The load factor is 80%. It says nothing by itself about profit.','Estimate the effect of 12 additional bookings and list missing cost data.'],
 'AV-006':['Two suppliers rely on one shared depot.','A second contract does not remove the shared dependency.','Map failure points and compare two proposals for continuity.'],
 'AV-007':['Freight quotes are 450 plus 40 handling or 475 inclusive.','The inclusive option is 15 less if service terms match.','Compare quotes after a change to handling charges.'],
 'AV-008':['One carrier accounts for 72 of 90 fictional shipments.','The 80% concentration is a dependency, not a forecast of disruption.','Write a short risk note with a comparison scenario.'],
 'AV-009':['A sample booking requests assistance but the handover list is blank.','A blank entry does not confirm that help was declined.','Draft a respectful confirmation and escalation dialogue without personal details.'],
 'AV-010':['Two mock shift reports list different equipment identifiers.','Record both identifiers and flag the contradiction. Only authorised personnel can resolve it.','Compare the records on paper and prepare questions for supervised training.'],
 'AV-011':['A fictional quote is in local time and the return journey is the following day.','A date and zone are needed to compare the legs.','Build an annotated itinerary without placing a reservation.'],
 'AV-012':['Five cartons are listed at 12 kg each. The summary reports 65 kg.','The listed items total 60 kg. Record the difference without assuming its cause.','Produce a discrepancy sheet for tutor review.'],
 'AV-013':['An accessible route is missing from a fictional terminal map.','A shorter route may still have steps. Confirm accessibility separately.','Prepare an inclusive passenger information request.'],
 'AV-014':['A mock announcement has a new time but omits the flight reference.','Time alone cannot identify the affected passengers.','Write a concise announcement and a response to a complaint.'],
 'AV-015':['Two sample schedules show different revision numbers.','A revision label alone cannot confirm authorisation.','Make a document comparison for a tutor. Do not prepare a real dispatch release.'],
 'AV-016':['A fictional 25-minute delay affects three onward services.','A connection with 20 minutes of slack now has a five-minute shortfall.','Draw a dependency chart and flag decisions for review.'],
 'AV-017':['A transfer company asks for a guest list when it needs only a vehicle count.','An aggregate count can avoid unnecessary disclosure.','Draft a minimal transfer request using fictional details.'],
 'AV-018':['A quote of 900 units excludes 150 repositioning. A second quote is 1,020 inclusive.','The second is 30 cheaper if the scope matches.','Compare scope, terms and quote validity.'],
 'AV-019':['A fictional manifest lists ten packages but the transfer sheet lists nine.','A quantity mismatch needs verification rather than an assumed loss.','Prepare a reconciliation log and escalation note.'],
 'AV-020':['A mock reservation is present but the ticket field is empty.','A booking reference alone does not prove ticket issue.','Map the separate states and identify the next verification step.'],
 'AV-021':['A model flags six of ten delayed examples and two on-time examples.','Four delayed examples were missed. Two alerts were false positives.','Calculate recall and discuss the effect of an unrepresentative sample.'],
 'AV-022':['A fictional help desk receives a report of a missing screen after an update.','Record expected and actual behaviour separately.','Create regression checks using a mock interface and synthetic roles.'],
 'AV-023':['A rail leg arrives 40 minutes before a sample transfer requiring 55 minutes.','There is a 15-minute shortfall. Separate contracts can carry different terms.','Compare an earlier train with an alternative itinerary.'],
 'AV-024':['A colleague needs a written time change in German.','Der Termin beginnt um 14 Uhr means the appointment starts at 14:00.','Write a polite update with a date and request confirmation.'],
 'AV-025':['A shift handover has four open tasks and two unnamed owners.','A task without a named owner can be missed even when the time is clear.','Prepare a handover template and review a peer example.'],
 'AV-026':['Three fictional reservation displays use different labels for the same fare conditions.','Match fields by definition, not by their position.','Build a vendor-neutral comparison using mock data only.'],
 'AV-027':['A dashboard shows 60 journeys yesterday and 75 today.','The increase is 15 journeys or 25% against the original 60.','Design a chart and describe one misleading filter.'],
 'AV-028':['A synthetic cloud workload runs four hours at three units per hour plus two units of storage.','The mock cost is 14 units before any other charges.','Estimate a shorter run on paper. Do not provision resources.'],
 'AV-029':['Three mock reports describe the same intermittent printer problem.','Separate repeated reports from distinct incidents.','Create a triage record and a test for confirming resolution.']
};

const methods=[
 ['Identify','Define two key terms and underline the evidence for each.','Which statement is an assumption?'],
 ['Compare','Make a two-column comparison and explain one trade-off.','Which difference changes the outcome?'],
 ['Apply','Work through a second example with one changed input.','Which part of the result changes and why?'],
 ['Review','Exchange a draft and record a correction with its reason.','What evidence would you request before signing off?']
];
export function planningWorkshop(programme:string|null,code:string|null,title:string){
 const school=programmeSchool(programme);
 if(!school||!programme?.startsWith('UP-SCH-')||!code?.startsWith(programme+'-')||!title.trim())return null;
 const suffix=code.slice(programme.length+1);
 if(!/^(0[1-9]|1[0-9]|20)$/.test(suffix))return null;
 const index=Number(suffix)-1;
 const aviation=programme.startsWith('UP-SCH-AVIATION-AV-');
 const track=aviation?academyCatalogue.find(c=>programme==='UP-SCH-AVIATION-'+c.code):undefined;
 if(aviation&&!track)return null;
 const topic=track?trackCases[track.code]:cases[school.slug];
 if(!topic)return null;
 const [scenario,example,practice]=topic;
 const [verb,activity,question]=methods[index%4];
 const week=1+Math.floor(index/2);
 const slot=index%2?'Thursday 14:30–16:00':'Tuesday 10:15–11:45';
 return {slot:'Week '+week+' · '+slot+' PKT', title:verb+' · '+title,
  body:[
   'Opening · 10 min — Explain '+title+' in your own words. '+(track?.description??'Give an example and identify one limit.'),
   'Tutor model · 20 min — '+scenario+' '+example,
   'Workshop · 35 min — '+practice+' Connect your answer to '+title+'. '+activity,
   'Peer check · 15 min — Mark the supporting evidence, correct one error and explain what needs tutor confirmation.',
   'Exit task · 10 min — '+question+' Submit an annotated example with one source and one remaining question.'
  ].join('\n\n')};
}
