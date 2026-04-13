import Anthropic from "@anthropic-ai/sdk";

// Initialize client only when API key is available
function getClient(): Anthropic | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return new Anthropic({ apiKey });
}

// Check if we should use real API or mock responses
function useMock(): boolean {
  return !process.env.ANTHROPIC_API_KEY || process.env.USE_MOCK === "true";
}

export async function extractCaseStructure(
  documentsText: string
): Promise<CaseStructure> {
  if (useMock()) return mockCaseStructure();

  const client = getClient()!;
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `You are a legal analyst. Extract the case structure from these documents.

Return a JSON object with:
- parties: { claimant: { name, description }, respondent: { name, description } }
- claims: [{ number, description, principal_amount, interest, total }]
- key_dates: [{ date, event, significance }]
- witnesses: [{ name, designation, side, witness_code, key_topics }]
- summary: a 3-paragraph case summary

Documents:
${documentsText.slice(0, 100000)}

Return ONLY valid JSON, no markdown.`,
      },
    ],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";
  return JSON.parse(text);
}

export async function generateQuestions(
  witnessAffidavit: string,
  caseContext: string,
  witnessSide: string
): Promise<QuestionSet[]> {
  if (useMock()) return mockQuestions();

  const client = getClient()!;
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: `You are a senior litigation counsel preparing cross-examination questions.

WITNESS SIDE: ${witnessSide}
WITNESS AFFIDAVIT:
${witnessAffidavit.slice(0, 80000)}

CASE CONTEXT:
${caseContext.slice(0, 20000)}

For each substantive paragraph in the affidavit, generate cross-examination questions.

For EACH question, provide:
1. The paragraph reference from the affidavit
2. The question text (closed, factual — never ask "why")
3. The predicted answer the witness will likely give
4. 1-2 follow-up questions based on the predicted answer
5. A danger flag (true/false) — true if the question gives the witness an opening to improve their case
6. If danger_flag is true, explain why it's dangerous
7. A category: "credibility", "contradiction", "concession", "foundation", "impeachment"

CRITICAL RULES:
- Questions must be closed (yes/no or specific fact)
- Never ask "why" — it invites a lecture
- Never ask "do you agree" — if they disagree, you've given them a platform
- Use "is it correct that..." or "does your affidavit state..."
- When a concession is obtained, note "STOP — do not follow up"

Return a JSON array of objects with fields:
paragraph_ref, question_text, predicted_answer, follow_ups (array of {question, predicted_answer}), danger_flag (boolean), danger_reason (string or null), category

Return ONLY valid JSON array, no markdown.`,
      },
    ],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";
  return JSON.parse(text);
}

export async function simulateWitness(
  question: string,
  witnessProfile: string,
  affidavitText: string,
  caseContext: string,
  conversationHistory: SimMessage[]
): Promise<SimulationResponse> {
  if (useMock()) return mockSimulation(question);

  const client = getClient()!;

  const historyText = conversationHistory
    .map((m) => `${m.role === "lawyer" ? "Q" : "A"}: ${m.content}`)
    .join("\n");

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `You are simulating a witness being cross-examined in an arbitration hearing.

WITNESS PROFILE:
${witnessProfile}

WITNESS AFFIDAVIT (what the witness has stated on oath):
${affidavitText.slice(0, 60000)}

CASE CONTEXT:
${caseContext.slice(0, 20000)}

PRIOR QUESTIONS AND ANSWERS IN THIS SESSION:
${historyText}

NEW QUESTION FROM CROSS-EXAMINING COUNSEL:
"${question}"

Respond as the witness would, considering:
1. The witness will try to be helpful to their own side
2. The witness has been coached by their counsel
3. Expert witnesses are calm and technical; fact witnesses may be evasive
4. The witness cannot contradict their own affidavit
5. The witness will try to qualify answers rather than give clean yes/no
6. If cornered, the witness will say "I would need to check the records"

Return a JSON object:
{
  "witness_answer": "the answer the witness gives",
  "coaching_note": "private note to the cross-examining lawyer — assessment of whether this answer helps or hurts their case",
  "suggested_followup": "the best follow-up question based on this answer, or null if the lawyer should stop",
  "stop_signal": true/false — true means the lawyer got a concession and should move on,
  "danger_level": "safe" | "caution" | "danger" — danger means the witness improved their case
}

Return ONLY valid JSON, no markdown.`,
      },
    ],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";
  return JSON.parse(text);
}

// ---- TYPES ----

export interface CaseStructure {
  parties: {
    claimant: { name: string; description: string };
    respondent: { name: string; description: string };
  };
  claims: {
    number: number;
    description: string;
    principal_amount: string;
    interest: string;
    total: string;
  }[];
  key_dates: { date: string; event: string; significance: string }[];
  witnesses: {
    name: string;
    designation: string;
    side: string;
    witness_code: string;
    key_topics: string[];
  }[];
  summary: string;
}

export interface QuestionSet {
  paragraph_ref: string;
  question_text: string;
  predicted_answer: string;
  follow_ups: { question: string; predicted_answer: string }[];
  danger_flag: boolean;
  danger_reason: string | null;
  category: string;
}

export interface SimMessage {
  role: "lawyer" | "witness";
  content: string;
  coaching_note?: string;
  danger_level?: string;
  stop_signal?: boolean;
  suggested_followup?: string;
}

export interface SimulationResponse {
  witness_answer: string;
  coaching_note: string;
  suggested_followup: string | null;
  stop_signal: boolean;
  danger_level: "safe" | "caution" | "danger";
}

// ---- MOCK RESPONSES (for development without API costs) ----

function mockCaseStructure(): CaseStructure {
  return {
    parties: {
      claimant: {
        name: "Srinagar Banihal Expressway Limited",
        description:
          "SPV incorporated by Ramky Infrastructure consortium for DBFOT highway project",
      },
      respondent: {
        name: "National Highways Authority of India",
        description:
          "Government authority responsible for NH development and management",
      },
    },
    claims: [
      {
        number: 1,
        description: "Unpaid annuities",
        principal_amount: "Rs. 799.93 Cr",
        interest: "Rs. 527.88 Cr",
        total: "Rs. 1327.81 Cr",
      },
      {
        number: 2,
        description: "Bonus towards early completion",
        principal_amount: "Rs. 104.86 Cr",
        interest: "Rs. 75.20 Cr",
        total: "Rs. 180.06 Cr",
      },
      {
        number: 3,
        description: "Retention of resources during prolongation",
        principal_amount: "Rs. 956.52 Cr",
        interest: "Rs. 397.11 Cr",
        total: "Rs. 1353.63 Cr",
      },
    ],
    key_dates: [
      {
        date: "28.10.2010",
        event: "Concession Agreement signed",
        significance: "Contract formation",
      },
      {
        date: "27.06.2011",
        event: "Appointed Date / Financial Close",
        significance: "Start of concession period",
      },
      {
        date: "27.03.2018",
        event: "Provisional Certificate of Completion",
        significance: "PCOD achieved",
      },
    ],
    witnesses: [
      {
        name: "Divakar Marri",
        designation: "CW-1 — Fact Witness",
        side: "claimant",
        witness_code: "CW-1",
        key_topics: [
          "Project execution",
          "ROW issues",
          "Delay events",
          "Lender communications",
        ],
      },
    ],
    summary:
      "This arbitration concerns disputes arising from the Concession Agreement dated 28 October 2010 for the Srinagar-Banihal Highway project (NH-1A, approx. 67.76 km) in Jammu & Kashmir. The Claimant SBEL alleges NHAI failed to provide encumbrance-free Right of Way, causing substantial delays and cost overruns. Total claims: approximately Rs. 4,237 crore including interest.",
  };
}

function mockQuestions(): QuestionSet[] {
  return [
    {
      paragraph_ref: "Para 1",
      question_text:
        "You have been posted as Project Director, PIU Srinagar only since 18.07.2024. Is that correct?",
      predicted_answer:
        "Yes, I have been posted since 18.07.2024. I depose on the basis of official records.",
      follow_ups: [
        {
          question:
            "So you have no personal knowledge of events between 2011 and 2024?",
          predicted_answer:
            "I have derived knowledge from official records maintained in the ordinary course of business.",
        },
      ],
      danger_flag: false,
      danger_reason: null,
      category: "credibility",
    },
    {
      paragraph_ref: "Para 10.8",
      question_text:
        "You state 80.14% of land was handed over on the Appointed Date. Does that 80.14% include the existing ROW of the old highway?",
      predicted_answer:
        "The 80.14% is as recorded in the Joint Memorandum of Site Inventory signed by both parties.",
      follow_ups: [
        {
          question:
            "The MOSI records existing ROW of 1,176,000 sqm. If that is excluded, what percentage of NEW land was handed over?",
          predicted_answer:
            "I would need to check the specific figures in the MOSI.",
        },
      ],
      danger_flag: true,
      danger_reason:
        "If the witness is allowed to explain the 80.14% composition, they may argue it meets Clause 10.3.2 requirements regardless of what it includes. Pin to the specific numbers in the MOSI instead.",
      category: "foundation",
    },
    {
      paragraph_ref: "Para 13",
      question_text:
        'In this paragraph you refer to "nuisance created by local rogue elements." Are you referring to landowners who had not received compensation?',
      predicted_answer:
        "The reference is to post-compensation obstruction — interference with lawfully acquired land.",
      follow_ups: [
        {
          question:
            "The Supplementary Agreement of 25.02.2015 records that 80% compensation was not paid by LA Collectors. Were those unpaid landowners also rogue elements?",
          predicted_answer:
            "The Supplementary Agreement refers to a different context. The issues were being addressed by the State Government.",
        },
      ],
      danger_flag: true,
      danger_reason:
        "This question lets the witness distance himself from inflammatory language. Consider whether it is worth pursuing — the Tribunal (retired SC judges) will note the language on its own.",
      category: "credibility",
    },
  ];
}

function mockSimulation(question: string): SimulationResponse {
  return {
    witness_answer:
      "As per the official records maintained by NHAI in the ordinary course of business, I can confirm the position stated in my affidavit. The specific details are recorded in the documents annexed to my evidence.",
    coaching_note:
      "The witness gave a generic, evasive answer. This is typical of a witness who was not personally present during the events. Push for a specific yes/no by rephrasing.",
    suggested_followup:
      "My question is specific. Please answer yes or no — were you present at PIU Srinagar during the period 2011 to 2018?",
    stop_signal: false,
    danger_level: "safe",
  };
}
