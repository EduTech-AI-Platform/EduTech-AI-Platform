import { webcrypto } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/dom';
import { createPwnedPasswordChecker, initPasswordForm } from '../../../../../../backend/services/user-service/src/main/resources/static/api/auth/account-setup/assets/password-form.js';

let dispose;
afterEach(() => { dispose?.(); globalThis.document.body.innerHTML = ''; vi.restoreAllMocks(); });

function mount(check = vi.fn().mockResolvedValue({ checked: true, breachCount: 0 })) {
  const rules = ['min-length', 'max-length', 'uppercase', 'lowercase', 'digit', 'special'];
  globalThis.document.body.innerHTML = `<form>
    <input id="password" name="password" type="password" required>
    <button type="button" data-password-toggle="new password" aria-controls="password" aria-pressed="false">Show</button>
    <ul>${rules.map(rule => `<li data-password-rule="${rule}" data-limit="${rule === 'min-length' ? 8 : 24}"><span data-rule-indicator></span><span data-rule-state></span></li>`).join('')}</ul>
    <p data-breach-status role="status"></p>
    <input id="confirmPassword" name="confirmPassword" type="password" required>
    <button type="button" data-password-toggle="confirm new password" aria-controls="confirmPassword" aria-pressed="false">Show</button>
    <p data-password-mismatch hidden>Passwords do not match.</p><button type="submit">Save</button>
  </form>`;
  const form = globalThis.document.querySelector('form');
  dispose = initPasswordForm(form, check);
  const password = form.querySelector('#password');
  const confirmation = form.querySelector('#confirmPassword');
  const enter = (value, confirm = value) => {
    fireEvent.input(password, { target: { value } });
    fireEvent.input(confirmation, { target: { value: confirm } });
  };
  return { form, password, confirmation, enter, check, status: form.querySelector('[data-breach-status]') };
}

describe('Thymeleaf password controls', () => {
  it('toggles each field independently without changing values or submitting', () => {
    const { form, password, confirmation, enter } = mount();
    enter('SampleSecret123!');
    const submit = vi.fn(event => event.preventDefault());
    form.addEventListener('submit', submit);
    const [first, second] = form.querySelectorAll('[data-password-toggle]');
    fireEvent.click(first);
    expect(password.type).toBe('text'); expect(confirmation.type).toBe('password');
    expect(first).toHaveAttribute('aria-label', 'Hide new password');
    expect(first).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(second); fireEvent.click(first);
    expect(password.type).toBe('password'); expect(confirmation.type).toBe('text');
    expect(password.value).toBe('SampleSecret123!'); expect(confirmation.value).toBe(password.value);
    expect(submit).not.toHaveBeenCalled();
  });
  it('uses the rendered policy and validates confirmation before form submission', () => {
    const { form, password, confirmation, enter } = mount();
    enter('short', 'other');
    expect(password.checkValidity()).toBe(false); expect(confirmation.checkValidity()).toBe(false);
    expect(form.querySelector('[data-password-mismatch]')).not.toHaveAttribute('hidden');
    enter('SampleSecret123!');
    expect(form.checkValidity()).toBe(true); expect(form.querySelectorAll('.is-met')).toHaveLength(6);
    expect(form.querySelector('[data-password-mismatch]')).toHaveAttribute('hidden');
    form.querySelector('[data-password-rule="min-length"]').dataset.limit = '20';
    fireEvent.input(password);
    expect(password.checkValidity()).toBe(false);
  });
  it('checks only on blur and warns without blocking a policy-compliant password', async () => {
    const checker = vi.fn().mockResolvedValue({ checked: true, breachCount: 12 });
    const { password, form, enter, status } = mount(checker);
    enter('SampleSecret123!'); expect(checker).not.toHaveBeenCalled();
    fireEvent.blur(password);
    await waitFor(() => expect(status).toHaveAttribute('role', 'alert'));
    expect(status.textContent).toContain('12'); expect(status.textContent).toContain('You can still save');
    expect(form.checkValidity()).toBe(true);
  });
  it('discards stale breach results after the password changes', async () => {
    let finish;
    const checker = vi.fn().mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const { password, enter, status } = mount(checker);
    enter('FirstSecret123!'); fireEvent.blur(password);
    enter('OtherSecret123!');
    finish({ checked: true, breachCount: 999 });
    await Promise.resolve();
    expect(status.textContent).not.toContain('999'); expect(status).toHaveAttribute('role', 'status');
  });
  it('reports service failure honestly without blocking save or checking short input', async () => {
    const checker = vi.fn().mockRejectedValue(new Error('offline'));
    const { password, form, enter, status } = mount(checker);
    enter('abc'); fireEvent.blur(password); expect(checker).not.toHaveBeenCalled();
    enter('SampleSecret123!'); fireEvent.blur(password);
    await waitFor(() => expect(status.textContent).toContain('unavailable'));
    expect(form.checkValidity()).toBe(true);
  });
});

describe('HIBP range lookup for backend forms', () => {
  it('sends only the SHA-1 prefix with padding and reuses the prefix cache', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, text: async () => '1E4C9B93F3F0682250B6CF8331B7EE68FD8:42\r\n' });
    const check = createPwnedPasswordChecker({ fetchImpl, cryptoImpl: webcrypto });
    expect(await check('password')).toEqual({ checked: true, breachCount: 42 });
    expect(await check('password')).toEqual({ checked: true, breachCount: 42 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.pwnedpasswords.com/range/5BAA6');
    expect(options).toMatchObject({ headers: { 'Add-Padding': 'true' }, credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors' });
    expect(options.body).toBeUndefined();
    expect(JSON.stringify(fetchImpl.mock.calls)).not.toContain('5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8');
  });
  it('does not treat padded zero counts as a breach', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, text: async () => '1E4C9B93F3F0682250B6CF8331B7EE68FD8:0\n' });
    expect(await createPwnedPasswordChecker({ fetchImpl, cryptoImpl: webcrypto })('password')).toEqual({ checked: true, breachCount: 0 });
  });
  it('returns unchecked for malformed responses, HTTP failure, or unavailable Web Crypto', async () => {
    for (const response of [{ ok: false }, { ok: true, text: async () => '<html>error</html>' }]) {
      const check = createPwnedPasswordChecker({ fetchImpl: vi.fn().mockResolvedValue(response), cryptoImpl: webcrypto });
      expect(await check('password')).toEqual({ checked: false, breachCount: 0 });
    }
    const fetchImpl = vi.fn();
    expect(await createPwnedPasswordChecker({ fetchImpl, cryptoImpl: {} })('password')).toEqual({ checked: false, breachCount: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('aborts a slow request instead of leaving the form checking indefinitely', async () => {
    const fetchImpl = vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')));
    }));
    const check = createPwnedPasswordChecker({ fetchImpl, cryptoImpl: webcrypto, timeoutMs: 10 });
    expect(await check('password')).toEqual({ checked: false, breachCount: 0 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
