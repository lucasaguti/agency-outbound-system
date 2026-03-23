const { runNodeScript } = require("../_shared/exec");

runNodeScript("scripts/step24-role-access-regression.js").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

