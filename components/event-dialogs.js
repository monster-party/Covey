export function mountEventDialogs(root) {
    if (!root) throw new Error("Dialog root is missing.");
    root.innerHTML = `
        <div
            id="sheet"
            class="hidden fixed inset-0 z-20 bg-black/50 items-center justify-center p-4"
            style="
                padding-top: calc(env(safe-area-inset-top, 0px) + 1rem);
                padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 1rem);
            "
        >
            <div
                id="settings-panel"
                class="bg-card border border-line rounded-2xl p-4 w-full max-w-md max-h-full flex flex-col"
            >
                <div class="flex items-center justify-between mb-2">
                    <h2 id="sd" class="text-lg font-medium"></h2>
                    <button
                        id="close"
                        class="settings-icon-button grid place-items-center text-mute"
                        aria-label="Close"
                    >
                        <i data-i="x"></i>
                    </button>
                </div>
                <div id="list" class="min-h-0 overflow-y-auto"></div>
                <div class="grid grid-cols-2 gap-2 mt-3">
                    <div
                        id="kindsel"
                        class="col-span-2 flex rounded-full border border-line bg-bg p-0.5"
                    ></div>
                    <label
                        id="calendar-target-wrap"
                        class="hidden col-span-2 text-xs text-mute"
                    >
                        Add event to
                        <select
                            id="calendar-target"
                            aria-label="Add event to calendar"
                            class="mt-1 w-full bg-bg border border-line rounded-lg p-2 text-ink"
                        ></select>
                    </label>
                    <div class="voice-field col-span-2">
                        <input
                            id="title"
                            class="settings-field min-w-0"
                            placeholder="Add an event"
                            maxlength="80"
                        />
                        <button id="event-voice" type="button" class="voice-field-button" aria-label="Dictate event title" title="Dictate event title" hidden>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5m-4 0h8"/></svg>
                        </button>
                    </div>
                    <label
                        id="timewrap"
                        class="text-xs text-mute"
                        >Start time<input
                            id="time"
                            type="time"
                            aria-label="Start time"
                            class="mt-1 w-full bg-bg border border-line rounded-lg p-2 text-ink"
                    /></label>
                    <label
                        id="endtimewrap"
                        class="text-xs text-mute"
                        >End time<input
                            id="endtime"
                            type="time"
                            aria-label="End time"
                            class="mt-1 w-full bg-bg border border-line rounded-lg p-2 text-ink"
                    /></label>
                    <div
                        id="who-wrap"
                        class="hidden col-span-2 text-xs text-mute"
                    >
                        <span>People</span>
                        <div
                            id="who-options"
                            class="mt-1 flex flex-wrap gap-2"
                            role="group"
                            aria-label="People for this event"
                        ></div>
                    </div>
                    <button
                        id="go"
                        aria-busy="false"
                        class="settings-button settings-button-primary col-span-2 w-full gap-2 disabled:cursor-wait disabled:opacity-60"
                    >
                        <span id="go-label">Add</span>
                        <span
                            id="go-progress"
                            class="hidden flex items-center justify-center gap-2"
                        >
                            <svg
                                class="h-4 w-4 animate-spin"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                            >
                                <circle
                                    cx="12"
                                    cy="12"
                                    r="9"
                                    stroke="currentColor"
                                    stroke-opacity="0.25"
                                    stroke-width="3"
                                />
                                <path
                                    d="M21 12a9 9 0 0 0-9-9"
                                    stroke="currentColor"
                                    stroke-width="3"
                                    stroke-linecap="round"
                                />
                            </svg>
                            <span id="go-progress-label">Saving…</span>
                        </span>
                    </button>
                </div>
                <p class="status text-xs text-accent mt-2 min-h-4"></p>
            </div>
        </div>

        <div
            id="task-composer"
            class="hidden fixed inset-0 z-30 bg-black/50 items-center justify-center p-4"
            style="
                padding-top: calc(env(safe-area-inset-top, 0px) + 1rem);
                padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 1rem);
            "
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="task-composer-title"
                class="bg-card border border-line rounded-2xl p-4 w-full max-w-md max-h-full flex flex-col"
            >
                <div class="flex items-center justify-between gap-3 mb-3 shrink-0">
                    <h2 id="task-composer-title" class="text-lg font-medium">Add a task</h2>
                    <button
                        id="task-composer-close"
                        type="button"
                        class="settings-icon-button grid place-items-center text-mute shrink-0"
                        aria-label="Close task composer"
                    ><i data-i="x"></i></button>
                </div>
                <form id="task-composer-form" class="task-composer-form">
                    <div class="task-voice-field-block">
                        <label for="task-title">Task</label>
                        <span class="voice-field"><input id="task-title" class="settings-field" maxlength="120" autocomplete="off" placeholder="What needs to be done?" required /><button id="task-title-voice" type="button" class="voice-field-button" aria-label="Dictate task title" title="Dictate task title" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5m-4 0h8"/></svg></button></span>
                    </div>
                    <div class="task-composer-schedule">
                        <div class="task-schedule-actions" aria-label="Optional task schedule">
                            <button id="task-add-time" type="button" class="task-schedule-add"><i data-i="clock" data-s="15"></i><span>Add time</span></button>
                            <button id="task-add-date" type="button" class="task-schedule-add"><i data-i="calendar" data-s="15"></i><span>Add date</span></button>
                        </div>
                        <div id="task-due-date-field" class="task-schedule-field" hidden>
                            <label><span>Due date</span><input id="task-due-date" class="settings-field" type="date" /></label>
                            <button id="task-clear-date" type="button" class="task-schedule-clear" aria-label="Remove due date"><i data-i="x" data-s="16"></i></button>
                        </div>
                        <div id="task-due-time-field" class="task-schedule-field" hidden>
                            <label><span>Time</span><input id="task-due-time" class="settings-field" type="time" /></label>
                            <button id="task-clear-time" type="button" class="task-schedule-clear" aria-label="Remove due time"><i data-i="x" data-s="16"></i></button>
                        </div>
                    </div>
                    <div class="task-voice-field-block">
                        <label for="task-notes">Notes <small>Optional</small></label>
                        <span class="voice-field voice-field-notes"><textarea id="task-notes" maxlength="1000" rows="3" placeholder="Add a little context"></textarea><button id="task-notes-voice" type="button" class="voice-field-button" aria-label="Dictate task notes" title="Dictate task notes" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5m-4 0h8"/></svg></button></span>
                    </div>
                    <fieldset class="task-assignee-fieldset">
                        <legend>Assign to <small>Optional</small></legend>
                        <div id="task-assignees" class="task-assignee-options" aria-label="People assigned to this task"></div>
                    </fieldset>
                    <div class="task-composer-actions">
                        <button id="task-create" type="submit" class="settings-button settings-button-primary task-create-button">Add task</button>
                    </div>
                    <p id="task-create-status" class="task-create-status" role="status"></p>
                </form>
            </section>
        </div>

        <div
            id="event-detail"
            class="hidden fixed inset-0 z-30 bg-black/50 items-center justify-center p-4"
            style="
                padding-top: calc(env(safe-area-inset-top, 0px) + 1rem);
                padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 1rem);
            "
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="event-detail-title"
                class="bg-card border border-line rounded-2xl p-4 w-full max-w-md max-h-full flex flex-col"
            >
                <div class="flex items-center justify-between gap-3 mb-3 shrink-0">
                    <h2 id="event-detail-title" class="text-lg font-medium truncate"></h2>
                    <button
                        id="event-detail-close"
                        class="settings-icon-button grid place-items-center text-mute shrink-0"
                        aria-label="Close event details"
                    ><i data-i="x"></i></button>
                </div>
                <div id="event-detail-content" class="min-h-0 overflow-y-auto"></div>
            </section>
        </div>
    `;
    return root.firstElementChild;
}

