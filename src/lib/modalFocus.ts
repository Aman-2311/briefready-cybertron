// The enabled controls can change when a link crosses the WhatsApp length limit.
export function openModal(dialog: HTMLDialogElement) {
  const doc = dialog.ownerDocument;
  const trigger = doc.activeElement as HTMLElement | null;
  const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>("button:enabled, a[href], select:enabled, textarea:enabled, input:enabled, summary"))
    .filter(el => el.tabIndex >= 0 && el.getClientRects().length && getComputedStyle(el).visibility === "visible");
  function containTab(event: KeyboardEvent) {
    if (event.key !== "Tab") return;
    const enabled = controls();
    const position = enabled.indexOf(doc.activeElement as HTMLElement);
    if (position < 0 || position === (event.shiftKey ? 0 : enabled.length - 1)) {
      event.preventDefault();
      (event.shiftKey ? enabled.at(-1) : enabled[0])?.focus();
    }
  }

  // Native modal mode makes the rest of the document inert, including portals.
  dialog.showModal();
  const initial = controls();
  (initial.find(el => el.dataset?.initialFocus !== undefined) ?? initial[0])?.focus();
  dialog.addEventListener("keydown", containTab);
  return () => {
    dialog.removeEventListener("keydown", containTab);
    dialog.close();
    if (trigger?.isConnected && trigger !== doc.body) {
      trigger.focus({ preventScroll: true });
      if (doc.activeElement === trigger) return;
    }
    doc.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  };
}
