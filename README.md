# Covey

Covey is a minimal, family-focused calendar that brings your iCloud calendars into a beautifully designed interface that can live anywhere in your home. It can run locally on a computer or server, through the Covey Server macOS host, or as a fullscreen Android companion. No third-party services or subscriptions are needed.

## Features

- Month and week calendar views
- Create, update, and delete events in iCloud Calendar
- Optional reminders and dinner calendars
- Sync status indicator with offline and retry states
- Light and dark themes, including scheduled theme changes
- Built-in and custom color themes with generated light and dark palettes
- Adjustable text size
- Color themes for special occasions, including an illustrated Christmas palette
- Calendar visibility filters
- Preferences saved in the browser
- Minimal interface that fades secondary controls when idle
- Time-aware Today view with weather, upcoming events, optional task summaries, event-start animation, and household sounds
- Customizable Today widgets with shared order and visibility across household displays
- Swipeable Today, Calendar, and Tasks pages with a compact floating page control
- Local household tasks with assignment, optional due dates and times, editing, completion, and conflict-safe syncing
- Optional voice dictation for event titles, task titles, and task notes
- People profiles that associate family members with one or more calendars
- Shared server-side weather location for consistent forecasts across displays
- One household milestone, automatically shown as a countdown on Today
- Optional Home Assistant plugin with a compact Today summary and a dedicated Home page
- Optional screen wake lock for counter-mounted Android displays
- Responsive layout for desktop and mobile devices
- App icon, launch splash screen, and iOS Home Screen support
- Open-source project designed to run on your own infrastructure

## Calendars

Covey starts with family events, dinner, and reminders, and can connect additional existing iCloud calendars from Settings. People profiles can be associated with one or more calendars so events can be presented with the right household context.

## Requirements

- Node.js 20.19.x or 22.12 or newer for source/npm installs (standalone server and app downloads bundle their runtime)
- An iCloud account
- An Apple app-specific password

## iCloud setup

Covey connects to iCloud using CalDAV. Apple requires an app-specific password for third-party applications; your normal Apple ID password will not work.

1. Sign in to [account.apple.com](https://account.apple.com/).
2. Open **Sign-In and Security**.
3. Select **App-Specific Passwords**.
4. Generate a password for Covey and save it somewhere secure.

You will use your Apple ID email address and this generated password during server setup.

## Installing

For a source installation, clone the repository and install its dependencies:

```sh
git clone https://github.com/monster-party/Covey.git
cd Covey
npm install
```

For a server without Node.js, use a [standalone server release](https://github.com/monster-party/Covey/releases/latest) instead. The macOS app and Android companion are covered below.

## Configuration

For a source installation, run the setup wizard from the repository root:

```sh
npm run setup
```

The wizard asks for your Apple ID email, an app-specific password (the input is masked), and the name of an existing iCloud calendar for events. Reminders and dinner calendars are optional. It saves the credentials to `.env` with owner-only file permissions. Use an app-specific password, not your normal Apple ID password; create one at [account.apple.com](https://account.apple.com/).

You can also run `npm start` without configuring credentials first. Covey detects missing iCloud credentials, launches the setup wizard in the terminal, and starts the server after setup completes. If `.env` already exists, the wizard asks before updating iCloud settings and preserves unrelated entries. To configure Covey without an interactive terminal, copy `.env_sample` to `.env` and edit it manually. Never commit `.env` or share your app-specific password.

Calendar names entered during setup must match calendars that already exist in iCloud. The event calendar defaults to `Family`; confirm or change it to match your account. Covey creates `data/calendars.json` on first launch. It contains calendar IDs, iCloud calendar names, and types (`event`, `reminder`, or `dinner`). Legacy `CALENDAR_NAME`, `REMINDERS_CALENDAR`, and `DINNER_CALENDAR` values in `.env` seed this file only on first launch. The generated `data/` directory is ignored by Git so each installation keeps its own settings.

The Calendars tab lets you add calendars by name, choose from eight preset colors and icons, and confirm the calendar already exists in iCloud. Covey also checks the name with iCloud before saving. Calendar records are persisted in `data/calendars.json`; direct file edits require a server restart. Household-wide preferences such as the shared weather location are stored in `data/settings.json`, so every display connected to the server uses the same location. The config API's `PUT /api/config/calendars` replaces the full list, so include every calendar you want to keep. Calendar names must match existing iCloud calendars (case-insensitive). To store these files somewhere else, set `COVEY_DATA_DIR` to a writable directory. Never commit `.env` or share your app-specific password.

## Running locally

Start the source server. On first launch, `npm start` opens setup if iCloud credentials are missing:

```sh
npm start
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

The server reads `.env` at startup. If you change your configuration, stop and restart Covey.

Covey's server runtime can also be embedded by another host, including the
Covey Server macOS app. `createCoveyRuntime()` accepts credentials and explicit
data and asset directories without reading `.env` or terminating the host
process. Manual installations can optionally set `COVEY_DATA_DIR`,
`COVEY_ASSETS_DIR`, `COVEY_HOST`, and `PORT`; the defaults preserve the existing
`npm start` behavior.

The server exposes `GET /api/health` for process health and `GET /api/status`
for non-secret runtime status. These endpoints do not contact iCloud or return
account credentials.

For development, run:

```sh
npm run dev
```

Open the local URL shown in the terminal (normally [http://localhost:5173](http://localhost:5173)). CSS changes update without a page reload; other front-end changes may reload the page. Server code changes restart the server automatically. If that port is already occupied, Vite selects the next available one.

## Building a standalone server runtime

Covey can assemble a platform-specific server artifact that does not require a
separate Node.js or npm installation:

```sh
npm run build:server
npm run verify:server
```

The artifact is written to `artifacts/covey-server-<platform>-<architecture>`
and contains:

- `covey-server`, the launcher;
- `bin/node`, the private Node.js runtime;
- `server.cjs`, the bundled server and production dependencies;
- `public/`, the compiled Covey web client; and
- `manifest.json`, runtime and version metadata.

Artifacts are built for the platform and processor running the build. Manual
npm installations continue to use `.env` and `npm start`.

### Install a released Linux server

Download the archive for your processor from the [latest release](https://github.com/monster-party/Covey/releases/latest). The Linux x64 archive is `covey-server-linux-x64.tar.gz`. For example:

```sh
curl -fLO https://github.com/monster-party/Covey/releases/latest/download/covey-server-linux-x64.tar.gz
curl -fLO https://github.com/monster-party/Covey/releases/latest/download/SHA256SUMS.txt
grep 'covey-server-linux-x64.tar.gz' SHA256SUMS.txt | sha256sum -c -
tar -xzf covey-server-linux-x64.tar.gz
```

Place the extracted `covey-server-linux-x64` directory at a fixed installation path, such as `/home/covey/covey-server`. Its bundled launcher is `covey-server`; Node.js and npm are not needed on this machine. The updater uses `curl`, `tar`, and `sha256sum`, so install those system tools before using in-app updates.

Keep credentials and household data **outside** the installation directory so a server update cannot replace them. For example, create `/home/covey/covey-server.env` with these entries (replace the sample values), and use `/home/covey/covey-data` for `COVEY_DATA_DIR`:

```ini
ICLOUD_EMAIL=your-apple-id@example.com
ICLOUD_APP_PASSWORD=your-app-specific-password
CALENDAR_NAME=Family
```

The calendar name must match an existing iCloud calendar; you can adjust calendars in Settings after startup. A systemd service can then run the extracted server:

```ini
[Unit]
Description=Covey Server
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
User=covey
WorkingDirectory=/home/covey/covey-server
EnvironmentFile=/home/covey/covey-server.env
Environment=COVEY_DATA_DIR=/home/covey/covey-data
Environment=COVEY_HOST=0.0.0.0
Environment=PORT=3030
ExecStart=/home/covey/covey-server/covey-server
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Create the `covey` account and give it read access to the environment file and write access to the data directory and installation directory. Save the unit as `/etc/systemd/system/covey.service`, then run `sudo systemctl daemon-reload` and `sudo systemctl enable --now covey`. Open `http://<server-ip>:3030` from a device on the same trusted network. After an in-app update stages a new version, run `sudo systemctl restart covey` to activate it.

## Releases and software updates

Pushing a version tag such as `0.15.0-beta.1` or `0.15.0` runs the release workflow. The tag must
match the version in `package.json`. GitHub builds
and verifies standalone server artifacts for Linux, macOS, and Windows, packages
the macOS menu-bar app, generates SHA-256 checksums, and publishes everything to one GitHub release
with release notes. Tags with a prerelease suffix are published as beta releases;
plain version tags are stable releases.

Covey Server checks the latest published release when a display starts and then
every six hours. When a newer version exists, displays show a dismissible toast.
**Review** opens **Settings → Server → Software update**, where the installed
version, new version, and release notes are shown. Updates never start from the
toast.

Standalone Linux and macOS release artifacts can update in place when
`COVEY_DATA_DIR` points outside the installation directory. Their bundled
updater downloads the matching release archive, verifies it against
`SHA256SUMS.txt`, keeps the previous installation as `<install>.previous`,
and stages the new version. The checksum detects a corrupted download but does
not authenticate the publisher independently of GitHub and HTTPS.
Restart the service after the updater finishes. Windows,
npm, source checkouts, and the macOS app show the release link instead of
guessing how the administrator wants them updated.

On managed installations, **Update Covey** in Settings starts the server-side
updater directly. Anyone who can access Covey can start an update, so expose the
server only on a trusted network. The update request is limited to the Covey UI;
it cannot be submitted by a cross-site form. Run the service as a dedicated,
unprivileged account rather than root.

Standalone Linux and macOS artifacts automatically provide the update command
when their data directory is outside the installation. Other deployments can
also set `COVEY_UPDATE_COMMAND` to a trusted local deployment command. Covey runs
that command with `COVEY_CURRENT_VERSION`, `COVEY_TARGET_VERSION`,
`COVEY_RELEASE_TAG`, and `COVEY_RELEASE_URL` in its environment. The command is server configuration and
is never returned to browser clients. For systemd, keep household data in a
separate directory and restart the unit after the update command succeeds:

```ini
Environment=COVEY_DATA_DIR=/home/covey/covey-data
EnvironmentFile=/home/covey/covey-server.env
Environment=COVEY_UPDATE_COMMAND=/usr/local/bin/deploy-covey
```

The release API is `GET /api/updates`; adding `?refresh=1` bypasses its 15-minute
cache. `POST /api/updates/apply` requires a same-origin UI request and a managed
update command. Without a managed command, the UI offers the manual release download.
By default, servers follow the stable channel and ignore prereleases. To test
betas on one server, turn on **Beta releases** in **Settings → Server**. The
choice is saved in `COVEY_DATA_DIR/update-channel.json` and applies to that
server for every connected display. The Beta channel sees both beta and stable
releases and picks the newest version. Turn the switch off to return to stable
updates. A server already on a newer beta waits for a newer stable version;
switching channels does not downgrade. For headless setup, set
`COVEY_UPDATE_CHANNEL=beta` before starting the server; a saved UI choice takes
precedence afterward.

## UI component lab

During UI development, `npm run dev` serves a component gallery at
`/dev/ui-lab.html`. It uses Covey's production CSS and theme tokens to inspect
buttons, shared ambient controls, inputs, selectors, settings rows, panes, modal actions, and toasts in every
built-in palette, in light or dark mode, and at all four Settings text sizes.
The toast preview includes six layered glass surfaces for checking simultaneous notices. The newest remains full size while older toasts step down in size and emphasis. New notices rise into the stack from below, while reduced-motion preferences disable that entrance animation.
The lab has its own scrollable page so all examples remain reachable while the toolbar stays in view.
The gallery is not included in the
production web or server artifact build.

## Building the macOS host

On an Apple Silicon Mac, download `Covey-Server-macOS-ARM64.zip` from the [latest release](https://github.com/monster-party/Covey/releases/latest), extract the app, and open it. The first-launch wizard asks for iCloud credentials. The release app includes its own runtime, so Node.js and npm are not required.

On macOS with Xcode installed, build the menu bar host and its private server
runtime with:

```sh
npm run build:macos
```

The resulting development app is written to `artifacts/Covey Server.app`. On
first launch it walks through iCloud setup, stores the Apple ID email and
app-specific password in macOS Keychain, and starts Covey Server only after
setup is complete. It reports status from the menu bar, opens the calendar in
the default browser, and stores application data in
`~/Library/Application Support/Covey Server`. The bundle includes its own Node.js
runtime, so people using the app do not need Node or npm installed.

Covey Server listens on the Mac's local network so household devices on the
same Wi-Fi can connect. Use **Copy address** in the menu bar to copy the Mac's
current network URL. macOS may ask for permission to accept incoming network
connections the first time a new development build runs. While running, the
host also advertises `_covey._tcp` over Bonjour so the Android companion can
find it without requiring the household to type an IP address.

This phase produces an ad-hoc signed development build rather than a notarized
DMG. Environment credentials remain available as a development fallback, and a
manual npm installation remains fully supported alongside the app.

## Building the Android companion

The `android/` project is a deliberately thin fullscreen client for a Covey
Server on the same Wi-Fi network. It discovers the macOS host automatically,
but does not require the macOS app: an address for any npm, Linux, Windows, or
macOS Covey Server can always be entered manually. It stores a successfully
connected address as a fallback. From Covey's root screen, use Android's Back
action to reopen the server chooser and change the address. The screen remains
awake while the app is open and immersive mode is restored whenever it regains
focus.

Open `android/` in Android Studio, install Android SDK 35 when prompted, and run
the `app` configuration on a tablet. For a local release bundle, configure a
release upload key through `COVEY_UPLOAD_STORE_FILE`,
`COVEY_UPLOAD_STORE_PASSWORD`, `COVEY_UPLOAD_KEY_ALIAS`, and
`COVEY_UPLOAD_KEY_PASSWORD`, then run:

```sh
npm run build:android
```

The resulting `.aab` can be uploaded to a private Google Play internal-testing
track. Keep the application ID `app.covey.display` and increment `versionCode`
for every upload. Google Play manages native shell updates; routine calendar,
task, and visual changes continue to come from Covey Server and do not require
a new Android release.

## How it works

Covey is a small Node.js application:

- `server.js` runs the Express web server and exposes the calendar API.
- `server-entry.js` launches the server for manual npm installations.
- `server-artifact-entry.js` prepares paths for the standalone runtime.
- `runtime-config.js` translates environment variables into the shared server runtime contract.
- `scripts/build-server-artifact.js` assembles the bundled server, web client, and private Node runtime.
- `scripts/build-macos-app.js` compiles and assembles the native macOS app bundle.
- `macos/` contains the SwiftUI menu bar host that supervises the private server process.
- `task-store.js` validates and atomically persists household tasks with revision-based conflict protection.
- `calendar-store.js` validates and persists per-install calendar configuration in `data/calendars.json`.
- `tsdav` handles CalDAV communication with iCloud.
- `ical.js` parses and generates iCalendar data.
- `index.html` provides the application roots and startup shell.
- `components/` contains the calendar, dialogs, and Settings UI modules.
- `app.js` coordinates views, data loading, interactions, and client preferences.
- `theme.js` defines built-in palettes and generates accessible custom themes.
- `style.css` contains the shared stylesheet.

Calendar events are read from and written to iCloud through the server. The browser does not connect directly to iCloud.

## Local household tasks

Covey Server is the source of truth for household tasks. Tasks are stored in
`data/tasks.json` for manual installations, or in the data directory supplied
by a packaged host. The versioned store uses owner-only permissions, atomic
writes, deletion tombstones, and monotonically increasing revisions so clients
can request incremental changes and detect stale updates.

The initial task API is:

- `GET /api/tasks` or `GET /api/tasks?since=<revision>`;
- `POST /api/tasks`;
- `PUT /api/tasks/:id`;
- `POST /api/tasks/:id/complete`;
- `POST /api/tasks/:id/reopen`; and
- `DELETE /api/tasks/:id?revision=<revision>`.

Task updates, completion, reopening, and deletion require the client's last
known task revision. A stale mutation receives `409 Conflict` and the current
task so one household device cannot silently overwrite another. Tasks can be
created, assigned, edited, completed, and reopened from the shared Tasks page.
Today can optionally surface the most urgent incomplete tasks while keeping the
full list one swipe away. It shows up to three task rows, or two when a milestone
or Home Assistant card is present, with a count of remaining tasks. A task with a date appears in the calendar as an
all-day item, or at its scheduled time when one is set, and can become Up Next
on Today. Its due date and optional time also appear
beside its assignee in the Today task card. Calendar task entries open the task
editor; overdue tasks have a warning icon before their title on Today and an
Overdue badge in the Tasks list. Tasks remain stored locally on Covey Server
rather than in iCloud.

Covey also shows one overdue task reminder at a time, with Complete, View, and
Dismiss actions. Each task is announced at most once per day in a browser, with
at least 30 minutes between different reminders. Reminders wait while a modal
is open and can stack with server update notices. Up to six notices remain visible; the newest moves to the front at full size while older notices recede and shrink. Toasts use an icon, and overdue
reminders name the task's assignees when available.
Recurring tasks are not yet supported.

## Voice dictation

In the Add event and Add/Edit task dialogs, tap the microphone beside a title or task notes to dictate into that field. When dictating a title, Covey also fills recognizable dates and times into the form and selects household people named in the phrase. For example, “Luca has karate Friday at five” fills the coming Friday, 5 PM, and Luca. Event time ranges can fill both start and end times. Task notes remain plain dictation.

The transcript and filled fields stay editable and are never saved automatically. Check names, dates, and times before saving. An hour from one through seven without AM/PM is interpreted as PM, and Covey labels that assumption. Date and time parsing currently supports English phrases and runs locally in the browser.

Browser dictation appears only when the browser supports speech recognition in a secure context, such as HTTPS or localhost. The Android companion uses the device's speech-recognition prompt, when one is installed. Speech processing is provided by the browser or device and may use an online service; Covey does not upload or store the audio itself.

## Milestones and home status

Use the pencil beside Settings on Today to arrange widgets. Drag cards directly on the screen, or focus a card and use the arrow keys to move it. Drag a card onto the left card to stack two there; the left stack uses an 80/20 height split while the right stack stays even. The surrounding controls are disabled while editing. Add or remove optional widgets in the floating panel, then save the layout. Up Next can be moved but cannot be removed. Plugin widgets become available after their plugin is connected and turned on. The layout is stored in Covey Server's `data/settings.json` and is shared by household displays. A milestone widget appears once a milestone is added.

Settings → Today lets you add one dated milestone. It is automatically shown as a countdown on Today, and you can edit or remove it in Settings. Milestones are stored in `data/milestones.json` on Covey Server, so all household displays share them. The API supports `GET` and `POST /api/milestones`, plus `PUT` and `DELETE /api/milestones/:id`.
On the milestone date, Today shows a full-screen celebration with a centered card and a short fanfare. It stays on screen until dismissed, then remains hidden for that milestone on that display. Settings → Sounds can turn off the fanfare independently, and reduced-motion preferences disable the celebration animation.
If an older data file contains several milestones, Covey keeps the previously featured one and saves the original file as `milestones.json.multiple-backup`.

Open Settings → Plugins and choose **Set Up** on the Home Assistant card. The card expands to accept a local server address, an access token, and up to three entity IDs (for example, `sensor.living_room_temperature`). **Preview** shows sample statuses on this display, including the Today card and Home page, without a Home Assistant server or saved connection. After connection, the plugin can be turned on or off from that card. While on, a Home Assistant settings tab appears, a compact status card appears on Today, and a Home page appears after Tasks. Plugin activation and the token are stored in `data/home-assistant.json` with owner-only file permissions; the token is never returned to the browser. `GET /api/integrations` lists available plugins; `/api/integrations/home-assistant` configures this first read-only plugin, and `/api/integrations/home-assistant/status` returns its current snapshot. Home controls are not available yet. The plugin surface contract is described in [docs/plugins.md](docs/plugins.md).

## Privacy and local storage

Covey does not provide a separate hosted account system. The iCloud credentials configured in `.env` are used by the server to access the configured calendars.

Interface preferences—such as built-in or custom theme, text size, selected view, Today task visibility, and calendar visibility—are stored in your browser's `localStorage`. These preferences remain local to that browser and are not uploaded to Covey. Household configuration that should follow every display, such as the weather location, is stored by Covey Server in `data/settings.json`.

Your calendar data remains in iCloud, subject to Apple's account and calendar settings.

## Add Covey to a Home Screen

Run Covey on a computer or server your mobile device can reach, then open it in the device's browser.

- **iPhone or iPad:** In Safari, choose **Share → Add to Home Screen**.
- **Android:** In Chrome, open the menu and choose **Install app** or **Add to Home screen**.

Covey includes iOS icons and an Android web app manifest with 192×192 and 512×512 icons. For Android's full app-style installation, serve Covey over HTTPS (or use `localhost` on the device).

## Open source

Covey is open source and intended to be self-hosted and adapted to your needs. Contributions, fixes, and ideas are welcome.

Project repository: [github.com/monster-party/Covey](https://github.com/monster-party/Covey)
## License

Covey is licensed under the [GNU Affero General Public License v3.0](https://www.gnu.org/licenses/agpl-3.0.html). You may use, modify, and redistribute Covey under the terms of that license. If you modify Covey and make it available to users over a network, you must also make the corresponding source code available under the same license.

Contact the project maintainers if you need a separate commercial license without the AGPL requirements.
