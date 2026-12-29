// Interactive language-lab content. Audio is spoken by the device voice, so drills work offline once loaded.
export type LabLanguage = 'en' | 'de' | 'fr' | 'it' | 'es';
export interface LanguageInfo { id: LabLanguage; label: string; voice: string; aiName: string }
export const LAB_LANGUAGES: LanguageInfo[] = [
  { id: 'en', label: 'English', voice: 'en-GB', aiName: 'English' },
  { id: 'de', label: 'German', voice: 'de-DE', aiName: 'German' },
  { id: 'fr', label: 'French', voice: 'fr-FR', aiName: 'French' },
  { id: 'it', label: 'Italian', voice: 'it-IT', aiName: 'Italian' },
  { id: 'es', label: 'Spanish', voice: 'es-ES', aiName: 'Spanish' },
];
export interface DrillSentence { id: string; language: LabLanguage; topic: string; level: 'A2' | 'B1' | 'B2' | 'C1'; text: string; translation?: string }
export interface SpeakingPrompt { id: string; language: LabLanguage; part: string; prompt: string; prepSeconds: number; speakSeconds: number }
export interface ConversationScenario { id: string; title: string; scenario: string; opener: Record<LabLanguage, string> }

export const DRILL_SENTENCES: DrillSentence[] = [
  { id: 'fr-appointment-1', language: 'fr', topic: 'Everyday appointments', level: 'A2', text: "Bonjour, je voudrais prendre rendez-vous." },
  { id: 'it-appointment-1', language: 'it', topic: 'Everyday appointments', level: 'A2', text: "Buongiorno, vorrei prendere un appuntamento." },
  { id: 'es-appointment-1', language: 'es', topic: 'Everyday appointments', level: 'A2', text: "Buenos días, quisiera pedir una cita." },
  { id: 'en-intro-1', language: 'en', topic: 'Introductions', level: 'A2', text: 'My name is Sana and I am from Rawalpindi.' },
  { id: 'en-intro-2', language: 'en', topic: 'Introductions', level: 'A2', text: 'I have two brothers and one sister.' },
  { id: 'en-study-1', language: 'en', topic: 'Study', level: 'B1', text: 'I would like to study computer science at university next year.' },
  { id: 'en-study-2', language: 'en', topic: 'Study', level: 'B1', text: 'The library opens at nine o’clock and closes at eight in the evening.' },
  { id: 'en-study-3', language: 'en', topic: 'Study', level: 'B2', text: 'Could you explain the assessment criteria for this assignment, please?' },
  { id: 'en-travel-1', language: 'en', topic: 'Travel', level: 'B1', text: 'Excuse me, which platform does the train to Manchester leave from?' },
  { id: 'en-travel-2', language: 'en', topic: 'Travel', level: 'B2', text: 'I booked a single room with breakfast for three nights.' },
  { id: 'en-work-1', language: 'en', topic: 'Work', level: 'B2', text: 'I am confident working in a team and meeting tight deadlines.' },
  { id: 'en-work-2', language: 'en', topic: 'Work', level: 'C1', text: 'Although the project was challenging, it significantly improved my problem-solving skills.' },
  { id: 'en-health-1', language: 'en', topic: 'Everyday life', level: 'B1', text: 'I would like to register with a local doctor, please.' },
  { id: 'en-sounds-1', language: 'en', topic: 'Pronunciation: th', level: 'B1', text: 'Three thousand thinkers thought through the theory.' },
  { id: 'en-sounds-2', language: 'en', topic: 'Pronunciation: v and w', level: 'B1', text: 'We visited a very wide valley in the west.' },
  { id: 'de-intro-1', language: 'de', topic: 'Vorstellung', level: 'A2', text: 'Ich heiße Ali und komme aus Pakistan.', translation: 'My name is Ali and I come from Pakistan.' },
  { id: 'de-intro-2', language: 'de', topic: 'Vorstellung', level: 'A2', text: 'Ich lerne seit sechs Monaten Deutsch.', translation: 'I have been learning German for six months.' },
  { id: 'de-study-1', language: 'de', topic: 'Studium', level: 'B1', text: 'Ich möchte an einer Universität in Berlin Informatik studieren.', translation: 'I would like to study computer science at a university in Berlin.' },
  { id: 'de-study-2', language: 'de', topic: 'Studium', level: 'B1', text: 'Wann beginnt das Wintersemester?', translation: 'When does the winter semester start?' },
  { id: 'de-travel-1', language: 'de', topic: 'Reisen', level: 'A2', text: 'Entschuldigung, wo ist der Bahnhof?', translation: 'Excuse me, where is the station?' },
  { id: 'de-work-1', language: 'de', topic: 'Arbeit', level: 'B1', text: 'Ich arbeite gern im Team und bin sehr zuverlässig.', translation: 'I like working in a team and I am very reliable.' },
  {"id": "en-campus-1", "language": "en", "topic": "At the station", "level": "A2", "text": "Which platform does the train leave from?"},
  {"id": "en-campus-2", "language": "en", "topic": "After class", "level": "A2", "text": "Could I borrow your notes after class?"},
  {"id": "en-campus-3", "language": "en", "topic": "A change of plan", "level": "B1", "text": "I missed the bus, so I decided to walk to the library."},
  {"id": "de-campus-1", "language": "de", "topic": "At the station", "level": "A2", "text": "Von welchem Gleis fährt der Zug ab?"},
  {"id": "de-campus-2", "language": "de", "topic": "After class", "level": "A2", "text": "Kann ich mir deine Notizen nach dem Unterricht ausleihen?"},
  {"id": "de-campus-3", "language": "de", "topic": "A change of plan", "level": "B1", "text": "Ich habe den Bus verpasst und bin deshalb zu Fuß zur Bibliothek gegangen."},
  {"id": "fr-campus-1", "language": "fr", "topic": "At the station", "level": "A2", "text": "De quel quai part le train ?"},
  {"id": "fr-campus-2", "language": "fr", "topic": "After class", "level": "A2", "text": "Est-ce que je peux emprunter tes notes après le cours ?"},
  {"id": "fr-campus-3", "language": "fr", "topic": "A change of plan", "level": "B1", "text": "Comme j’ai raté le bus, j’ai décidé de marcher jusqu’à la bibliothèque."},
  {"id": "es-campus-1", "language": "es", "topic": "At the station", "level": "A2", "text": "¿De qué andén sale el tren?"},
  {"id": "es-campus-2", "language": "es", "topic": "After class", "level": "A2", "text": "¿Me puedes prestar tus apuntes después de clase?"},
  {"id": "es-campus-3", "language": "es", "topic": "A change of plan", "level": "B1", "text": "Como perdí el autobús, decidí ir andando a la biblioteca."},
  {"id": "it-campus-1", "language": "it", "topic": "At the station", "level": "A2", "text": "Da quale binario parte il treno?"},
  {"id": "it-campus-2", "language": "it", "topic": "After class", "level": "A2", "text": "Mi puoi prestare i tuoi appunti dopo la lezione?"},
  {"id": "it-campus-3", "language": "it", "topic": "A change of plan", "level": "B1", "text": "Ho perso l’autobus, quindi ho deciso di andare a piedi in biblioteca."},
  {"id": "en-ielts-class-2", "language": "en", "topic": "IELTS class 2", "level": "B2", "text": "The pottery room is available on Thursday and members pay twenty pounds."},
  {"id": "en-ielts-class-7", "language": "en", "topic": "IELTS class 7", "level": "B2", "text": "Walk to the fountain, turn right and pass the ticket desk."},
  {"id": "en-ielts-class-11", "language": "en", "topic": "IELTS class 11", "level": "B2", "text": "Customers will join the pilot, but the final sample must be traders."},
  {"id": "en-ielts-class-15", "language": "en", "topic": "IELTS class 15", "level": "B2", "text": "Growth increased only on plots with deep soil."},
  {"id": "en-ielts-class-19", "language": "en", "topic": "IELTS class 19", "level": "B2", "text": "The final bill was five thousand four hundred pounds, excluding insurance."},
  {"id": "en-ielts-class-22", "language": "en", "topic": "IELTS class 22", "level": "B2", "text": "The demonstration has moved from the basement to the attic because of flooding."},
];

export const SPEAKING_PROMPTS: SpeakingPrompt[] = [
  { id: 'fr-intro-a2', language: 'fr', part: 'A2 speaking practice', prompt: "Présentez-vous et expliquez pourquoi vous apprenez le français.", prepSeconds: 20, speakSeconds: 60 },
  { id: 'it-intro-a2', language: 'it', part: 'A2 speaking practice', prompt: "Presentati e spiega perché studi italiano.", prepSeconds: 20, speakSeconds: 60 },
  { id: 'es-intro-a2', language: 'es', part: 'A2 speaking practice', prompt: "Preséntate y explica por qué estudias español.", prepSeconds: 20, speakSeconds: 60 },
  { id: 'en-p1-home', language: 'en', part: 'IELTS Part 1', prompt: 'Describe your hometown. What do you like most about it?', prepSeconds: 10, speakSeconds: 45 },
  { id: 'en-p1-study', language: 'en', part: 'IELTS Part 1', prompt: 'What are you studying at the moment, and why did you choose it?', prepSeconds: 10, speakSeconds: 45 },
  { id: 'en-p2-person', language: 'en', part: 'IELTS Part 2', prompt: 'Describe a teacher who has influenced you. You should say who they were, what they taught you, how they taught, and explain why they influenced you.', prepSeconds: 60, speakSeconds: 120 },
  { id: 'en-p2-place', language: 'en', part: 'IELTS Part 2', prompt: 'Describe a place in Pakistan you would recommend to a visitor. Say where it is, what people can do there, when is the best time to go, and why you recommend it.', prepSeconds: 60, speakSeconds: 120 },
  { id: 'en-p3-tech', language: 'en', part: 'IELTS Part 3', prompt: 'Do you think online learning will replace classrooms in the future? Why or why not?', prepSeconds: 15, speakSeconds: 90 },
  { id: 'en-job', language: 'en', part: 'Job interview', prompt: 'Tell me about yourself and why you would be a good fit for an office assistant role.', prepSeconds: 20, speakSeconds: 75 },
  { id: 'de-a2-self', language: 'de', part: 'Goethe A2 Sprechen', prompt: 'Stellen Sie sich vor: Name, Alter, Wohnort, Familie, Hobbys und warum Sie Deutsch lernen.', prepSeconds: 20, speakSeconds: 60 },
  { id: 'de-b1-plan', language: 'de', part: 'Goethe B1 Sprechen', prompt: 'Erzählen Sie über Ihre Pläne für die Zukunft. Wo möchten Sie studieren oder arbeiten und warum?', prepSeconds: 30, speakSeconds: 90 },
  {"id": "en-journey-b1", "language": "en", "part": "B1 · A change of plan", "prompt": "Describe a journey that did not go to plan. What happened and what did you learn?", "prepSeconds": 30, "speakSeconds": 90},
  {"id": "de-journey-b1", "language": "de", "part": "B1 · A change of plan", "prompt": "Erzählen Sie von einer Reise, bei der etwas schiefging. Wie haben Sie das Problem gelöst?", "prepSeconds": 30, "speakSeconds": 90},
  {"id": "fr-journey-b1", "language": "fr", "part": "B1 · A change of plan", "prompt": "Racontez un voyage qui ne s’est pas passé comme prévu. Comment avez-vous résolu le problème ?", "prepSeconds": 30, "speakSeconds": 90},
  {"id": "es-journey-b1", "language": "es", "part": "B1 · A change of plan", "prompt": "Describe un viaje que no salió como esperabas. ¿Cómo resolviste el problema?", "prepSeconds": 30, "speakSeconds": 90},
  {"id": "it-journey-b1", "language": "it", "part": "B1 · A change of plan", "prompt": "Racconta un viaggio che non è andato come previsto. Come hai risolto il problema?", "prepSeconds": 30, "speakSeconds": 90},
  {"id": "en-ielts-class-1", "language": "en", "part": "IELTS class 1", "prompt": "Where do you usually study? Give a reason and a specific example.", "prepSeconds": 10, "speakSeconds": 45},
  {"id": "en-ielts-class-6", "language": "en", "part": "IELTS class 6", "prompt": "Correct a listener who heard Thursday. Say that you booked the small room for Friday.", "prepSeconds": 10, "speakSeconds": 45},
  {"id": "en-ielts-class-10", "language": "en", "part": "IELTS class 10", "prompt": "Describe a skill you learned from another person. Explain who helped you, where you practised, what went wrong and why you remember the lesson.", "prepSeconds": 60, "speakSeconds": 120},
  {"id": "en-ielts-class-14", "language": "en", "part": "IELTS class 14", "prompt": "Should employers pay for all staff training? Consider a qualification that staff can use elsewhere.", "prepSeconds": 10, "speakSeconds": 45},
  {"id": "en-ielts-class-18", "language": "en", "part": "IELTS class 18", "prompt": "Is convenience always worth paying for? Compare delivery in a city with delivery in a remote village.", "prepSeconds": 10, "speakSeconds": 45},
  {"id": "en-ielts-class-24", "language": "en", "part": "IELTS class 24", "prompt": "Describe a place where you concentrated well. Include its location, features, the task and why it worked.", "prepSeconds": 60, "speakSeconds": 120},
];

export const CONVERSATIONS: ConversationScenario[] = [
  { id: 'admissions', title: 'University admissions interview', scenario: 'You are an admissions tutor interviewing an applicant from Pakistan for a business or computing degree. Ask about motivation, study plans and goals.',
    opener: { en: 'Hello and welcome. Could you tell me why you would like to study on this course?', de: 'Guten Tag und willkommen. Warum möchten Sie diesen Studiengang studieren?', fr: "Bonjour, pourquoi souhaitez-vous suivre cette formation ?", it: "Buongiorno, perché desideri frequentare questo corso?", es: "Hola, ¿por qué quieres estudiar este curso?" } },
  { id: 'job', title: 'Job interview', scenario: 'You are a friendly manager interviewing the learner for an entry-level office or customer-service job.',
    opener: { en: 'Thanks for coming in today. Can you start by telling me a little about yourself?', de: 'Danke, dass Sie gekommen sind. Erzählen Sie bitte etwas über sich.', fr: "Merci de votre visite. Parlez-moi un peu de vous.", it: "Grazie di essere qui. Parlami un po’ di te.", es: "Gracias por venir. Háblame un poco de ti." } },
  { id: 'arrival', title: 'Arriving in a new city', scenario: 'You work at an international student help desk and help a newly arrived student find accommodation, transport and a bank.',
    opener: { en: 'Hi there! Welcome to the student help desk. How can I help you today?', de: 'Hallo! Willkommen beim Studierendenservice. Wie kann ich Ihnen helfen?', fr: "Bonjour, comment puis-je vous aider ?", it: "Buongiorno, come posso aiutarti?", es: "Hola, ¿en qué puedo ayudarte?" } },
  { id: 'cafe', title: 'At the café', scenario: 'You are a café server taking an order and making small talk.',
    opener: { en: 'Good morning! What can I get for you today?', de: 'Guten Morgen! Was darf es sein?', fr: "Bonjour, que souhaitez-vous commander ?", it: "Buongiorno, cosa desideri ordinare?", es: "Buenos días, ¿qué desea pedir?" } },
];

export const sentenceById = (id?: string | null) => DRILL_SENTENCES.find(s => s.id === id);
export const promptById = (id?: string | null) => SPEAKING_PROMPTS.find(p => p.id === id);
