import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import process from "node:process";

// Detect if tsx loader is already active in the current Node process
const isTsxLoaded = Boolean(
  process.env.TSX_TSCONFIG_PATH ||
  process.execArgv.some((a) => a.includes("tsx")) ||
  process.env.__TSX_BOOTSTRAPPED === "1"
);

if (!isTsxLoaded) {
  // When executed via `node server.ts` in production containers without CLI flags,
  // bootstrap Node with `--import tsx` so all TypeScript modules and extensionless imports resolve cleanly.
  const currentFile = fileURLToPath(import.meta.url);
  const child = spawn(
    process.execPath,
    ["--import", "tsx", currentFile, ...process.argv.slice(2)],
    {
      stdio: "inherit",
      env: { ...process.env, __TSX_BOOTSTRAPPED: "1" },
    }
  );

  child.on("exit", (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
    } else {
      process.exit(code ?? 0);
    }
  });

  process.on("SIGTERM", () => child.kill("SIGTERM"));
  process.on("SIGINT", () => child.kill("SIGINT"));
} else {
  // Load and execute the full-stack server application
  await import("./serverApp.ts");
}
