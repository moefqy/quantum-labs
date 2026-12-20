// QUANTUM LABS — qLDPC Serializer
// Handles URL serialization and deserialization for the qLDPC Simulator state.

export const QLDPCSerializer = (() => {
  "use strict";

  let pendingAnalyzeFrame = null;

  // Parse URL search parameters and restore the qLDPC simulator inputs and analysis.
  function initFromURL(simulator, QLDPCMath) {
    if (pendingAnalyzeFrame !== null) {
      cancelAnimationFrame(pendingAnalyzeFrame);
      pendingAnalyzeFrame = null;
    }
    const params = new URLSearchParams(window.location.search);
    const family = params.get("qldpc");
    if (!family || !QLDPCMath.CODE_FAMILIES[family]) return;

    // Clear previous inputs so loading a preset or URL leaves no stale values
    if (simulator.elements.h1Input) simulator.elements.h1Input.value = "";
    if (simulator.elements.h2Input) simulator.elements.h2Input.value = "";
    if (simulator.elements.lInput) simulator.elements.lInput.value = "";
    if (simulator.elements.mInput) simulator.elements.mInput.value = "";
    if (simulator.elements.aInput) simulator.elements.aInput.value = "";
    if (simulator.elements.bInput) simulator.elements.bInput.value = "";
    if (simulator.elements.hxInput) simulator.elements.hxInput.value = "";
    if (simulator.elements.hzInput) simulator.elements.hzInput.value = "";

    const famBtn = simulator.container?.querySelector(`[data-gate="${family}"]`);
    if (famBtn) famBtn.click();

    let shouldAnalyze = false;

    if (family === "hgp") {
      const h1 = params.get("h1");
      const h2 = params.get("h2");
      if (h1 && simulator.elements.h1Input) simulator.elements.h1Input.value = h1;
      if (h2 && simulator.elements.h2Input) simulator.elements.h2Input.value = h2;
      shouldAnalyze = Boolean(h1 && h2);
    } else if (family === "bb") {
      const l = params.get("l");
      const m = params.get("m");
      const a = params.get("a");
      const b = params.get("b");
      if (l && simulator.elements.lInput) simulator.elements.lInput.value = l;
      if (m && simulator.elements.mInput) simulator.elements.mInput.value = m;
      if (a && simulator.elements.aInput) simulator.elements.aInput.value = a;
      if (b && simulator.elements.bInput) simulator.elements.bInput.value = b;
      shouldAnalyze = Boolean(l && m && a && b);
    } else if (family === "custom") {
      const hx = params.get("hx");
      const hz = params.get("hz");
      if (hx && simulator.elements.hxInput) simulator.elements.hxInput.value = hx;
      if (hz && simulator.elements.hzInput) simulator.elements.hzInput.value = hz;
      shouldAnalyze = Boolean(hx && hz);
    }

    if (shouldAnalyze) {
      // Yield one frame so the modal/dropdown paints smoothly before running heavy GF(2)/ISD analysis
      pendingAnalyzeFrame = requestAnimationFrame(() => {
        pendingAnalyzeFrame = null;
        if (simulator.container?.isConnected) {
          simulator.handleAnalyze(false);
        }
      });
    }
  }

  // Serialize the active qLDPC simulator configuration into browser URL search parameters.
  function updateURL(simulator) {
    const family = simulator.state.family;
    if (!family) return;

    const params = new URLSearchParams();
    params.set("qldpc", family);

    if (family === "hgp") {
      const h1 = simulator.elements.h1Input?.value.trim();
      const h2 = simulator.elements.h2Input?.value.trim();
      if (h1) params.set("h1", h1);
      if (h2) params.set("h2", h2);
    } else if (family === "bb") {
      const l = simulator.elements.lInput?.value.trim();
      const m = simulator.elements.mInput?.value.trim();
      const a = simulator.elements.aInput?.value.trim();
      const b = simulator.elements.bInput?.value.trim();
      if (l) params.set("l", l);
      if (m) params.set("m", m);
      if (a) params.set("a", a);
      if (b) params.set("b", b);
    } else if (family === "custom") {
      const hx = simulator.elements.hxInput?.value.trim();
      const hz = simulator.elements.hzInput?.value.trim();
      if (hx) params.set("hx", hx);
      if (hz) params.set("hz", hz);
    }

    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, "", newUrl);
  }

  return {
    initFromURL,
    updateURL,
  };
})();
