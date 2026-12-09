/** Internal research only. Never import into public course offers or enrolment flows. */
export const QS_AWARD_RESEARCH=[
 {id:'seg-l4',body:'SEG Awards',title:'Level 4 Diploma in Quantity Surveying',code:'610/2941/5',credits:120,market:'International delivery permission to confirm',url:'https://skillsandeducationgroupawards.co.uk/qualification/level-4-diploma-in-quantity-surveying/',action:'Confirm recognition of the Pakistan centre and exact qualification approval before advertising.'},
 {id:'seg-l5',body:'SEG Awards',title:'Level 5 Diploma in Quantity Surveying',code:'610/2942/7',credits:120,market:'International delivery permission to confirm',url:'https://skillsandeducationgroupawards.co.uk/qualification/level-5-diploma-in-quantity-surveying/',action:'Confirm Level 4 progression/entry requirements, assessment geography and qualification approval.'},
 {id:'pearson-int-l4',body:'Pearson',title:'Level 4 HNC in Quantity Surveying (2023)',code:'610/0938/6',credits:120,market:'Wales, Northern Ireland and international',url:'https://qualifications.pearson.com/en/qualifications/btec-higher-nationals/quantity-surveying-2023-rqf.html',action:'Confirm Pakistan site, programme approval and delivery modes in writing.'},
 {id:'pearson-int-l5',body:'Pearson',title:'Level 5 HND in Quantity Surveying (2023)',code:'610/0939/8',credits:240,market:'Wales, Northern Ireland and international',url:'https://qualifications.pearson.com/en/qualifications/btec-higher-nationals/quantity-surveying-2023-rqf.html',action:'Confirm the approved international HND route, credit progression and assessment arrangements.'}
] as const;
export const QS_ENGLAND_COMPARATORS=[
 {title:'Pearson HNC Quantity Surveying for England',code:'603/7861/X',credits:120},
 {title:'Pearson HND Quantity Surveying for England',code:'603/7863/3',credits:240}
] as const;
export const QS_APPROVAL_ACTIONS=[
 'Verify exact current qualification specification, registration availability and geographic permission.',
 'Obtain written centre and qualification approval; separately approve distance-learning and assessment sites.',
 'Verify tutors, assessors and IQA against actual awarding-body requirements.',
 'Agree licensed materials, Pakistan contract context, supervised practical work and assessment evidence.',
 'Confirm fees in PKR, progression and credential wording; do not advertise an award until permission exists.',
 'Obtain separate programme, timetable and publication approval before taking regulated enrolments.'
] as const;
