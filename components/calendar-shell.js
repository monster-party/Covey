export function mountCalendarShell(root) {
    if (!root) throw new Error("Calendar root is missing.");
    root.innerHTML = `
        <div id="covey-pages" class="covey-pages" data-active-page="glance">
          <div id="covey-page-track" class="covey-page-track">
            <section id="glance-page" class="covey-page covey-glance-page" aria-label="Today">
              <div
                id="today-overlay"
                class="h-full overflow-hidden"
                aria-hidden="false"
                tabindex="-1"
              ></div>
            </section>
            <section id="calendar-page" class="covey-page covey-calendar-page" aria-label="Calendar" aria-hidden="true" inert>
              <div id="app-shell" class="h-full flex flex-col p-3 pt-2">
            <section class="flex-1 min-w-0 min-h-0 flex flex-col">
                <header
                    id="topbar"
                    class="calendar-toolbar"
                    aria-label="Calendar controls"
                >
                    <div class="calendar-nav-cluster idle-fade">
                        <button
                            id="prev"
                            class="ambient-control ambient-control--icon"
                            aria-label="Previous"
                        >
                            <i data-i="chevron-left"></i>
                        </button>
                        <button
                            id="next"
                            class="ambient-control ambient-control--icon"
                            aria-label="Next"
                        >
                            <i data-i="chevron-right"></i>
                        </button>
                        <h1
                            id="mon"
                            class="calendar-date-range"
                        ></h1>
                        <button
                            id="todaybtn"
                            class="ambient-control ambient-control--text"
                        >
                            Today
                        </button>
                    </div>
                    <div class="calendar-utility-cluster idle-fade">
                        <button
                            id="syncbtn"
                            class="ambient-control ambient-control--quiet calendar-sync-button hidden items-center"
                            aria-live="polite"
                            title=""
                        >
                            <span
                                id="syncdot"
                                class="w-2 h-2 rounded-full bg-mute shrink-0"
                            ></span>
                            <span id="syncsub">Syncing…</span>
                        </button>
                        <div
                            role="group"
                            aria-label="Calendar view"
                            class="ambient-control ambient-control--group calendar-view-switch"
                        >
                            <button
                                id="vm"
                                aria-label="Month view"
                                title="Month view"
                                aria-pressed="false"
                                class="grid place-items-center"
                            >
                                <i data-i="calendar-days" data-s="18"></i>
                                <span class="sr-only">Month</span>
                            </button>
                            <button
                                id="vw"
                                aria-label="Week view"
                                title="Week view"
                                aria-pressed="false"
                                class="grid place-items-center"
                            >
                                <i data-i="columns-3" data-s="18"></i>
                                <span class="sr-only">Week</span>
                            </button>
                            <button
                                id="vl"
                                aria-label="List view"
                                title="List view"
                                aria-pressed="false"
                                class="grid place-items-center"
                            >
                                <i data-i="list" data-s="18"></i>
                                <span class="sr-only">List</span>
                            </button>
                        </div>
                    </div>
                </header>
                <div
                    id="calendar-surface"
                    class="flex-1 min-h-0 flex flex-col rounded-2xl border border-line bg-card overflow-hidden"
                >
                    <div
                        id="dow"
                        class="grid grid-cols-7 text-center text-[11px] lg:text-xs uppercase tracking-wide text-mute py-2 border-b border-line"
                    >
                        <div>Sun</div>
                        <div>Mon</div>
                        <div>Tue</div>
                        <div>Wed</div>
                        <div>Thu</div>
                        <div>Fri</div>
                        <div>Sat</div>
                    </div>
                    <div
                        id="grid"
                        class="grid gap-px bg-line flex-1 min-h-0"
                    ></div>
                    <div
                        id="tg"
                        class="flex-1 min-h-0 overflow-y-auto"
                        style="
                            display: none;
                            overscroll-behavior: contain;
                        "
                    ></div>
                    <div
                        id="listview"
                        class="flex-1 min-h-0 overflow-y-auto"
                        style="
                            display: none;
                            overscroll-behavior: contain;
                        "
                    ></div>
                </div>
                <p class="status text-xs text-accent mt-1"></p>
            </section>
              </div>

            </section>
            <section id="tasks-page" class="covey-page covey-tasks-page" aria-label="Tasks" aria-hidden="true" inert>
              <h1 class="sr-only">Tasks</h1>
            </section>
            <section id="home-page" class="covey-page covey-home-page" aria-label="Home" aria-hidden="true" inert></section>
          </div>
          <div class="occasion-decor" aria-hidden="true">
            <span class="occasion-scene-piece occasion-scene-gingerbread"></span>
            <span class="occasion-scene-piece occasion-scene-snowglobe"></span>
            <span class="occasion-scene-piece occasion-scene-characters-left"></span>
            <span class="occasion-scene-piece occasion-scene-characters-right"></span>
          </div>
          <div id="toast-stack" class="toast-stack" aria-label="Notifications">
          <div id="server-update-toast" class="server-update-toast" role="status" aria-live="polite" hidden>
            <span class="server-update-toast-icon" aria-hidden="true"><i data-i="refresh-cw" data-s="19"></i></span>
            <span class="server-update-toast-copy">
              <strong>Covey was updated</strong>
              <small>Tap Refresh to apply the latest version.</small>
            </span>
            <button id="server-update-refresh" type="button">Refresh</button>
          </div>
          <div id="release-update-toast" class="server-update-toast" role="status" aria-live="polite" hidden>
            <span class="server-update-toast-icon" aria-hidden="true"><i data-i="bell" data-s="19"></i></span>
            <span class="server-update-toast-copy">
              <strong id="release-update-toast-title">A Covey update is available</strong>
              <small>Review the release notes before updating.</small>
            </span>
            <span class="server-update-toast-actions">
              <button id="release-update-open" type="button">Review</button>
              <button id="release-update-dismiss" type="button" class="server-update-toast-dismiss" aria-label="Dismiss update notification"><i data-i="x" data-s="18"></i></button>
            </span>
          </div>
          </div>
          <div id="surface-controls" class="surface-controls" aria-label="Surface controls">
            <nav id="page-pagination" class="ambient-control ambient-control--pagination page-pagination" aria-label="Covey pages">
              <button type="button" class="page-pagination-target" data-page="glance" aria-label="Open Today" aria-current="page"><span></span></button>
              <button type="button" class="page-pagination-target" data-page="calendar" aria-label="Open Calendar"><span></span></button>
              <button type="button" class="page-pagination-target" data-page="tasks" aria-label="Open Tasks"><span></span></button>
              <button type="button" class="page-pagination-target" data-page="home" aria-label="Open Home" hidden><span></span></button>
            </nav>
            <div class="surface-actions">
              <button id="today-edit-button" type="button" class="ambient-control ambient-control--icon" aria-label="Customize Today" title="Customize Today">
                <i data-i="pencil" data-s="18"></i>
              </button>
              <button id="setbtn" type="button" class="ambient-control ambient-control--icon surface-settings" aria-label="Settings" title="Settings">
                <i data-i="settings" data-s="18"></i>
              </button>
              <button id="addbtn" type="button" class="ambient-control ambient-control--primary surface-add" aria-label="Add event">
                <i data-i="plus" data-s="18"></i><span>Add event</span>
              </button>
            </div>
          </div>
          <section id="today-widget-editor" class="today-widget-editor" role="dialog" aria-labelledby="today-widget-editor-title" hidden>
            <header class="today-widget-editor-header">
              <div><p>Customize</p><h2 id="today-widget-editor-title">Today widgets</h2></div>
              <button id="today-widget-editor-close" type="button" class="ambient-control ambient-control--icon" aria-label="Close widget editor"><i data-i="x" data-s="18"></i></button>
            </header>
            <p class="today-widget-editor-intro">Drag a card onto the left to stack two there. Add or remove widgets here.</p>
            <div id="today-widget-editor-list" class="today-widget-editor-list"></div>
            <div id="today-widget-editor-status" class="today-widget-editor-status" role="status"></div>
            <footer class="today-widget-editor-actions">
              <button id="today-widget-editor-cancel" type="button" class="ambient-control">Cancel</button>
              <button id="today-widget-editor-save" type="button" class="ambient-control ambient-control--primary">Save layout</button>
            </footer>
          </section>
          <div id="milestone-celebration" class="milestone-celebration" role="dialog" aria-modal="true" aria-labelledby="milestone-celebration-heading" hidden>
            <div class="milestone-celebration-confetti" aria-hidden="true">
              <span></span><span></span><span></span><span></span><span></span><span></span>
              <span></span><span></span><span></span><span></span><span></span><span></span>
            </div>
            <div class="milestone-celebration-card">
              <span class="milestone-celebration-symbol" aria-hidden="true"><i data-i="party-popper" data-s="40"></i></span>
              <p class="milestone-celebration-kicker">Milestone reached</p>
              <h2 id="milestone-celebration-heading"></h2>
              <button id="milestone-celebration-close" type="button" class="ambient-control ambient-control--primary">Continue</button>
            </div>
          </div>
        </div>
    `;
    return root.firstElementChild;
}

