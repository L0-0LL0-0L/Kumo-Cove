import morning from "./morning.webp?inline";
import game from "./game.webp?inline";
import rainy from "./rainy.webp?inline";
import dark from "./dark.webp?inline";
import evening from "./evening.webp?inline";
import dawn from "./dawn.webp?inline";
import "./style.css";
import panda from "./panda.svg?inline";
import { Simulation } from "./sim";
import { CoveAudio } from "./audio";
import { renderIsland } from "./engine";
import { formatHour, isNight, type TimePreset } from "./clock";
import { WEATHER_LABEL, type WeatherChoice } from "./weather";
import { causewayOpen } from "./world";
import { loadSave, writeSave } from "./persist";
import { CHAPTERS, TWIN_NAME, TWIN_ABOUT, feelingLine } from "./story";
import { icon } from "./icons";
import type { TwinId } from "./types";
const $ = (id: string) => document.getElementById(id)!;
const button = (id: string) => $(id) as HTMLButtonElement;
const dialog = document.querySelector("dialog")!,
  canvas = document.querySelector("canvas")!;
const voice = new CoveAudio();
let sim = new Simulation();
try {
  const save = loadSave(localStorage);
  if (save) sim.restore(save);
} catch {
  sim = new Simulation();
}
const save = () => {
  try {
    writeSave(localStorage, sim.serialize());
  } catch {}
};
const esc = (v: unknown) =>
  String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
let toast = 0,
  poster = "";
function notify(line: string, ms = 2400) {
  $("status").textContent = line;
  $("status").hidden = false;
  window.clearTimeout(toast);
  toast = window.setTimeout(() => ($("status").hidden = true), ms);
}
for (const id of ["close", "bell", "journal", "sound", "help", "reset", "map", "hide", "show"])
  $(id).insertAdjacentHTML("afterbegin", icon(id === "sound" ? "muted" : id));
const face = '<span class="portrait"><img alt="" src="' + panda + '"></span>';
for (const id of ["nori", "miso"] as const) $(id).insertAdjacentHTML("afterbegin", face);
const engine = renderIsland(canvas, sim, interact);
let section = "",
  part = 0,
  tab = "story",
  lastMemory = -1,
  away = 0;
try {
  part = Math.max(
    0,
    Math.min(CHAPTERS.length - 1, Math.floor(Number(localStorage.getItem("nori-page")) || 0)),
  );
} catch {}
if (!engine) {
  $("fallback").hidden = false;
  canvas.hidden = true;
  $("map").hidden = $("reset").hidden = true;
}
function interact(key: string) {
  if (key === "bell") {
    const n = sim.tapBell();
    engine?.ring();
    voice.bell();
    $("bell").classList.add("call");
    notify(n === 1 ? "One tap. Tap again to call them." : "Two taps. I’m here.", n === 1 ? 2350 : 2600);
    setTimeout(() => $("bell").classList.remove("call"), 400);
  } else if (key === "miso" || key === "nori") {
    sim.poke(key);
    if (sim.twin(key).posture === "curl") {
      notify(TWIN_NAME[key] + " stirs in his sleep.");
      return;
    }
    notify(key === "miso" ? "Miso says hello!" : "A shy hello from Nori");
  }
}
function dismiss() {
  if (dialog.open) dialog.close();
  section = "";
}
function open(name: string, title: string, mark: string) {
  section = name;
  dialog.className = name;
  dialog.scrollTop = 0;
  $("heading").innerHTML = mark + "<h2>" + title + "</h2>";
  $("page").innerHTML = $("tabs").innerHTML = "";
  if (!dialog.open) dialog.showModal();
}
function weather() {
  open("weather", "Island sky", icon(sim.weatherKind));
  const options = (group: string, list: string[], labels: string[], selected: string) =>
    '<div class="choice">' +
    list
      .map(
        (k, i) =>
          "<button data-" +
          group +
          '="' +
          k +
          '" aria-pressed="' +
          (k === selected) +
          '">' +
          icon(k) +
          labels[i] +
          "</button>",
      )
      .join("") +
    "</div>";
  $("page").innerHTML =
    "<label>Weather</label>" +
    options(
      "weather",
      ["auto", "clear", "breezy", "rain"],
      ["Auto", "Sun", "Breeze", "Rain"],
      sim.weatherChoice,
    ) +
    "<label>Time of day</label>" +
    options(
      "time",
      ["sunrise", "noon", "sunset", "night"],
      ["Dawn", "Noon", "Sunset", "Night"],
      sim.timeChoice ?? "auto",
    ) +
    '<p id="skyinfo"></p><button class="primary" id="auto">Resume natural cycle</button>';
  document.querySelectorAll<HTMLButtonElement>("button[data-weather]").forEach(
    (b) =>
      (b.onclick = () => {
        sim.setWeather(b.dataset.weather as WeatherChoice);
        dismiss();
        hud();
      }),
  );
  document.querySelectorAll<HTMLButtonElement>("button[data-time]").forEach(
    (b) =>
      (b.onclick = () => {
        sim.setTime(b.dataset.time as TimePreset);
        dismiss();
        hud();
      }),
  );
  $("auto").onclick = () => {
    sim.resumeNatural();
    dismiss();
    hud();
  };
  hud();
}
function diary() {
  open("journal", "Nori &amp; Miso", icon("journal"));
  lastMemory = -1;
  $("tabs").innerHTML = ["story", "memories"]
    .map(
      (id, i) =>
        '<button data-tab="' +
        id +
        '" aria-pressed="' +
        (id === tab) +
        '">' +
        ["Their story", "Memories"][i] +
        "</button>",
    )
    .join("");
  document.querySelectorAll<HTMLButtonElement>("button[data-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        tab = b.dataset.tab!;
        diary();
      }),
  );
  if (tab === "memories") {
    memories();
    return;
  }
  const c = CHAPTERS[part];
  $("page").innerHTML =
    '<div class="eyebrow">Bellwake Island · ' +
    c.voice +
    " · " +
    (part + 1) +
    " / " +
    CHAPTERS.length +
    "</div><h3>" +
    c.title +
    "</h3>" +
    c.body
      .split("\n\n")
      .map((p) => "<p>" + esc(p) + "</p>")
      .join("") +
    '<div class="turn"><button id="prev" class="prev" ' +
    (part ? "" : "disabled") +
    '>Back</button><div id="pages">' +
    CHAPTERS.map(
      (v, i) =>
        '<button data-part="' +
        i +
        '" aria-current="' +
        (i === part) +
        '" aria-label="' +
        v.title +
        '"></button>',
    ).join("") +
    '</div><button id="next" class="next">' +
    (part === CHAPTERS.length - 1 ? "Finish" : "Next") +
    "</button></div>";
  const turn = (n: number) => {
    if (n >= CHAPTERS.length) {
      part = 0;
      dismiss();
    } else {
      part = n;
      diary();
      $("next").focus({ preventScroll: true });
    }
    try {
      localStorage.setItem("nori-page", String(part));
    } catch {}
  };
  $("next").onclick = () => turn(part + 1);
  $("prev").onclick = () => turn(part - 1);
  document
    .querySelectorAll<HTMLButtonElement>("button[data-part]")
    .forEach((b) => (b.onclick = () => turn(Number(b.dataset.part))));
}
function memories() {
  const id = sim.memories.at(-1)?.id ?? 0;
  if (id === lastMemory) return;
  lastMemory = id;
  const list = [...sim.memories]
    .reverse()
    .map(
      (m) =>
        '<div class="entry ' +
        m.who +
        '"><span class="small">' +
        TWIN_NAME[m.who] +
        " · Day " +
        (m.day + 1) +
        " · " +
        formatHour(m.hour) +
        "</span><p>" +
        esc(m.text) +
        "</p></div>",
    )
    .join("");
  $("page").innerHTML =
    list ||
    "<h3>The first page is still dry.</h3><p>Stay for their first game of catch or tap the bell twice. Nori and Miso will remember little things that happened here.</p>";
}
function profile(id: TwinId) {
  open(id, TWIN_NAME[id], face);
  $("page").innerHTML =
    "<p>" +
    TWIN_ABOUT[id] +
    '</p><div class="mood"><p id="feeling"></p></div>' +
    (["hunger", "energy", "warmth", "play", "bond"] as const)
      .map(
        (k, i) =>
          '<div class="meter"><span>' +
          ["Belly", "Energy", "Warmth", "Play", "Bond"][i] +
          '</span><div><i id="bar-' +
          k +
          '"></i></div><strong id="stat-' +
          k +
          '"></strong></div>',
      )
      .join("") +
    '<button class="primary" id="wave">Say hello to ' +
    TWIN_NAME[id] +
    "</button>";
  $("wave").onclick = () => {
    dismiss();
    interact(id);
  };
  hud();
}
function help() {
  open("guide", "Bellwake Island", icon("help"));
  $("page").innerHTML =
    '<h3>Two taps mean “I’m here.”</h3><p>Ring the brass bell twice within two seconds. Wherever they are, Nori and Miso will look for each other.</p><p>Tap either cub to say hello. Their names open a page about how each is feeling. They choose when to play, forage, shelter and sleep.</p><p>Drag to look around. Pinch or scroll to zoom. The map shows the whole island. Tap it again to follow the brothers.</p><p>One island day lasts twelve minutes. Tap the clock to change the sky or the hour. Their memories stay in this browser.</p><button class="primary" id="read">Read their story</button>';
  $("read").onclick = () => {
    tab = "story";
    diary();
  };
}
$("journal").onclick = diary;
$("time").onclick = weather;
$("help").onclick = help;
$("close").onclick = dismiss;
dialog.addEventListener("cancel", () => (section = ""));
dialog.addEventListener("click", (e) => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dismiss();
});
$("bell").onclick = () => interact("bell");
$("nori").onclick = () => profile("nori");
$("miso").onclick = () => profile("miso");
$("sound").onclick = async () => {
  try {
    await voice.toggle();
    $("sound").setAttribute("aria-pressed", String(voice.enabled));
    $("sound").innerHTML = icon(voice.enabled ? "sound" : "muted");
    $("sound").title = voice.enabled ? "Turn sound off" : "Turn sound on";
  } catch {
    notify("Sound is unavailable in this browser.");
  }
};
const updateMap = () => {
  const out = engine?.isFar;
  const label = out ? "Follow the twins" : "See the whole island";
  $("map").setAttribute("aria-label", label);
  $("map").title = label;
  $("map").innerHTML = icon(out ? "reset" : "map");
};
$("map").onclick = () => {
  engine?.overview();
  updateMap();
};
$("reset").onclick = () => {
  engine?.reset();
  updateMap();
};
const hide = (yes: boolean) => {
  $("ui").hidden = yes;
  $("show").hidden = !yes;
  $("status").hidden = true;
};
$("hide").onclick = () => hide(true);
$("show").onclick = () => hide(false);
window.addEventListener("keydown", (e) => {
  if (dialog.open) return;
  if (e.key === "Escape") {
    hide(false);
    engine?.reset();
    updateMap();
  }
  if (e.key.toLowerCase() === "h") hide(!$("ui").hidden);
  if (e.key.toLowerCase() === "b") interact("bell");
});
function hud() {
  const hour = formatHour(sim.hour),
    night = isNight(sim.hour);
  if (!engine) {
    const img = night
      ? dark
      : sim.weatherKind === "rain"
        ? rainy
        : sim.hour < 7.5
          ? dawn
          : sim.hour > 17
            ? evening
            : sim.activity === "toss"
              ? game
              : morning;
    if (poster !== img) {
      poster = img;
      $("fallback").style.backgroundImage = "url(" + img + ")";
    }
  }
  $("hour").textContent = hour;
  document.querySelector(".day")!.textContent = "Day " + (sim.day + 1);
  const code = night && sim.weatherKind === "clear" ? "night" : sim.weatherKind;
  if ($("weatherIcon").dataset.code !== code) {
    $("weatherIcon").innerHTML = icon(code);
    $("weatherIcon").dataset.code = code;
  }
  if ($("action").textContent !== sim.sentence) $("action").textContent = sim.sentence;
  if (section === "nori" || section === "miso") {
    const b = sim.twin(section);
    $("feeling").textContent = feelingLine(section, b.needs, sim.activity);
    for (const key of ["hunger", "energy", "warmth", "play", "bond"] as const) {
      const pct = Math.round(b.needs[key] * 100) + "%";
      $("bar-" + key).style.width = pct;
      $("stat-" + key).textContent = pct;
    }
  }
  if (section === "weather")
    $("skyinfo").textContent =
      "Day " +
      (sim.day + 1) +
      " · " +
      hour +
      " · " +
      WEATHER_LABEL[sim.weatherKind] +
      " · " +
      (causewayOpen(sim.tide) ? "Low tide, the path is open" : "Path under water");
  const mapLabel = engine?.isFar ? "Follow the twins" : "See the whole island";
  if (engine && $("map").getAttribute("aria-label") !== mapLabel) updateMap();
  if (section === "journal" && tab === "memories") memories();
  voice.update(sim);
}
let last = performance.now(),
  lastSave = last,
  display = -1;
function animate(t: number) {
  requestAnimationFrame(animate);
  if (document.hidden) return;
  const dt = Math.max(0.001, Math.min(0.65, (t - last) / 1000));
  last = t;
  let left = dt;
  while (left > 0.00001) {
    const d = Math.min(left, 1 / 40);
    sim.step(d);
    left -= d;
  }
  for (const e of sim.events.splice(0)) if (e.type === "catch") voice.catch();
  if (sim.elapsed - display > 0.2) {
    hud();
    display = sim.elapsed;
  }
  if (t - lastSave > 4000) {
    save();
    lastSave = t;
  }
  engine?.draw(dt);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    away = Date.now();
    save();
  } else if (away) {
    sim.catchUp((Date.now() - away) / 1000);
    away = 0;
    last = performance.now();
    hud();
  }
});
window.addEventListener("pagehide", save);
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  save();
  notify("Restoring the island…");
});
canvas.addEventListener("webglcontextrestored", () => location.reload());
hud();
requestAnimationFrame(animate);
