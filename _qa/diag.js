const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const logs = [];
  p.on("console", (m) => logs.push("[" + m.type() + "] " + m.text()));
  p.on("pageerror", (e) => logs.push("[pageerror] " + e.message));
  p.on("requestfailed", (r) => logs.push("[reqfail] " + r.url() + " :: " + (r.failure() && r.failure().errorText)));
  await p.goto("http://localhost:8080/index.html", { waitUntil: "networkidle" }).catch((e) => logs.push("[goto] " + e.message));
  await p.waitForTimeout(6000);
  await p.screenshot({ path: __dirname + "/shots/diag.png" }).catch(() => {});
  const bodyLen = await p.evaluate(() => document.body.innerText.length).catch(() => -1);
  const hasApp = await p.evaluate(() => !!document.querySelector(".sapMApp")).catch(() => false);
  console.log("bodyInnerTextLen:", bodyLen, "| hasSapMApp:", hasApp);
  console.log("=== LOGS (" + logs.length + ") ===");
  logs.slice(0, 60).forEach((l) => console.log(l));
  await b.close();
})();
