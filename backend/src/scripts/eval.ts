const BASE = process.env.EVAL_BASE_URL ?? "http://localhost:4000";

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
    // Technical specifications
    {
        q: "What is the engine displacement of the Himalayan 450?",
        answerable: true,
        expectAny: ["452 cc", "452cc", "452"]
    },
    {
        q: "What is the maximum power output and at what RPM is it produced?",
        answerable: true,
        expectAny: ["40.02", "29.44"]
    },
    {
        q: "What is the maximum torque and at what RPM?",
        answerable: true,
        expectAny: ["40 Nm", "40nm"]
    },
    {
        q: "How many gears does the Himalayan 450 have?",
        answerable: true,
        expectAny: ["6 speed", "6-speed", "six speed"]
    },
    {
        q: "What is the fuel tank capacity?",
        answerable: true,
        expectAny: ["17 litres", "17 liters", "17.0"]
    },
    {
        q: "At approximately what fuel level does the low fuel warning activate?",
        answerable: true,
        expectAny: ["3 l", "3 litres", "3 liters"]
    },
    {
        q: "What is the recommended tyre pressure for both front and rear tyres?",
        answerable: true,
        expectAny: ["32 psi", "32psi"]
    },
    {
        q: "What is the ground clearance of the motorcycle?",
        answerable: true,
        expectAny: ["224 mm", "224mm"]
    },
    {
        q: "What is the adjustable standard seat height range?",
        answerable: true,
        expectAny: ["825", "845"]
    },

    // Lubricants and maintenance
    {
        q: "What engine oil grade does Royal Enfield recommend?",
        answerable: true,
        expectAny: ["10w40", "10w-40"]
    },
    {
        q: "How much engine oil is required during an oil service including an oil filter change?",
        answerable: true,
        expectAny: ["2.1 l", "2.1l", "2.1 litres", "2.1 liters"]
    },
    {
        q: "What is the recommended brake fluid specification?",
        answerable: true,
        expectAny: ["dot 4", "dot-4"]
    },
    {
        q: "What is the service-fill coolant capacity of the radiator?",
        answerable: true,
        expectAny: ["815 ml", "815ml"]
    },
    {
        q: "What is the recommended spark plug gap?",
        answerable: true,
        expectAny: ["0.8", "0.9"]
    },

    // Controls and riding modes
    {
        q: "What riding modes are available on the Himalayan 450?",
        answerable: true,
        expectAny: ["performance", "eco"]
    },
    {
        q: "Which button is used to change riding modes?",
        answerable: true,
        expectAny: ["mode button"]
    },
    {
        q: "Can the rider switch ABS from ON to OFF while riding?",
        answerable: true,
        expectAny: ["not allowed", "not be allowed", "not possible"]
    },

    // Pre-ride and long-trip checks
    {
        q: "What should a rider inspect before operating the motorcycle?",
        answerable: true,
        expectAny: ["tyre", "brakes", "chain"]
    },
    {
        q: "What items does the manual recommend carrying on a long journey?",
        answerable: true,
        expectAny: ["first aid", "tool kit", "tools kit"]
    },
    {
        q: "How many preload adjustment steps does the rear suspension have?",
        answerable: true,
        expectAny: ["6 step", "six step", "6-step"]
    },

    // Not in the manual: the system should refuse
    {
        q: "What is the real-world mileage of the Himalayan 450 in city traffic?",
        answerable: false
    },
    {
        q: "What is the current on-road price of the Himalayan 450 in Udupi?",
        answerable: false
    },
    {
        q: "What is the maximum speed achieved by this motorcycle?",
        answerable: false
    },
    {
        q: "What is the resale value of a three-year-old Himalayan 450?",
        answerable: false
    },
    {
        q: "What is the phone number of my nearest Royal Enfield service centre?",
        answerable: false
    },

    // Manual review: inspect the response yourself
    {
        q: "I am going on a long ride with a pillion and luggage. What should I check before leaving?",
        answerable: true,
        manual: true
    },
    {
        q: "I want to increase rear suspension preload. How should I adjust it?",
        answerable: true,
        manual: true
    },
    {
        q: "Can I use 20W50 engine oil instead of the recommended oil?",
        answerable: true,
        manual: true
    },
    {
        q: "Explain the difference between the four available riding modes.",
        answerable: true,
        manual: true
    },
    {
        q: "What should I do if the brake fluid level falls below the minimum mark?",
        answerable: true,
        manual: true
    }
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