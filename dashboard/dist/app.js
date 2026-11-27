"use strict";
const $ = id => document.getElementById(id);
const integer = n => n.toLocaleString("en-US");
const kg = n => (n / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
const seconds = n => n ? `${(n / 1000).toFixed(2)} s` : "—";
let port = null, reader = null, readTask = null, stopping = false;
let report = null, signature = "", receivedAt = null, lastTraffic = 0;
const errorNames = [[1,"Weight"],[2,"IMU"],[4,"Assistance mechanism"],[8,"Communication"],[16,"FSR"],
  [32,"Final data / record limit"],[64,"Distance sensor"],[128,"Assistance"],[256,"Reference height"],[512,"Calibration"]];

function notice(text, error = false) {
  $("notice").textContent = text;
  $("notice").classList.toggle("error", error);
}
function advice(s) {
  if (!s.rec) return s.reps < 3 ? "Fewer than 3 reps · Suggestion deferred" : "Check measurement status · Suggestion deferred";
  return `${["", "Maintain weight", "Reduce weight", "Increase weight"][s.rec]} · Next set: ${kg(s.nextWeight)} kg × ${s.nextReps} reps`;
}
function render(r) {
  const data = { session: r.session, dropped: r.dropped, sets: r.sets.map(({cycle, ...s}) => s) };
  const next = JSON.stringify(data);
  notice("Report received. Showing your latest exported set group. Continue with new sets, then rerack and press keypad D again to publish the next group.");
  if (next === signature) return;
  signature = next; report = data; receivedAt = new Date();
  $("waiting").hidden = true; $("report").hidden = false;
  const sets = data.sets;
  const bad = sets.filter(s => s.invalid).length;
  $("report-meta").textContent = `Recording group ${r.session} · Received ${receivedAt.toLocaleTimeString("en-US")}${bad ? ` · ${bad} set(s) need review` : ""}`;
  $("total-sets").innerHTML = `${sets.length}<small>sets</small>`;
  $("total-reps").innerHTML = `${integer(sets.reduce((v,s) => v + s.reps, 0))}<small>reps</small>`;
  $("total-volume").innerHTML = `${kg(sets.reduce((v,s) => v + s.weight * s.reps, 0))}<small>kg-reps</small>`;
  $("assist-sets").innerHTML = `${sets.filter(s => s.assisted).length}<small>sets</small>`;
  $("overflow").hidden = !r.dropped;
  $("overflow").textContent = `STM2 exceeded its 32-set limit. ${r.dropped} later set(s) are excluded from this report and its totals.`;
  const peak = Math.max(1, ...sets.map(s => s.reps));
  $("rep-chart").innerHTML = sets.map((s,i) => `<div class="bar-column" aria-label="Set ${i+1}: ${s.reps} reps${s.invalid ? ', measurement needs review' : ''}"><strong>${s.reps}</strong><div class="bar ${s.invalid ? 'bad' : ''}" style="--height:${Math.max(3, s.reps / peak * 105)}px"></div><span class="bar-label">Set ${i+1}</span></div>`).join("");
  $("sets").innerHTML = sets.map((s,i) => {
    const status = s.assisted ? "Assistance" : s.invalid ? "Review measurement" : !s.reps ? "No repetitions" : s.reps < 3 ? "Insufficient data" : "Measured";
    const issues = errorNames.filter(([flag]) => s.invalid & flag).map(([,name]) => name);
    if (s.invalid & ~1023) issues.push("Unknown status");
    const cause = s.cause === 1 ? "Pedal" : s.cause >= 2 && s.cause <= 4 ? `FSR ${s.cause-1}` : "Device state";
    return `<article class="set"><div class="set-head"><h3>Set ${i+1}</h3><span class="badge ${s.invalid || s.reps < 3 ? 'bad' : ''}">${status}</span></div>
      <div class="set-main">${kg(s.weight)} kg <span>×</span> ${s.reps} reps</div>
      <dl class="details">
        <div><dt>Average ascent time</dt><dd>${seconds(s.avg)}</dd></div>
        <div><dt>Final ascent time</dt><dd>${seconds(s.last)}</dd></div>
        <div><dt>Maximum tilt</dt><dd>${s.invalid & (2|512) ? '—' : (s.tilt/10).toFixed(1)+'°'}</dd></div>
        <div><dt>Ascent-time increase</dt><dd>${s.rec && s.reps >= 3 && s.avg ? s.timeIncrease+'%' : '—'}</dd></div>
        <div><dt>Instability score</dt><dd>${s.rec ? s.score+' / 100' : 'Analysis deferred'}</dd></div>
        <div><dt>Assistance</dt><dd>${s.assisted ? cause : 'None'}</dd></div>
      </dl><p class="advice">${advice(s)}</p>${issues.length ? `<p class="issues">Review: ${issues.join(' · ')}</p>` : ''}</article>`;
  }).join("");
}
const receiver = new BenchReceiver(render);

async function readLoop(selected) {
  const decoder = new TextDecoder();
  try {
    reader = selected.readable.getReader();
    while (!stopping) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value?.length) {
        lastTraffic = Date.now();
        $("connection-state").textContent = "Receiving USB data";
        receiver.feed(decoder.decode(value, {stream: true}));
      }
    }
    if (!stopping) notice("Board disconnected. Check the cable and reconnect.", true);
  } catch {
    if (!stopping) notice("USB reception stopped. Check power and cable, then reconnect. The displayed report is retained.", true);
  } finally {
    if (reader) { reader.releaseLock(); reader = null; }
    await selected.close().catch(() => {});
    port = null; receiver.reset();
    $("connect").textContent = "Connect STM2"; $("connect").disabled = false;
    $("connection-state").textContent = "Board disconnected";
  }
}
$("connect").addEventListener("click", async () => {
  if (!navigator.serial || !window.isSecureContext) {
    notice("Run start.cmd and open its localhost address in Chrome or Edge.", true); return;
  }
  $("connect").disabled = true;
  if (port) {
    stopping = true;
    if (reader) await reader.cancel().catch(() => {});
    await readTask;
    notice("Disconnected. The displayed report is retained.");
    return;
  }
  let selected;
  try {
    selected = await navigator.serial.requestPort();
    await selected.open({baudRate:115200, dataBits:8, stopBits:1, parity:"none", flowControl:"none"});
    port = selected; stopping = false; lastTraffic = Date.now(); receiver.reset();
    $("connection-state").textContent = "USB connected · Awaiting report";
    $("connect").textContent = "Disconnect"; $("connect").disabled = false;
    notice("Connected. Rerack and press keypad D to publish recorded sets. You can keep training afterward.");
    readTask = readLoop(selected);
  } catch (e) {
    if (selected) await selected.close().catch(() => {});
    notice(e.name === "NotFoundError" ? "Port selection cancelled." : "Cannot open port. Select STM2 ST-LINK and close other serial monitors.", e.name !== "NotFoundError");
    $("connect").disabled = false;
  }
});
setInterval(() => {
  if (port && Date.now() - lastTraffic > 6000) $("connection-state").textContent = "No data · Check STM2";
}, 1000);
$("download").addEventListener("click", () => {
  if (!report) return;
  const blob = new Blob([JSON.stringify({receivedAt:receivedAt.toISOString(), weightUnit:"0.1 kg", timeUnit:"ms", tiltUnit:"0.1 degree", ...report},null,2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href=url; a.download=`smart-bench-${receivedAt.toISOString().replace(/[:.]/g,'-')}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
if (!navigator.serial || !window.isSecureContext) notice("For USB access, open this page on localhost in Chrome or Edge.", true);
