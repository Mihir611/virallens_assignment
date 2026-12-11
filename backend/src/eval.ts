const BASE = process.env.EVAL_BASE_URL ?? "http://localhost:4000";

// async function getToken(): Promise<string> {
//     const email = process.env.EVAL_EMAIL;
//     const password = process.env.EVAL_PASSWORD;
//     if (email && password) {
//         const res = await fetch(`${BASE}/api/auth/login`, {
//             method: "POST",
//             headers: { "Content-Type": "application/json" },
//             body: JSON.stringify({ email, password }),
//         });
//         if (!res.ok) throw new Error(`Login failed (${res.status})`);
//         const data = (await res.json()) as { data: { token: string } };
//         console.log("Using a fresh login token");
//         return data.data.token;
//     }

//     if (process.env.EVAL_TOKEN) {
//         console.log("Using EVAL_TOKEN");
//         return process.env.EVAL_TOKEN.replace(/^Bearer\s+/i, "").replace(/\s+/g, "");
//     }

//     throw new Error("Set EVAL_EMAIL and EVAL_PASSWORD, or EVAL_TOKEN");
// }

const TOKEN = process.env.EVAL_TOKEN;
if (!TOKEN) throw new Error("Set EVAL_TOKEN to a login token");

interface Case {
    q: string;
    answerable: boolean;
    expectAny?: string[]; // any one of these must appear in the answer
    page?: number;        // a citation must point at this page
    manual?: boolean;     // print the answer, don't score it
}

const cases: Case[] = [
    // Plain lookups
    { q: "Which company did he work for from 01/2025 to 03/2026?", answerable: true, expectAny: ["blackwater"], page: 1 },
    { q: "How many users did the Education Management Dashboard serve?", answerable: true, expectAny: ["2k", "2,000", "2000"], page: 1 },
    { q: "What did he build for WhatsApp users at Iotracx?", answerable: true, expectAny: ["flocco"], page: 1 },
    { q: "How big was the team he led at Iotracx?", answerable: true, expectAny: ["10"], page: 1 },
    { q: "How many vehicles did the Vehicle Wizard dashboard manage?", answerable: true, expectAny: ["20,000", "20000"], page: 1 },
    { q: "How many years of experience does he have?", answerable: true, expectAny: ["4.5"], page: 1 },
    { q: "Which database does the IPFS Pinning Service use?", answerable: true, expectAny: ["sqlite"], page: 2 },
    { q: "How does Motonomaad avoid paid map APIs?", answerable: true, expectAny: ["pmtiles", "protomaps"], page: 2 },
    { q: "Where did he do his Masters?", answerable: true, expectAny: ["manipal"], page: 2 },
    { q: "Which security tools did he use in his cyber security course?", answerable: true, expectAny: ["burp"], page: 2 },
    { q: "Which projects use a Cloudflare Tunnel?", answerable: true, expectAny: ["ipfs"], page: 2 },
    // Layout stress: labels are detached from names in the extracted text
    { q: "What is his skill level in Backend & API?", answerable: true, expectAny: ["competent"], page: 1 },
    { q: "How well does he speak Tulu?", answerable: true, expectAny: ["proficient"], page: 2 },
    // Not in the document: must be refused
    { q: "What is his expected salary?", answerable: false },
    { q: "What was his GPA at Manipal?", answerable: false },
    { q: "What is his date of birth?", answerable: false },
    { q: "What is the capital of France?", answerable: false },
    // Judgement calls: read these yourself
    { q: "How long was the Hexagon internship?", answerable: true, manual: true },       // dates are 12/2021 - 04/2021: should be flagged
    { q: "Where does he currently work?", answerable: true, manual: true },              // not stated; last role ended 03/2026
    { q: "Does he have an AWS certification?", answerable: true, manual: true },         // AWS is a skill, no certification listed
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let scored = 0;
let passed = 0;

for (const c of cases) {
    const res = await fetch(`${BASE}/api/chat`, {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ question: c.q }),
    });

    if (!res.ok) {
        const body = await res.text();
        console.log(`ERROR ${res.status}  ${c.q}\n        ${body.slice(0, 160)}`);
        await sleep(4500);
        continue;
    }

    const data = (await res.json()) as {
        found: boolean;
        answer: string;
        citations: { pageNumber: number; score?: number }[];
    };

    if (c.manual) {
        console.log(`MANUAL  ${c.q}\n        found=${data.found}  ${data.answer.replace(/\s+/g, " ").slice(0, 220)}`);
    } else {
        scored++;
        const answer = data.answer.toLowerCase();
        const ok = c.answerable
            ? data.found &&
            (c.expectAny ?? []).some((e) => answer.includes(e.toLowerCase())) &&
            (c.page === undefined || data.citations.some((x) => x.pageNumber === c.page))
            : !data.found;
        if (ok) passed++;
        console.log(`${ok ? "PASS" : "FAIL"}    ${c.q}${ok ? "" : `\n        found=${data.found}  ${data.answer.replace(/\s+/g, " ").slice(0, 160)}`}`);
    }

    await sleep(4500); // stays under the 15 requests per minute chat limiter
}

console.log(`\n${passed}/${scored} passed`);