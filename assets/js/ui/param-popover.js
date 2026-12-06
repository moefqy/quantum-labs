// QUANTUM LABS — Param Popover
// Manages the UI popover for editing parametric quantum gates.

import { GateMath } from "../core/math-renderer.js";
import { MatrixPopover } from "./matrix-popover.js";

export const ParamPopover = (() => {
  "use strict";

  let activeCleanup = null;

  function close() {
    if (activeCleanup) {
      activeCleanup();
    }
    MatrixPopover.close();
  }

  function isDegString(val) {
    return (
      typeof val === "string" &&
      (val.includes("°") || val.toLowerCase().includes("deg"))
    );
  }

  function positionPopover(popover, referenceEl) {
    popover.classList.add("show");
    if (!referenceEl) return;
    const rect = referenceEl.getBoundingClientRect();
    const popRect = popover.getBoundingClientRect();

    let top = rect.bottom + 8;
    if (top + popRect.height > window.innerHeight - 10) {
      top = rect.top - popRect.height - 8;
    }
    if (top + popRect.height > window.innerHeight - 10) {
      top = window.innerHeight - popRect.height - 10;
    }
    if (top < 10) {
      top = 10;
    }

    let left = rect.left;
    if (left + popRect.width > window.innerWidth - 10) {
      left = rect.right - popRect.width;
    }
    if (left + popRect.width > window.innerWidth - 10) {
      left = window.innerWidth - popRect.width - 10;
    }
    if (left < 10) {
      left = 10;
    }

    popover.style.top = `${top}px`;
    popover.style.left = `${left}px`;
  }

  // Initialize param popover
  function init() {
    // Param Slider sync
    const paramInput = document.getElementById("param-input");
    const paramSlider = document.getElementById("param-slider");

    if (paramInput && paramSlider) {
      paramSlider.addEventListener("input", () => {
        const unit =
          document.querySelector(".param-toggle-btn.active")?.dataset.unit ||
          "rad";
        if (unit === "rad") {
          const val = parseFloat(paramSlider.value);
          if (val === 0) {
            paramInput.value = "0";
          } else if (val === 1) {
            paramInput.value = "π";
          } else if (val === -1) {
            paramInput.value = "-π";
          } else {
            paramInput.value = `${val}π`;
          }
        } else {
          paramInput.value = paramSlider.value;
        }
      });

      paramInput.addEventListener("input", () => {
        const unit =
          document.querySelector(".param-toggle-btn.active")?.dataset.unit ||
          "rad";
        let str = paramInput.value.replace(/°|deg/gi, "").trim().toLowerCase();
        if (unit === "rad") {
          let sign = 1;
          if (str.startsWith("-")) {
            sign = -1;
            str = str.substring(1);
          }
          let hasPi = false;
          str = str.replace(/pi|π/g, () => {
            hasPi = true;
            return "";
          });
          if (str === "" || str.startsWith("/")) {
            str = `1${str}`;
          }
          str = str.replace(/\*$/, "");
          let v = 0;
          if (str.includes("/")) {
            const pts = str.split("/");
            const num = parseFloat(pts[0]);
            const den = parseFloat(pts[1]);
            v =
              (isNaN(num) ? (hasPi ? 1 : 0) : num) /
              (isNaN(den) || den === 0 ? 1 : den);
          } else {
            v = parseFloat(str);
            if (isNaN(v)) {
              v = hasPi ? 1 : 0;
            }
          }
          if (!hasPi) {
            v = v / Math.PI;
          }
          paramSlider.value = sign * v;
        } else {
          paramSlider.value = parseFloat(str) || 0;
        }
      });
    }

    // Param Popover toggle
    document.querySelectorAll(".param-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document
          .querySelectorAll(".param-toggle-btn")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const unit = btn.dataset.unit;
        const popover = document.getElementById("param-popover");
        const gate = popover.dataset.gate || "Angle";

        let gateTex = gate;
        if (gate === "Rx") {
          gateTex = "R_x";
        } else if (gate === "Ry") {
          gateTex = "R_y";
        } else if (gate === "Rz") {
          gateTex = "R_z";
        } else if (gate === "CP") {
          gateTex = "CP";
        }

        const gateHtml =
          gate === "Angle"
            ? "Angle"
            : `${GateMath.toHTML(`\\mathbf{${gateTex}}`)} Angle`;
        document.getElementById("param-label").innerHTML = gateHtml;
        document.getElementById("param-input").placeholder =
          unit === "deg" ? "e.g. 90" : "e.g. π/2";

        if (paramSlider && paramInput) {
          if (unit === "deg") {
            paramSlider.min = -360;
            paramSlider.max = 360;
            paramSlider.step = 1;
          } else {
            paramSlider.min = -2;
            paramSlider.max = 2;
            paramSlider.step = 0.125;
          }
          paramSlider.value = 0;
          paramInput.value = "";
        }
      });
    });
  }

  // Show single angle param popover
  function showSingleAngle(gate, referenceEl, onOkCallback, currentParam, onCancelCallback) {
    close();
    const popover = document.getElementById("param-popover");
    const input = document.getElementById("param-input");
    const okBtn = document.getElementById("param-ok");
    const cancelBtn = document.getElementById("param-cancel");

    popover.dataset.gate = gate;

    // Match the unit toggle to currentParam when editing an existing gate so radian values
    // never inherit a stale "deg" selection (and vice versa).
    const targetUnit = currentParam
      ? isDegString(currentParam)
        ? "deg"
        : "rad"
      : document.querySelector(".param-toggle-btn.active")?.dataset.unit || "rad";
    const activeUnitBtn =
      document.querySelector(`.param-toggle-btn[data-unit="${targetUnit}"]`) ||
      document.querySelector(".param-toggle-btn");
    if (activeUnitBtn) {
      activeUnitBtn.click();
    }

    positionPopover(popover, referenceEl);

    input.value = currentParam || "";
    // Trigger input event to sync slider
    input.dispatchEvent(new Event("input"));
    input.focus();

    let bindTimer = null;

    const cleanup = () => {
      clearTimeout(bindTimer);
      popover.classList.remove("show");
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      input.onkeydown = null;
      document.removeEventListener("keydown", handleKeydown, true);
      document.removeEventListener("pointerdown", handleOutsideClick);
      if (activeCleanup === cleanup) {
        activeCleanup = null;
      }
    };
    activeCleanup = cleanup;

    const onOk = () => {
      let val = input.value.trim();
      if (!val) {
        return;
      }
      const activeUnit = document.querySelector(".param-toggle-btn.active")
        ?.dataset.unit;
      if (
        activeUnit === "deg" &&
        !isDegString(val) &&
        !/pi|π/i.test(val)
      ) {
        val += "°";
      }

      onOkCallback(val);
      cleanup();
    };
    
    const onCancel = () => {
      if (onCancelCallback) {
        onCancelCallback();
      }
      cleanup();
    };

    const handleKeydown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      } else if (e.key === "Enter" && !e.shiftKey && e.target.tagName !== "BUTTON") {
        e.preventDefault();
        e.stopPropagation();
        onOk();
      }
    };

    const handleOutsideClick = (e) => {
      if (
        !popover.contains(e.target) &&
        (!referenceEl || !referenceEl.contains(e.target))
      ) {
        onCancel();
      }
    };

    bindTimer = setTimeout(() => {
      document.addEventListener("keydown", handleKeydown, true);
      document.addEventListener("pointerdown", handleOutsideClick);
    }, 50);

    okBtn.onclick = onOk;
    cancelBtn.onclick = onCancel;
  }

  // Show triple angle param popover
  function showTripleAngle(gate, referenceEl, onOkCallback, currentParam, onCancelCallback) {
    close();
    const popover = document.getElementById("triple-angle-popover");
    const nameIn = document.getElementById("triple-angle-name");
    const thetaIn = document.getElementById("triple-angle-theta");
    const phiIn = document.getElementById("triple-angle-phi");
    const lambdaIn = document.getElementById("triple-angle-lambda");
    const thetaSl = document.getElementById("triple-angle-theta-slider");
    const phiSl = document.getElementById("triple-angle-phi-slider");
    const lambdaSl = document.getElementById("triple-angle-lambda-slider");
    const okBtn = document.getElementById("triple-angle-ok");
    const cancelBtn = document.getElementById("triple-angle-cancel");

    document.getElementById("triple-angle-label").innerHTML =
      `${GateMath.toHTML("\\mathbf{U}")} Angle`;

    let currentUnit = "rad";
    const toggleBtns = document.querySelectorAll(".triple-angle-toggle-btn");
    const updateUnit = (unit) => {
      currentUnit = unit;
      toggleBtns.forEach((b) =>
        b.classList.toggle("active", b.dataset.unit === unit),
      );
      const isDeg = unit === "deg";
      [thetaIn, phiIn, lambdaIn].forEach((inp) => {
        inp.placeholder = isDeg ? "e.g. 90" : "e.g. π/2";
      });
      [thetaSl, phiSl, lambdaSl].forEach((sl) => {
        sl.min = isDeg ? -360 : -2;
        sl.max = isDeg ? 360 : 2;
        sl.step = isDeg ? 1 : 0.125;
      });
    };

    const formatVal = (val) => {
      if (currentUnit === "deg") {
        return val;
      }
      if (val === 0) {
        return "0";
      }
      if (val === 1) {
        return "π";
      }
      if (val === -1) {
        return "-π";
      }
      return `${val}π`;
    };

    const parseInput = (rawStr) => {
      let str = String(rawStr ?? "").trim().toLowerCase();
      if (currentUnit === "deg") {
        return parseFloat(str.replace(/°|deg/g, "")) || 0;
      }
      let sign = 1;
      if (str.startsWith("-")) {
        sign = -1;
        str = str.substring(1);
      }
      let hasPi = false;
      str = str.replace(/pi|π/g, () => {
        hasPi = true;
        return "";
      });
      if (str === "" || str.startsWith("/")) {
        str = `1${str}`;
      }
      str = str.replace(/\*$/, "");
      let v = 0;
      if (str.includes("/")) {
        const pts = str.split("/");
        const num = parseFloat(pts[0]);
        const den = parseFloat(pts[1]);
        v =
          (isNaN(num) ? (hasPi ? 1 : 0) : num) /
          (isNaN(den) || den === 0 ? 1 : den);
      } else {
        v = parseFloat(str);
        if (isNaN(v)) {
          v = hasPi ? 1 : 0;
        }
      }
      if (!hasPi) {
        v = v / Math.PI;
      }
      return sign * v;
    };

    toggleBtns.forEach((btn) => {
      btn.onclick = () => {
        updateUnit(btn.dataset.unit);
        [thetaIn, phiIn, lambdaIn].forEach((inp) => (inp.value = ""));
        [thetaSl, phiSl, lambdaSl].forEach((sl) => (sl.value = 0));
      };
    });

    updateUnit("rad"); // Default

    if (currentParam) {
      try {
        let p = {};
        if (typeof currentParam === "string") {
          if (currentParam.startsWith("{")) {
            p = JSON.parse(currentParam);
          } else {
            const parts = currentParam.split("|");
            p = { name: parts[0], theta: parts[1], phi: parts[2], lambda: parts[3] };
          }
        } else {
          p = currentParam;
        }
        const tStr = String(p.theta ?? "0");
        const pStr = String(p.phi ?? "0");
        const lStr = String(p.lambda ?? "0");
        nameIn.value = p.name ?? "";
        thetaIn.value = tStr;
        phiIn.value = pStr;
        lambdaIn.value = lStr;
        if (isDegString(tStr) || isDegString(pStr) || isDegString(lStr)) {
          updateUnit("deg");
        }
        thetaSl.value = parseInput(tStr);
        phiSl.value = parseInput(pStr);
        lambdaSl.value = parseInput(lStr);
      } catch {
        nameIn.value = thetaIn.value = phiIn.value = lambdaIn.value = "";
        thetaSl.value = phiSl.value = lambdaSl.value = 0;
      }
    } else {
      nameIn.value = thetaIn.value = phiIn.value = lambdaIn.value = "";
      thetaSl.value = phiSl.value = lambdaSl.value = 0;
    }

    [
      [thetaIn, thetaSl],
      [phiIn, phiSl],
      [lambdaIn, lambdaSl],
    ].forEach(([inp, sl]) => {
      inp.oninput = () => {
        sl.value = parseInput(inp.value);
      };
      sl.oninput = () => {
        inp.value = formatVal(parseFloat(sl.value));
      };
    });

    positionPopover(popover, referenceEl);
    nameIn.focus();

    let bindTimer = null;

    const cleanup = () => {
      clearTimeout(bindTimer);
      popover.classList.remove("show");
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      document.removeEventListener("keydown", handleKeydown, true);
      document.removeEventListener("pointerdown", handleOutsideClick);
      if (activeCleanup === cleanup) {
        activeCleanup = null;
      }
    };
    activeCleanup = cleanup;

    const onOk = () => {
      let tVal = thetaIn.value.trim();
      let pVal = phiIn.value.trim();
      let lVal = lambdaIn.value.trim();
      if (!tVal || !pVal || !lVal) {
        return;
      }
      if (currentUnit === "deg") {
        if (!isDegString(tVal) && !/pi|π/i.test(tVal)) {
          tVal += "°";
        }
        if (!isDegString(pVal) && !/pi|π/i.test(pVal)) {
          pVal += "°";
        }
        if (!isDegString(lVal) && !/pi|π/i.test(lVal)) {
          lVal += "°";
        }
      }
      const paramStr = JSON.stringify({
        name: nameIn.value.trim() || gate || "U",
        theta: tVal,
        phi: pVal,
        lambda: lVal,
      });
      onOkCallback(paramStr);
      cleanup();
    };

    const onCancel = () => {
      if (onCancelCallback) {
        onCancelCallback();
      }
      cleanup();
    };

    const handleKeydown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      } else if (e.key === "Enter" && !e.shiftKey && e.target.tagName !== "BUTTON") {
        e.preventDefault();
        e.stopPropagation();
        onOk();
      }
    };

    const handleOutsideClick = (e) => {
      if (
        !popover.contains(e.target) &&
        (!referenceEl || !referenceEl.contains(e.target))
      ) {
        onCancel();
      }
    };

    bindTimer = setTimeout(() => {
      document.addEventListener("keydown", handleKeydown, true);
      document.addEventListener("pointerdown", handleOutsideClick);
    }, 50);

    okBtn.onclick = onOk;
    cancelBtn.onclick = onCancel;
  }

  // Show param popover
  function show(gate, referenceEl, onOkCallback, currentParam = null, onCancelCallback = null) {
    if (gate === "U") {
      showTripleAngle(gate, referenceEl, onOkCallback, currentParam, onCancelCallback);
    } else if (gate === "U_mat") {
      close();
      MatrixPopover.show(gate, referenceEl, onOkCallback, currentParam, onCancelCallback);
    } else {
      showSingleAngle(gate, referenceEl, onOkCallback, currentParam, onCancelCallback);
    }
  }

  // Return param popover
  return {
    init,
    show,
    close,
  };
})();
