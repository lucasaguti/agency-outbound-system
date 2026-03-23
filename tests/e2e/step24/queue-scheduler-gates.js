const { runNodeScript } = require("../_shared/exec");

runNodeScript("scripts/step24-queue-scheduler-regression.js").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

