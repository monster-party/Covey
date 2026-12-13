import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) =>
    readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("keeps index.html focused on bootstrapping component roots", () => {
    const index = read("index.html");

    ["app-root", "dialogs-root", "settings-root"].forEach((id) => {
        assert.match(index, new RegExp(`id=["']${id}["']`));
    });
    ["app-shell", "sheet", "event-detail", "settings-dialog"].forEach((id) => {
        assert.doesNotMatch(index, new RegExp(`id=["']${id}["']`));
    });
});

test("mounts calendar, dialog, and settings components before binding the app", () => {
    const app = read("app.js");
    const calendar = read("components/calendar-shell.js");
    const dialogs = read("components/event-dialogs.js");
    const settings = read("components/settings-dialog.js");

    assert.match(calendar, /id=["']app-shell["']/);
    assert.match(calendar, /class=["']calendar-toolbar["']/);
    assert.doesNotMatch(calendar, /id=["']clock["']/);
    assert.match(dialogs, /id=["']sheet["']/);
    assert.match(dialogs, /id=["']event-detail["']/);
    assert.match(settings, /id=["']settings-dialog["']/);

    const mountIndex = app.indexOf("mountCalendarShell(");
    const selectorIndex = app.indexOf("const $ =");
    assert.ok(mountIndex >= 0 && mountIndex < selectorIndex);
    assert.match(app, /mountEventDialogs\(document\.getElementById\(["']dialogs-root["']\)\)/);
    assert.match(app, /mountSettingsDialog\(document\.getElementById\(["']settings-root["']\)\)/);
});

test("includes the theme bootstrap in the production module graph", () => {
    const index = read("index.html");
    const app = read("app.js");

    assert.doesNotMatch(index, /<script src="theme\.js"><\/script>/);
    assert.match(app, /import "\.\/theme\.js";/);
});

test("supports Christmas as a reversible occasion theme", () => {
    const app = read("app.js");
    const calendar = read("components/calendar-shell.js");
    const settings = read("components/settings-dialog.js");
    const styles = read("style.css");
    const theme = read("theme.js");

    assert.match(theme, /var T = \{[\s\S]*?christmas:/);
    assert.match(theme, /p === "christmas" \? "christmas" : "none"/);
    assert.match(app, /GT\.apply\(pal, eff\(\)\)/);
    assert.doesNotMatch(settings, /id="occasion-themes"/);
    assert.match(app, /Object\.entries\(GT\.T\)/);
    assert.match(calendar, /class="occasion-decor"/);
    assert.match(calendar, /occasion-scene-gingerbread/);
    assert.match(calendar, /occasion-scene-characters-right/);
    assert.match(styles, /christmas-characters-left\.png/);
    assert.match(styles, /christmas-characters-right\.png/);
    assert.match(styles, /christmas-sticker-gingerbread\.png/);
    assert.match(styles, /christmas-sticker-snowglobe\.png/);
    assert.match(styles, /\.occasion-decor[^}]*z-index:\s*0/);
    assert.match(styles, /\.covey-page-track[^}]*z-index:\s*2/);
    assert.match(styles, /data-active-page="glance"[^}]*\.occasion-decor/);
    assert.doesNotMatch(styles, /data-occasion-theme="christmas"[^}]*\.ambient-glance-header[^}]*(?:padding|margin|transform)/);
    assert.match(styles, /@media \(max-width:899px\)[\s\S]*?\.occasion-decor \{ display:none !important; \}/);
    assert.doesNotMatch(styles, /occasion-sticker|drop-shadow\(2px 0 0/);
    assert.doesNotMatch(styles, /occasion-scene-(?:gingerbread|snowglobe|characters-left|characters-right)[^}]*rotate/);
    assert.match(styles, /data-occasion-theme="christmas"/);
    assert.match(styles, /data-ambient-theme="christmas"[^}]*--ambient-base:#e3eee6/);
});

test("keeps the mounted calendar root at full viewport height", () => {
    const styles = read("style.css");

    assert.match(styles, /#app-root\s*\{[^}]*height:\s*100%/s);
    assert.match(styles, /#app-root\s*\{[^}]*min-height:\s*0/s);
});

test("keeps the sticky week header opaque above scrolled events", () => {
    const styles = read("style.css");
    const stickyHeader = styles.match(/#tg\s*>\s*\.sticky\s*\{([^}]*)\}/s)?.[1] || "";

    assert.match(stickyHeader, /isolation:\s*isolate/);
    assert.match(stickyHeader, /z-index:\s*20/);
    assert.match(stickyHeader, /var\(--card\)/);
    assert.doesNotMatch(stickyHeader, /var\(--ambient-surface/);
});

test("collapses idle calendar chrome so the calendar reclaims its height", () => {
    const styles = read("style.css");
    const app = read("app.js");
    const idleToolbar = styles.match(/body\.chrome-idle\s+#topbar\s*\{([^}]*)\}/s)?.[1] || "";

    assert.match(idleToolbar, /height:\s*0/);
    assert.match(idleToolbar, /min-height:\s*0/);
    assert.match(idleToolbar, /margin-bottom:\s*0/);
    assert.match(styles, /#topbar,[\s\S]*?\.idle-fade\s*\{\s*transition:\s*none/);
    assert.match(app, /\$\("topbar"\)\?\.matches\(":focus-within"\)/);
    assert.match(app, /classList\.add\("chrome-idle-settled"\)/);
    assert.match(app, /prefers-reduced-motion:\s*reduce/);
    assert.match(styles, /body\.chrome-idle-settled\s+#topbar\s*\{[^}]*visibility:\s*hidden/s);
    assert.match(styles, /body\.chrome-idle-settled\s+\.idle-fade,[\s\S]*?pointer-events:\s*none/);
});

test("restores settled calendar chrome for touch gestures without blocking scroll", () => {
    const app = read("app.js");
    const styles = read("style.css");
    const activityEvents = app.match(
        /\[\s*"pointerdown"[\s\S]*?"wheel",?\s*\]\.forEach\([\s\S]*?document\.addEventListener\(evt, noteUserActivity, \{[\s\S]*?passive:\s*true/s,
    )?.[0] || "";

    assert.match(activityEvents, /"touchstart"/);
    assert.match(activityEvents, /"touchmove"/);
    assert.match(activityEvents, /passive:\s*true/);
    assert.match(
        app,
        /function wakeChrome\(\)\s*\{[\s\S]*?classList\.remove\("chrome-idle", "chrome-idle-settled"\)/,
    );
    assert.match(
        styles,
        /body\.chrome-idle-settled\s+\.idle-fade,[\s\S]*?pointer-events:\s*none/,
    );
});

test("keeps theme controls in settings and exposes settings from Today", () => {
    const app = read("app.js");
    const calendar = read("components/calendar-shell.js");
    const settings = read("components/settings-dialog.js");

    assert.doesNotMatch(calendar, /id=["']theme["']/);
    assert.match(settings, /id=["']darkmode["']/);
    assert.match(settings, /id=["']autosw["']/);
    assert.match(calendar, /id=["']setbtn["'][^>]*class=["']ambient-control ambient-control--icon surface-settings/);
    assert.doesNotMatch(app, /glance-settings|tasks-settings/);
    assert.match(
        app,
        /\$\("covey-pages"\)\.inert =\s*setOpen \|\| sheet \|\| !!detailEvent \|\| taskComposerOpen/,
    );
    assert.match(read("style.css"), /#settings\s*\{\s*z-index:\s*70/);
});

test("presents sound as a global setting with individual household alerts", () => {
    const app = read("app.js");
    const settings = read("components/settings-dialog.js");

    assert.match(settings, /id=["']tab-sounds["']/);
    assert.match(settings, /id=["']sounds-enabled["']/);
    assert.match(settings, /id=["']today-event-chime["']/);
    assert.match(settings, /id=["']task-complete-sound["']/);
    assert.match(settings, /id=["']task-complete-preview["']/);
    assert.match(app, /startedEvent && soundsEnabled && todayEventChimeEnabled/);
    assert.match(app, /soundsEnabled && taskCompleteSoundEnabled/);
    assert.match(app, /soundsEnabled = st\.soundsEnabled !== false/);
    assert.match(app, /taskCompleteSoundEnabled = st\.taskCompleteSoundEnabled !== false/);
});

test("presents Today, Calendar, and Tasks as swipeable sibling pages", () => {
    const app = read("app.js");
    const calendar = read("components/calendar-shell.js");
    const styles = read("style.css");

    ["glance", "calendar", "tasks"].forEach((page) => {
        assert.match(calendar, new RegExp(`id=["']${page}-page["']`));
        assert.match(calendar, new RegExp(`data-page=["']${page}["']`));
    });
    assert.match(calendar, /aria-label=["']Today["']/);
    assert.match(calendar, /aria-label=["']Open Today["']/);
    assert.doesNotMatch(calendar, /Open calendar and leave Glance mode/);
    assert.match(app, /const COVEY_PAGES = \["glance", "calendar", "tasks"\]/);
    assert.match(app, /pageViewport\.addEventListener\("pointermove"/);
    assert.match(
        app,
        /pageViewport\.addEventListener\("pointerdown"[\s\S]*?todayWeatherPanelOpen[\s\S]*?return;/,
    );
    assert.match(app, /if \(open\) \{[\s\S]*?\$\("surface-controls"\)\.hidden = true/);
    assert.match(app, /if \(!open\) \{[\s\S]*?surface-controls[\s\S]*?alignPagePagination/);
    assert.match(app, /function alignPagePagination\(\)[\s\S]*?\.ambient-glance-footer/);
    assert.match(app, /footerCenter[\s\S]*?controls\.offsetHeight \/ 2/);
    assert.doesNotMatch(app, /alignPagePagination\(\)[\s\S]{0,200}activePage !== "glance"/);
    assert.doesNotMatch(calendar, /id=["']page-actions["']/);
    assert.doesNotMatch(calendar, /id=["']topbar["'][\s\S]*?id=["'](?:addbtn|setbtn)["'][\s\S]*?<\/header>/);
    assert.match(calendar, /id=["']surface-controls["'][\s\S]*?id=["']page-pagination["'][\s\S]*?class=["']surface-actions["'][\s\S]*?id=["']setbtn["'][\s\S]*?id=["']addbtn["']/);
    assert.match(app, /activePage === "tasks"\) setTaskComposerOpen\(true, \$\("addbtn"\)\)/);
    assert.match(styles, /\.ambient-control\s*\{[^}]*backdrop-filter:blur\(24px\)/s);
    for (const id of ["prev", "next", "todaybtn", "setbtn", "addbtn", "page-pagination"])
        assert.match(calendar, new RegExp(`id=["']${id}["'][^>]*class=["']ambient-control`));
    assert.match(calendar, /class=["']ambient-control ambient-control--group calendar-view-switch/);
    assert.match(styles, /\.ambient-control--primary\s*\{[^}]*background:var\(--ambient-accent\)/s);
    assert.match(styles, /\.surface-controls\[hidden\]\s*\{\s*display:none/);
    assert.match(styles, /\.page-pagination-target\s*\{[^}]*width:44px[^}]*height:44px/s);
    assert.match(styles, /\.ambient-control--icon\s*\{[^}]*width:48px/s);
    assert.match(styles, /\.surface-actions\s*\{[^}]*grid-column:3[^}]*justify-self:end/s);
    assert.match(styles, /\.surface-add\s*\{[^}]*min-width:7\.75rem/s);
    assert.match(styles, /#sheet,#event-detail,#task-composer\s*\{\s*z-index:80/);
    assert.match(styles, /data-active-page=["']tasks["'][^}]*translate3d\(-200%,0,0\)/);
    assert.match(styles, /\.covey-page\s*\{[^}]*background:transparent/s);
    assert.match(styles, /\.covey-glance-page \.ambient-page\s*\{[^}]*background:transparent/s);
    assert.doesNotMatch(styles, /\.covey-tasks-page\s*\{[^}]*radial-gradient/s);
});

test("aligns Today sync status with its cards and keeps Settings at bottom right", () => {
    const styles = read("style.css");

    const footer = styles.match(/\.ambient-glance-footer\s*\{([^}]*)\}/s)?.[1] || "";
    assert.doesNotMatch(footer, /padding-left/);
    assert.match(styles, /\.surface-actions\s*\{[^}]*grid-column:3[^}]*justify-self:end/s);
    assert.match(styles, /\.surface-add\[hidden\]\s*\{\s*display:none/);
});

test("opens every modal with a blurred backdrop and shared surface motion", () => {
    const styles = read("style.css");
    ["settings", "sheet", "event-detail", "task-composer"].forEach((id) => {
        assert.match(styles, new RegExp(`#${id}[\\s\\S]*?modal-backdrop-in`));
    });
    assert.match(styles, /@keyframes modal-backdrop-in/);
    assert.match(styles, /@keyframes modal-surface-in/);
    assert.match(styles, /backdrop-filter:\s*blur\(12px\)/);
    assert.match(styles, /prefers-reduced-motion[\s\S]*?#task-composer[\s\S]*?animation:none !important/);
});

test("offers an in-app refresh when the Covey Server runtime changes", () => {
    const app = read("app.js");
    const calendar = read("components/calendar-shell.js");
    const styles = read("style.css");

    assert.match(calendar, /id="server-update-toast"[\s\S]*?Covey was updated/);
    assert.match(calendar, /id="server-update-refresh"[\s\S]*?>Refresh</);
    assert.match(app, /fetch\("\/api\/health", \{ cache: "no-store" \}\)/);
    assert.match(app, /health\.version[\s\S]*?health\.startedAt/);
    assert.match(app, /identity !== serverRuntimeIdentity[\s\S]*?server-update-toast/);
    assert.match(app, /server-update-refresh"\)\.onclick = \(\) => window\.location\.reload\(\)/);
    assert.match(app, /setInterval\(checkForServerUpdate, 30000\)/);
    assert.match(styles, /\.server-update-toast[^}]*backdrop-filter:blur\(18px\)/);
    assert.match(calendar, /id="release-update-toast"[\s\S]*?release-update-open[\s\S]*?release-update-dismiss/);
    assert.match(app, /setInterval\(loadServerRelease, 6 \* 60 \* 60 \* 1000\)/);
    assert.match(app, /release-update-open[\s\S]*?setTab = "server"/);
    assert.match(app, /covey-dismissed-release/);
});

test("shows Server settings in browsers and native displays", () => {
    const app = read("app.js");
    const settings = read("components/settings-dialog.js");

    assert.match(settings, /<div id="tab-server">/);
    assert.doesNotMatch(settings, /id="tab-server"[^>]*(?:hidden|data-native-only)/);
    assert.match(app, /\["server", "Server", "server", "Covey"\]/);
    assert.match(app, /window\.CoveyNative[\s\S]*?updateServer\(address, port\)/);
    assert.match(app, /target\.origin === window\.location\.origin[\s\S]*?window\.location\.reload\(\)/);
    assert.match(app, /window\.location\.assign\(target\.href\)/);
});

test("stores one validated weather location for every household display", () => {
    const app = read("app.js");
    const settings = read("components/settings-dialog.js");
    const server = read("server.js");

    assert.match(settings, /role="combobox"[^>]*aria-controls="today-weather-location-suggestions"/);
    assert.match(settings, /Saved to this Covey Server for every household display/);
    assert.match(app, /geocoding-api\.open-meteo\.com\/v1\/search/);
    assert.match(app, /count:\s*"5"/);
    assert.match(app, /Matched \$\{weatherLocationMatch\}/);
    assert.match(app, /api\("PUT", "\/api\/config\/weather", \{ location \}\)/);
    assert.match(app, /connected Covey Server is out of date/);
    assert.match(app, /serverWeatherLocation[\s\S]*?todayWeatherLocation = serverWeatherLocation/);
    assert.match(server, /app\.put\('\/api\/config\/weather'/);
    assert.match(server, /weatherLocation:\s*householdSettings\.weatherLocation/);
});

test("keeps optional task scheduling behind explicit actions", () => {
    const dialogs = read("components/event-dialogs.js");
    const styles = read("style.css");

    assert.match(dialogs, /id="task-add-time"[^>]*>[\s\S]*?data-i="clock"[\s\S]*?Add time/);
    assert.match(dialogs, /id="task-add-date"[^>]*>[\s\S]*?data-i="calendar"[\s\S]*?Add date/);
    assert.match(dialogs, /id="task-due-date-field"[^>]*hidden/);
    assert.match(dialogs, /id="task-due-time-field"[^>]*hidden/);
    assert.match(styles, /\.task-schedule-add[^}]*min-height:44px/);
    assert.match(styles, /\.task-composer-form[^}]*margin:-\.2rem[^}]*padding:\.2rem[^}]*overflow-y:auto/);
});

test("lets households control task visibility on Today", () => {
    const settings = read("components/settings-dialog.js");
    const app = read("app.js");

    assert.match(settings, /id="today-tasks-enabled"[^>]*role="switch"/);
    assert.match(settings, /Show tasks/);
    assert.match(app, /todayTasksEnabled = st\.todayTasksEnabled !== false/);
    assert.match(app, /todayTasksEnabled && relevantTasks\.length/);
    assert.match(app, /today-tasks-enabled["']\)\.onchange[\s\S]*?renderTodayOverlay\(true\)/);
});

test("keeps Return to Today focused on its preference switch", () => {
    const settings = read("components/settings-dialog.js");
    const app = read("app.js");

    assert.doesNotMatch(settings, /id="today-preview"/);
    assert.doesNotMatch(app, /today-preview/);
});

test("builds custom themes from light and dark primary colors", () => {
    const settings = read("components/settings-dialog.js");
    const app = read("app.js");
    const theme = read("theme.js");
    const styles = read("style.css");

    assert.match(settings, /id="custom-theme-modal"/);
    assert.match(settings, /id="custom-theme-light"[^>]*type="color"/);
    assert.match(settings, /id="custom-theme-dark"[^>]*type="color"/);
    assert.match(settings, /id="custom-theme-name"[^>]*maxlength="30"/);
    assert.match(settings, /custom-theme-light-preview/);
    assert.match(settings, /custom-theme-dark-preview/);
    assert.match(theme, /function createCustomTheme\(lightPrimary, darkPrimary, name\)/);
    assert.match(theme, /on: luminance\(lightPrimary\)/);
    assert.match(theme, /Array\.isArray\(s\.customThemes\)/);
    assert.match(theme, /T\["custom:" \+ theme\.id\] = createCustomTheme/);
    assert.match(app, /customThemes,/);
    assert.match(app, /customThemes\.forEach\(\(theme\) =>/);
    assert.match(app, /customButton\.onclick = \(\) => \{[\s\S]*?pal = key/);
    assert.match(settings, /id="custom-theme-manage-all"/);
    assert.match(settings, /appearance-theme-heading[\s\S]*?custom-theme-manage-all/);
    assert.doesNotMatch(settings, /custom-theme-manager-panel/);
    assert.match(app, /customThemeManagerOpen[\s\S]*?appearance-theme-manage/);
    assert.match(app, /edit\.onclick = \(\) =>[\s\S]*?openCustomThemeEditor\(theme, edit\)/);
    assert.match(app, /createButton\.onclick = \(\) => openCustomThemeEditor\(null, createButton\)/);
    assert.match(app, /function deleteCustomTheme\(\)/);
    assert.match(settings, /id="custom-theme-delete"/);
    assert.match(app, /colors\.bg, colors\.card, colors\.line, colors\.accent, colors\.ink/);
    assert.match(styles, /data-ambient-theme="custom"/);
    assert.match(styles, /\.appearance-theme-choice\.is-create/);
    assert.match(styles, /\.appearance-theme-manage/);
    assert.match(styles, /\.custom-theme-previews[^}]*grid-template-columns:1fr 1fr/);
    assert.doesNotMatch(styles, /button:hover\s*\{[^}]*transform:/);
});
