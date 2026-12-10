            /*
             * Covey theme bootstrap.
             *
             * This file is loaded synchronously in the document head so the
             * saved palette, color mode, and text size are applied before the
             * page is painted. The public GT object is consumed by app.js for
             * runtime theme changes and appearance settings.
             */
            window.GT = (function () {
                // Each palette supplies CSS custom-property values for both modes.
                var T = {
                    sand: {
                        n: "Sand",
                        light: {
                            bg: "#f4efe8",
                            card: "#ffffff",
                            ink: "#2b2622",
                            mute: "#8a8178",
                            line: "#e8e2d9",
                            accent: "#c8553d",
                            on: "#ffffff",
                        },
                        dark: {
                            bg: "#151211",
                            card: "#26221f",
                            ink: "#f5f0ea",
                            mute: "#a39b92",
                            line: "#3b3632",
                            accent: "#e2725b",
                            on: "#1f1612",
                        },
                    },
                    ocean: {
                        n: "Ocean",
                        light: {
                            bg: "#e8f1f6",
                            card: "#ffffff",
                            ink: "#1d2b36",
                            mute: "#6b8090",
                            line: "#d5e2ea",
                            accent: "#2a749c",
                            on: "#ffffff",
                        },
                        dark: {
                            bg: "#0e1a22",
                            card: "#17262f",
                            ink: "#e8f2f8",
                            mute: "#8fa7b6",
                            line: "#28404d",
                            accent: "#4fb0dc",
                            on: "#0b1820",
                        },
                    },
                    forest: {
                        n: "Forest",
                        light: {
                            bg: "#edf2ea",
                            card: "#ffffff",
                            ink: "#1f2a1f",
                            mute: "#71806f",
                            line: "#dbe4d7",
                            accent: "#3f7d4e",
                            on: "#ffffff",
                        },
                        dark: {
                            bg: "#0f1811",
                            card: "#182319",
                            ink: "#ecf4ec",
                            mute: "#8fa58f",
                            line: "#2b3d2d",
                            accent: "#6bc17f",
                            on: "#0f1a12",
                        },
                    },
                    blossom: {
                        n: "Blossom",
                        light: {
                            bg: "#f8eef1",
                            card: "#ffffff",
                            ink: "#2e2226",
                            mute: "#8f7a82",
                            line: "#efdde3",
                            accent: "#c2456f",
                            on: "#ffffff",
                        },
                        dark: {
                            bg: "#1a1014",
                            card: "#2a1a20",
                            ink: "#f8ecf0",
                            mute: "#b09aa3",
                            line: "#4a2f39",
                            accent: "#ee7fa0",
                            on: "#22101a",
                        },
                    },
                    slate: {
                        n: "Slate",
                        light: {
                            bg: "#eceff4",
                            card: "#ffffff",
                            ink: "#1e2430",
                            mute: "#6b7488",
                            line: "#dbe0ea",
                            accent: "#4f5bd5",
                            on: "#ffffff",
                        },
                        dark: {
                            bg: "#0f1218",
                            card: "#191e28",
                            ink: "#eef1f7",
                            mute: "#8b94a8",
                            line: "#2c3444",
                            accent: "#8a94f0",
                            on: "#0f1220",
                        },
                    },
                    amber: {
                        n: "Amber",
                        light: {
                            bg: "#faf0e0",
                            card: "#ffffff",
                            ink: "#2d2416",
                            mute: "#8c7a5e",
                            line: "#efe0c4",
                            accent: "#b5650a",
                            on: "#ffffff",
                        },
                        dark: {
                            bg: "#17110a",
                            card: "#251b10",
                            ink: "#faf0e0",
                            mute: "#b09b7a",
                            line: "#443421",
                            accent: "#f0a13a",
                            on: "#1c1206",
                        },
                    },
                    christmas: {
                        n: "Christmas",
                        light: {
                            bg: "#e7f0e9",
                            card: "#fbfdf9",
                            ink: "#183329",
                            mute: "#60766d",
                            line: "#cfddd3",
                            accent: "#b6413c",
                            on: "#ffffff",
                        },
                        dark: {
                            bg: "#0d1914",
                            card: "#17271f",
                            ink: "#edf6ef",
                            mute: "#9bb2a5",
                            line: "#294136",
                            accent: "#e2746e",
                            on: "#24100f",
                        },
                    },
                };
                function validHex(value) {
                    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
                }
                function hexToRgb(hex) {
                    return {
                        r: parseInt(hex.slice(1, 3), 16),
                        g: parseInt(hex.slice(3, 5), 16),
                        b: parseInt(hex.slice(5, 7), 16),
                    };
                }
                function rgbToHex(rgb) {
                    return "#" + [rgb.r, rgb.g, rgb.b]
                        .map(function (value) {
                            return Math.round(Math.max(0, Math.min(255, value)))
                                .toString(16)
                                .padStart(2, "0");
                        })
                        .join("");
                }
                function mix(a, b, amount) {
                    var first = hexToRgb(a), second = hexToRgb(b);
                    return rgbToHex({
                        r: first.r + (second.r - first.r) * amount,
                        g: first.g + (second.g - first.g) * amount,
                        b: first.b + (second.b - first.b) * amount,
                    });
                }
                function luminance(hex) {
                    var rgb = hexToRgb(hex);
                    var channels = [rgb.r, rgb.g, rgb.b].map(function (value) {
                        value /= 255;
                        return value <= 0.03928
                            ? value / 12.92
                            : Math.pow((value + 0.055) / 1.055, 2.4);
                    });
                    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
                }
                function createCustomTheme(lightPrimary, darkPrimary, name) {
                    lightPrimary = validHex(lightPrimary) ? lightPrimary.toLowerCase() : "#4f5bd5";
                    darkPrimary = validHex(darkPrimary) ? darkPrimary.toLowerCase() : "#8a94f0";
                    return {
                        n: typeof name === "string" && name.trim()
                            ? name.trim().slice(0, 30)
                            : "Custom",
                        light: {
                            bg: mix(lightPrimary, "#ffffff", 0.89),
                            card: mix(lightPrimary, "#ffffff", 0.97),
                            ink: mix(lightPrimary, "#101114", 0.86),
                            mute: mix(lightPrimary, "#68707a", 0.74),
                            line: mix(lightPrimary, "#ffffff", 0.78),
                            accent: lightPrimary,
                            on: luminance(lightPrimary) > 0.43 ? "#17201d" : "#ffffff",
                        },
                        dark: {
                            bg: mix(darkPrimary, "#080a0d", 0.9),
                            card: mix(darkPrimary, "#11151a", 0.82),
                            ink: mix(darkPrimary, "#ffffff", 0.88),
                            mute: mix(darkPrimary, "#b4bbc4", 0.72),
                            line: mix(darkPrimary, "#29313a", 0.67),
                            accent: darkPrimary,
                            on: luminance(darkPrimary) > 0.43 ? "#101419" : "#ffffff",
                        },
                    };
                }
                // Apply a palette and mode directly to the document root.
                function apply(p, m) {
                    p = T.hasOwnProperty(p) ? p : "sand";
                    var t = T[p][m],
                        r = document.documentElement,
                        themeKey = p.indexOf("custom:") === 0 ? "custom" : p;
                    for (var k in t) r.style.setProperty("--" + k, t[k]);
                    r.dataset.theme = m;
                    r.dataset.ambientTheme = themeKey;
                    r.dataset.ambientMode = m;
                    r.dataset.occasionTheme =
                        p === "christmas" ? "christmas" : "none";
                }
                function mm(x) {
                    var a = x.split(":");
                    return +a[0] * 60 + +a[1];
                }
                // Resolve an overnight or same-day dark-mode schedule.
                function sched(f, t, d) {
                    d = d || new Date();
                    var n = d.getHours() * 60 + d.getMinutes(),
                        a = mm(f),
                        b = mm(t);
                    return (a > b ? n >= a || n < b : n >= a && n < b)
                        ? "dark"
                        : "light";
                }
                // Read persisted appearance preferences defensively; storage can
                // be unavailable in private browsing or restricted environments.
                var s = {},
                    man = null;
                try {
                    s = JSON.parse(
                        localStorage.getItem("gaggle-settings") || "{}",
                    );
                } catch (e) {}
                if (Array.isArray(s.customThemes))
                    s.customThemes.forEach(function (theme) {
                        if (
                            theme &&
                            /^[a-z0-9-]{1,40}$/i.test(theme.id) &&
                            validHex(theme.lightPrimary) &&
                            validHex(theme.darkPrimary)
                        )
                            T["custom:" + theme.id] = createCustomTheme(
                                theme.lightPrimary,
                                theme.darkPrimary,
                                theme.name,
                            );
                    });
                else if (
                    s.customTheme &&
                    validHex(s.customTheme.lightPrimary) &&
                    validHex(s.customTheme.darkPrimary)
                )
                    T.custom = createCustomTheme(
                        s.customTheme.lightPrimary,
                        s.customTheme.darkPrimary,
                        s.customTheme.name,
                    );
                try {
                    man = localStorage.getItem("gaggle-theme");
                } catch (e) {}
                var sys = matchMedia("(prefers-color-scheme: dark)").matches
                    ? "dark"
                    : "light";
                var TX = { sm: 14, md: 16, lg: 18, xl: 20 };
                // Text size is represented as the root font size so rem-based UI
                // and the calendar layout scale together.
                function setText(k) {
                    document.documentElement.style.fontSize =
                        (TX.hasOwnProperty(k) ? TX[k] : 16) + "px";
                }
                setText(s.text);
                var re = /^\d\d:\d\d$/;
                apply(
                    s.occasionTheme === "christmas"
                        ? "christmas"
                        : s.palette || "sand",
                    s.auto
                        ? sched(
                              re.test(s.darkFrom) ? s.darkFrom : "19:00",
                              re.test(s.darkTo) ? s.darkTo : "07:00",
                          )
                        : man === "light" || man === "dark"
                          ? man
                          : sys,
                );
                return {
                    T: T,
                    TX: TX,
                    apply: apply,
                    sched: sched,
                    setText: setText,
                    createCustomTheme: createCustomTheme,
                };
            })();
