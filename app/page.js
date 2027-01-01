// What the app asks of the browser. Nothing here sends anything anywhere.
window.page = (() => {
  const shell = document.getElementById("shell"), note = document.getElementById("note");
  const pt = navigator.language.toLowerCase().startsWith("pt");
  const say = (en, other) => { note.textContent = pt ? other : en; note.hidden = false; };
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let timer = 0, lock = null, awake = false;

  const hold = async () => { try { if (awake && !lock && document.visibilityState === "visible") { lock = await navigator.wakeLock.request("screen"); lock.onrelease = () => { lock = null; }; if (!awake) lock.release(); } } catch { /* The screen may turn off. */ } };
  document.addEventListener("visibilitychange", hold);

  // On an iPhone the browser forgets a page that is not visited for a week, but not one on the Home Screen.
  // The two keep their data apart, so this comes before anything is typed.
  const first = document.getElementById("first"), stay = document.getElementById("stay");
  const saved = () => { try { return Object.keys(localStorage).some(k => k.startsWith("fitnchill")); } catch { return false; } };
  if (apple && !navigator.standalone && !saved()) {
    for (const x of first.querySelectorAll("[lang]")) x.hidden = (x.lang === "pt") !== pt;
    stay.textContent = pt ? "Continuar aqui" : "Continue here";
    stay.onclick = () => { first.hidden = true; document.getElementById("canvas").focus(); };
    first.hidden = false;
  }

  // Two open pages would save over each other, so only the newest one goes on.
  const others = "BroadcastChannel" in window ? new BroadcastChannel("fitnchill") : null;
  let stopped = false;
  if (others) {
    others.onmessage = () => {
      stopped = true;
      shell.inert = true;
      shell.style.visibility = "hidden";
      say("FitNChill is open in another tab. Reload this page to use it here.", "A FitNChill está aberta noutro separador. Recarrega esta página para a usares aqui.");
    };
    others.postMessage("here");
  }

  return {
    read: key => { try { return localStorage.getItem(key) ?? undefined; } catch { return undefined; } },
    write: (key, text) => {
      if (stopped) return false;
      try { localStorage.setItem(key, text); navigator.storage?.persist?.().catch(() => {}); return true; } catch { return false; }
    },
    remove: key => { try { localStorage.removeItem(key); } catch { /* Nothing was there. */ } },
    // "?lang=pt" shows it in that language, for trying it out.
    language: () => new URLSearchParams(location.search).get("lang") || navigator.language || "en",
    can_vibrate: () => "vibrate" in navigator && navigator.maxTouchPoints > 0,
    vibrate_in: ms => { clearTimeout(timer); if (ms > 0) timer = setTimeout(() => navigator.vibrate?.([300, 150, 300]), ms); },
    keep_awake: on => { awake = on; if (on) hold(); else lock?.release(); },
    save_file: async (name, text, done) => {
      const file = new File([text], name, { type: "application/json" });
      // On an iPhone the usual way to save a file is the share sheet.
      if (apple && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return done(1); } catch (e) { return done(e.name === "AbortError" ? 3 : 2); }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = name;
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); done(1); }, 300);
    },
    open_file: done => {
      const pick = document.createElement("input");
      pick.type = "file";
      pick.accept = ".json,application/json";
      pick.hidden = true;
      document.body.append(pick);
      const end = (result, text) => { pick.remove(); done(result, text); };
      pick.oncancel = () => end(3, "");
      pick.onchange = async () => {
        try { const f = pick.files[0]; if (f.size > 4e6) throw 0; end(1, await f.text()); } catch { end(2, ""); }
      };
      pick.click();
    },
    on_keyboard: changed => {
      const v = window.visualViewport;
      if (!v) return;
      const look = () => {
        // Smaller changes are the browser's own bars.
        const covered = Math.round(innerHeight - v.height * v.scale);
        window.scrollTo(0, 0);
        changed(covered > 120 ? covered : 0);
      };
      v.addEventListener("resize", look);
    },
    failed: why => { console.error(why); shell.hidden = true; say("FitNChill could not start in this browser. Your data is safe.", "A FitNChill não conseguiu abrir neste navegador. Os teus dados estão seguros."); },
    ready: () => { note.hidden = true; },
  };
})();
