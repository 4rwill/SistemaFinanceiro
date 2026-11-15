const openDialogs = new WeakMap();
const focusable = 'button, input:not([type="hidden"]), select, textarea, a[href], summary, [tabindex]';

export function openDialog(dialog, initialFocus, dismiss, fallback) {
  if (!openDialogs.has(dialog)) {
    const opener = document.activeElement;
    const background = [...document.querySelectorAll('body > .sidebar, body > .mobile-nav, body > .main')]
      .filter(element => !element.inert);
    background.forEach(element => { element.inert = true; });
    const viewport = dialog.classList.contains?.('dialog-viewport') ? window.visualViewport : null;
    const fit = () => {
      dialog.style.setProperty('--dialog-top', `${viewport.offsetTop}px`);
      dialog.style.setProperty('--dialog-height', `${viewport.height}px`);
    };
    if (viewport) {
      fit();
      viewport.addEventListener('resize', fit);
      viewport.addEventListener('scroll', fit);
    }
    openDialogs.set(dialog, { opener, fallback, background, viewport, fit });
  }
  dialog.classList.add('open');
  dialog.onkeydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
    }
    if (event.key !== 'Tab') return;
    const controls = [...dialog.querySelectorAll(focusable)].filter(control =>
      !control.disabled && control.tabIndex >= 0 && control.getClientRects().length &&
      (control.type !== 'radio' || control.checked || !control.name));
    const first = controls[0];
    const last = controls.at(-1);
    if (!first || (event.shiftKey && (document.activeElement === first || !controls.includes(document.activeElement))) ||
        (!event.shiftKey && document.activeElement === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  };
  (initialFocus || dialog).focus({ preventScroll: true });
}

export function closeDialog(dialog, restoreFocus = true) {
  if (!dialog) return;
  const state = openDialogs.get(dialog);
  dialog.classList.remove('open');
  dialog.onkeydown = null;
  openDialogs.delete(dialog);
  state?.background.forEach(element => { element.inert = false; });
  state?.viewport?.removeEventListener('resize', state.fit);
  state?.viewport?.removeEventListener('scroll', state.fit);
  if (restoreFocus && state) {
    const destination = state.opener && state.opener !== document.body && state.opener.isConnected !== false
      && state.opener.getClientRects?.().length !== 0 ? state.opener : state.fallback?.();
    destination?.focus({ preventScroll: true });
  }
}

export function clearFormError(form) {
  form.querySelectorAll('[aria-invalid="true"]').forEach(input => input.removeAttribute('aria-invalid'));
  const feedback = form.querySelector('.form-feedback');
  if (feedback) feedback.textContent = '';
}

export function showFormError(form, message, input) {
  const feedback = form.querySelector('.form-feedback');
  if (feedback) feedback.textContent = message;
  if (!input) return;
  input.setAttribute('aria-invalid', 'true');
  input.focus();
}
