const { runNodeScript } = require("../_shared/exec");

runNodeScript("scripts/step24-client-regression.js").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

