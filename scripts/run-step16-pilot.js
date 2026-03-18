/* eslint-disable no-console */
const { runNodeScript } = require("../tests/e2e/_shared/exec");

function runPnpm(args) {
  const { spawn } = require("node:child_process");

  return new Promise((resolve, reject) => {
    const child = spawn("pnpm", args, {
      stdio: "inherit",
      env: process.env
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`pnpm ${args.join(" ")} failed with exit code ${code}`));
      }
    });
  });
}

async function main() {
  const runLabel = process.env.STEP16_RUN_LABEL ?? `step16-pilot-${Date.now()}`;
  process.env.STEP16_RUN_LABEL = runLabel;

  console.log(`STEP16_RUN_LABEL=${runLabel}`);
  console.log("Runtime isolation policy: run against a single API_BASE and one worker context per dry run.");

  await runPnpm(["db:seed"]);
  await runNodeScript("scripts/step16-preflight.js");
  await runNodeScript("tests/e2e/run-step16.js");

  console.log("Step16 pilot dry run completed successfully.");
}

main().catch((error) => {
  console.error("Step16 pilot dry run failed", error);
  process.exitCode = 1;
});

