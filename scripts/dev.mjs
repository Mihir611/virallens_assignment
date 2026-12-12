import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rootDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    ".."
);

const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";

const apps = [
    {
        name: "BACKEND",
        cwd: path.join(rootDir, "backend"),
    },
    {
        name: "FRONTEND",
        cwd: path.join(rootDir, "frontend"),
    },
];

const children = [];
let shuttingDown = false;

function shutdown(exitCode = 0) {
    if (shuttingDown) return;

    shuttingDown = true;
    console.log("\nStopping ViralLens development servers...");

    for (const child of children) {
        if (child.exitCode === null && child.signalCode === null) {
            child.kill("SIGTERM");
        }
    }

    process.exitCode = exitCode;
}

for (const app of apps) {
    const child = spawn(pnpm, ["dev"], {
        cwd: app.cwd,
        stdio: ["inherit", "pipe", "pipe"],
        shell: process.platform === "win32",
        env: process.env,
    });

    children.push(child);

    child.stdout.on("data", (data) => {
        process.stdout.write(`[${app.name}] ${data}`);
    });

    child.stderr.on("data", (data) => {
        process.stderr.write(`[${app.name}] ${data}`);
    });

    child.on("error", (error) => {
        console.error(`[${app.name}] Failed to start:`, error.message);
        shutdown(1);
    });

    child.on("exit", (code) => {
        if (!shuttingDown) {
            console.log(`[${app.name}] Process exited with code ${code}`);
            shutdown(code ?? 1);
        }
    });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

console.log("Starting ViralLens...");
console.log("Backend:  http://localhost:4000");
console.log("Frontend: http://localhost:3000");