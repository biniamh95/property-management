const fs = require('fs');
const path = require('path');

const srcPath = path.join(__dirname, 'pages', 'landlord_dashboard.html');
const destPagesDir = path.join(__dirname, 'pages');
const cssDir = path.join(__dirname, 'assets', 'css');
const jsDir = path.join(__dirname, 'assets', 'js');

if (!fs.existsSync(srcPath)) {
    console.error("Source file not found!");
    process.exit(1);
}

const rawHtml = fs.readFileSync(srcPath, 'utf-8');

// Update sidebar links to point to [section].html instead of #
let baseHtml = rawHtml.replace(/href="#" class="menu-item nav-item(?:\sactive)?" data-target="([^"]+)"/g, 'href="$1.html" class="menu-item nav-item" id="nav-$1"');

// We have these sections:
const sections = ['overview', 'analytics', 'financials', 'reports', 'vehicles', 'equipment', 'settings', 'properties', 'tenants', 'maintenance'];

// Match the entire dashboard body to replace it
const bodyMatch = baseHtml.match(/<!-- DASHBOARD BODY -->[\s\S]*<!-- End Dashboard Body -->/i);
if (!bodyMatch) {
    console.error("Could not find dashboard body block");
    process.exit(1);
}
const dashboardBodyContent = bodyMatch[0];

// Clean landlord_dashboard.html?
// We will replace landlord_dashboard.html with a simple redirect to overview.html
fs.writeFileSync(srcPath, `<script>window.location.href="overview.html";</script>`);

for (const sec of sections) {
    // Make sure we write a dummy CSS and JS file for each
    fs.writeFileSync(path.join(cssDir, `${sec}.css`), `/* Styling for ${sec.toUpperCase()} Component */\n`);
    fs.writeFileSync(path.join(jsDir, `${sec}.js`), `/* Logic for ${sec.toUpperCase()} Component */\ndocument.addEventListener('DOMContentLoaded', () => {\n    // Initialize ${sec} specific scripts here\n});\n`);

    // Match the specific section block inside rawHtml
    const secRegex = new RegExp(`<!-- .*? SECTION -->\\s*<div id="${sec}" class="dashboard-section[^>]*>[\\s\\S]*?</div>(?:\\s*<!-- End .*? Section -->)?`, 'i');
    
    // We search within dashboardBodyContent to be safe
    let match = dashboardBodyContent.match(secRegex);
    if (!match) {
        console.warn(`Section ${sec} not found in HTML!`);
        continue;
    }
    
    let secHtml = match[0];
    // Force the active class on the section so it's always visible
    secHtml = secHtml.replace(/class="dashboard-section[^"]*"/, 'class="dashboard-section active"');

    // Reconstruct the new HTML for this specific page
    let newHtml = baseHtml.replace(dashboardBodyContent, `<!-- DASHBOARD BODY -->\n            <div class="dashboard-body">\n${secHtml}\n            </div> <!-- End Dashboard Body -->`);
    
    // Make sidebar nav link active
    newHtml = newHtml.replace(`id="nav-${sec}" class="menu-item nav-item"`, `href="${sec}.html" class="menu-item nav-item active"`);
    
    // Link the new CSS and JS
    newHtml = newHtml.replace('</head>', `    <link rel="stylesheet" href="../assets/css/${sec}.css">\n</head>`);
    newHtml = newHtml.replace('</body>', `    <script src="../assets/js/${sec}.js"></script>\n</body>`);

    fs.writeFileSync(path.join(destPagesDir, `${sec}.html`), newHtml);
    console.log(`Generated ${sec}.html`);
}

console.log("Splitting process complete!");
