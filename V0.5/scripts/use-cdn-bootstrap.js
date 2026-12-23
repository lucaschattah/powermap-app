// Post-build: point dist/index.html at the OpenUI5 CDN (ui5 build does not bundle the framework)
const fs = require('fs');
const path = require('path');

const UI5_CDN = 'https://sdk.openui5.org/1.120.40/resources/sap-ui-core.js';
const file = path.join(__dirname, '../webapp/dist/index.html');

const html = fs.readFileSync(file, 'utf8');
const out = html.replace('src="resources/sap-ui-core.js"', `src="${UI5_CDN}"`);
if (out === html) throw new Error('UI5 bootstrap src not found in ' + file);
fs.writeFileSync(file, out);
console.log('UI5 bootstrap →', UI5_CDN);
