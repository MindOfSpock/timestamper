document.getElementById("insert").addEventListener("click", run);

async function run() {
  const ts = buildTimestamp(); // dd/mm/yyyy hh:mm:ss

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return alert("No active tab.");

    // Attach to DevTools Protocol
    await new Promise((resolve, reject) =>
      chrome.debugger.attach({ tabId: tab.id }, "1.3", () => {
        if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
        resolve();
      })
    );

    // Bring the page to front so it reclaims focus from the popup
    await sendCDP(tab.id, "Page.bringToFront");

    // Insert text as if typed by the user (works in Google Docs)
    await sendCDP(tab.id, "Input.insertText", { text: ts });

    // Optional: small visual confirmation in the page (non-blocking)
    // (We won't inject any scripts; Docs shows the text immediately.)

  } catch (err) {
    console.error("Debugger insert failed:", err);
    // Fallback: copy to clipboard and tell the user to paste
    try {
      await navigator.clipboard.writeText(ts);
      alert("Timestamp copied. Press Ctrl/Cmd+V in the doc.");
    } catch {
      alert("Could not insert or copy. Click inside the doc and try again.");
    }
  } finally {
    // Detach (ignore errors if already detached)
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) chrome.debugger.detach({ tabId: tab.id });
    } catch {}
    // Close popup so focus returns to the page quickly
    window.close();
  }
}

function buildTimestamp() {
  const now = new Date();
  const pad = n => n.toString().padStart(2, "0");
  // Format: dd/mm/yyyy hh:mm:ss (local time)
  return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} `
       + `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function sendCDP(tabId, method, params = {}) {
  return new Promise((resolve, reject) => {
    chrome.debugger.sendCommand({ tabId }, method, params, result => {
      if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
      resolve(result);
    });
  });
}
