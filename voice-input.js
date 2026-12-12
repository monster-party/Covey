export function mountVoiceInput({ onTranscript } = {}) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const nativeSpeech = typeof window.CoveyNative?.startVoiceInput === "function";
    const available = nativeSpeech || (window.isSecureContext && !!SpeechRecognition);
    let active = null;

    function reset(session) {
        session.button.setAttribute("aria-pressed", "false");
        session.button.setAttribute("aria-label", session.label);
        session.button.title = session.label;
    }

    function stop() {
        if (!active) return;
        const session = active;
        active = null;
        reset(session);
        session.recognition?.abort();
    }

    function complete(transcript = "", error = "") {
        if (!active) return;
        const session = active;
        active = null;
        reset(session);
        const text = String(transcript || "").trim();
        if (text && session.field.isConnected && !session.field.closest(".hidden")) {
            let interpretation = {};
            try { interpretation = onTranscript?.(session.field.id, text) || {}; }
            catch { /* Keep the transcript editable if parsing fails. */ }
            const dictatedText = interpretation.text ?? text;
            const separator = session.field.value.trim() && dictatedText ? " " : "";
            const maxLength = session.field.maxLength > 0 ? session.field.maxLength : Infinity;
            session.field.value = (session.field.value.trimEnd() + separator + dictatedText).slice(0, maxLength);
            session.field.dispatchEvent(new Event("input", { bubbles: true }));
            session.field.focus();
            session.status.textContent = interpretation.message || "Added from speech. Review before saving.";
        } else if (error) {
            session.status.textContent = error;
        } else {
            session.status.textContent = "No speech captured. Try again.";
        }
    }

    window.CoveyVoiceInput = { receive: complete };
    for (const [buttonId, fieldId, statusSelector] of [
        ["event-voice", "title", "#sheet .status"],
        ["task-title-voice", "task-title", "#task-create-status"],
        ["task-notes-voice", "task-notes", "#task-create-status"],
    ]) {
        const button = document.getElementById(buttonId);
        if (!button) continue;
        button.hidden = !available;
        if (!available) continue;
        const field = document.getElementById(fieldId);
        const status = document.querySelector(statusSelector);
        const label = button.getAttribute("aria-label");
        button.setAttribute("aria-pressed", "false");
        button.addEventListener("click", () => {
            if (active?.button === button) {
                stop();
                status.textContent = "Dictation stopped.";
                return;
            }
            stop();
            const session = { button, field, status, label, recognition: null };
            active = session;
            button.setAttribute("aria-pressed", "true");
            button.setAttribute("aria-label", "Stop dictation");
            button.title = "Stop dictation";
            status.textContent = "Listening…";
            if (nativeSpeech) {
                try { window.CoveyNative.startVoiceInput(); }
                catch { complete("", "Speech input is unavailable on this device."); }
                return;
            }
            try {
                const recognition = new SpeechRecognition();
                session.recognition = recognition;
                recognition.lang = navigator.language || "en-US";
                recognition.interimResults = false;
                recognition.continuous = false;
                recognition.onresult = (event) => {
                    if (active !== session) return;
                    const text = Array.from(event.results)
                        .filter((result) => result.isFinal)
                        .map((result) => result[0]?.transcript || "")
                        .join(" ");
                    if (text) complete(text);
                };
                recognition.onerror = (event) => {
                    if (active === session) complete("", event.error === "not-allowed"
                        ? "Allow microphone access to dictate."
                        : "Speech input could not start. Try again.");
                };
                recognition.onend = () => { if (active === session) complete(); };
                recognition.start();
            } catch {
                complete("", "Speech input is unavailable in this browser.");
            }
        });
    }
    return { stop };
}
