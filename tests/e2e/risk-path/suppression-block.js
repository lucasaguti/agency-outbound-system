const { runNodeScript } = require("../_shared/exec");

runNodeScript("services/api/scripts/verify-step09.js").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

