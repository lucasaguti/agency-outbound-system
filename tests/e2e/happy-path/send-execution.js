const { runNodeScript } = require("../_shared/exec");

runNodeScript("scripts/step76-sendgrid-webhook-feedback-smoke.js").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

