// SHA-1 is used only for the HIBP range lookup. Account passwords remain BCrypt hashes.
export function createPwnedPasswordChecker({
  fetchImpl = (...args) => globalThis.fetch(...args),
  cryptoImpl = globalThis.crypto,
  timeoutMs = 2500,
} = {}) {
  const prefixes = new Map();
  return async function check(password) {
    const unavailable = { checked: false, breachCount: 0 };
    if (!password || !password.trim() || !cryptoImpl?.subtle) return unavailable;
    let timeout;
    try {
      const bytes = await cryptoImpl.subtle.digest('SHA-1', new TextEncoder().encode(password));
      const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
      const prefix = hash.slice(0, 5);
      let body = prefixes.get(prefix);
      if (body === undefined) {
        const controller = new AbortController();
        timeout = setTimeout(() => controller.abort(), timeoutMs);
        const response = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
          signal: controller.signal,
          headers: { 'Add-Padding': 'true' },
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          mode: 'cors',
        });
        if (!response.ok) return unavailable;
        body = await response.text();
        if (!body.split(/\r?\n/).some(line => /^[0-9A-F]{35}:\d+$/i.test(line.trim()))) return unavailable;
        if (prefixes.size >= 128) prefixes.delete(prefixes.keys().next().value);
        prefixes.set(prefix, body);
      }
      for (const line of body.split(/\r?\n/)) {
        const match = /^([0-9A-F]{35}):(\d+)$/i.exec(line.trim());
        if (match && match[1].toUpperCase() === hash.slice(5)) return { checked: true, breachCount: Number(match[2]) };
      }
      return { checked: true, breachCount: 0 };
    } catch {
      return unavailable;
    } finally {
      clearTimeout(timeout);
    }
  };
}

const defaultChecker = createPwnedPasswordChecker();

export function initPasswordForm(form, checkPassword = defaultChecker) {
  const password = form.querySelector('[name="password"]');
  const confirmation = form.querySelector('[name="confirmPassword"]');
  const breach = form.querySelector('[data-breach-status]');
  const mismatch = form.querySelector('[data-password-mismatch]');
  if (!password || !confirmation) return () => {};
  let revision = 0;
  const listeners = [];
  const listen = (element, event, handler) => {
    element.addEventListener(event, handler);
    listeners.push(() => element.removeEventListener(event, handler));
  };
  form.querySelectorAll('[data-password-toggle]').forEach(button => {
    const input = form.querySelector(`#${button.getAttribute('aria-controls')}`);
    if (!input) return;
    listen(button, 'click', () => {
      const visible = input.type === 'password';
      input.type = visible ? 'text' : 'password';
      button.textContent = visible ? 'Hide' : 'Show';
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} ${button.dataset.passwordToggle}`);
    });
  });

  const updateRequirements = () => {
    let valid = true;
    form.querySelectorAll('[data-password-rule]').forEach(item => {
      const value = password.value;
      const rules = {
        'min-length': () => value.length >= Number(item.dataset.limit),
        'max-length': () => value.length <= Number(item.dataset.limit),
        uppercase: () => /[A-Z]/.test(value),
        lowercase: () => /[a-z]/.test(value),
        digit: () => /[0-9]/.test(value),
        special: () => /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(value),
      };
      const met = value.length > 0 && (rules[item.dataset.passwordRule]?.() ?? false);
      valid = valid && met;
      item.classList.toggle('is-met', met);
      const indicator = item.querySelector('[data-rule-indicator]');
      const state = item.querySelector('[data-rule-state]');
      if (indicator) indicator.textContent = met ? '✓' : '○';
      if (state) state.textContent = met ? 'Met: ' : 'Not met: ';
    });
    password.setCustomValidity(password.value && !valid ? 'Please meet the password requirements below.' : '');
    const differs = Boolean(confirmation.value) && password.value !== confirmation.value;
    confirmation.setCustomValidity(differs ? 'Passwords do not match.' : '');
    if (mismatch) mismatch.hidden = !differs;
  };
  listen(password, 'input', () => {
    revision++;
    updateRequirements();
    if (breach) {
      breach.className = 'muted breach-status';
      breach.setAttribute('role', 'status');
      breach.textContent = 'Breach screening runs when you leave this field.';
    }
  });
  listen(confirmation, 'input', updateRequirements);
  // Check on blur, as recommended by HIBP, instead of sending prefixes for each keystroke.
  listen(password, 'blur', async () => {
    if (!breach || password.value.trim().length < 4) return;
    const current = ++revision;
    const value = password.value;
    breach.textContent = 'Checking known password breaches…';
    let result;
    try {
      result = await checkPassword(value);
    } catch {
      result = { checked: false, breachCount: 0 };
    }
    if (revision !== current || password.value !== value) return;
    const compromised = result.checked && result.breachCount > 0;
    breach.className = compromised ? 'breach-status warning' : 'muted breach-status';
    breach.setAttribute('role', compromised ? 'alert' : 'status');
    breach.textContent = !result.checked
      ? 'Breach screening is unavailable. You can still save; password requirements remain enforced.'
      : compromised
        ? `Warning: this password appeared ${result.breachCount.toLocaleString()} times in known data breaches. You can still save, but a unique password is recommended.`
        : 'Not found in the known breaches checked. This does not guarantee password safety.';
  });
  updateRequirements();
  return () => {
    revision++;
    listeners.forEach(remove => remove());
  };
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-password-form]').forEach(form => initPasswordForm(form));
