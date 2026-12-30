/* eslint-env browser */
(() => {
  const select = selector => document.querySelector(selector);
  const form = select('form');
  const api = form.dataset.api;
  if (!api) return;
  const fields = select('fieldset');
  const phone = select('#phone');
  const code = select('#code');
  const reason = select('#reason');
  const message = select('[role=status]');
  const send = select('#send');
  let challenge;
  let finished = false;
  fields.disabled = false;
  message.textContent = '';

  async function request(submit) {
    if (fields.disabled || !phone.reportValidity()) return;
    if (submit && (!challenge || !form.reportValidity())) return;
    fields.disabled = true;
    message.textContent = submit ? 'Submitting…' : 'Sending…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    const failure =
      'Unable to submit your account deletion request. Please try again.';
    try {
      const response = await fetch(api, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        signal: controller.signal,
        body: JSON.stringify(
          submit
            ? {
                action: 'submit',
                challenge,
                code: code.value,
                reason: reason.value.trim(),
              }
            : { action: 'challenge', phoneNumber: phone.value },
        ),
      });
      if (response.status === 429) {
        message.textContent =
          'Too many attempts. Please wait before trying again.';
        return;
      }
      if (submit && response.status === 403) {
        message.textContent =
          'Invalid or expired verification code. Please try again.';
        return;
      }
      const result = response.ok
        ? await response.json().catch(() => null)
        : null;
      if (
        !submit &&
        typeof result?.challenge === 'string' &&
        result.challenge
      ) {
        challenge = result.challenge;
        phone.readOnly = true;
        code.disabled = false;
        code.value = '';
        select('#verify').hidden = false;
        send.textContent = 'Resend code';
        message.textContent =
          'If eligible, you will receive an SMS. Reload to change your number.';
      } else if (submit && ['pending', 'completed'].includes(result?.status)) {
        finished = true;
        challenge = null;
        form.reset();
        fields.hidden = true;
        message.textContent =
          result.status === 'completed'
            ? 'Your account and associated personal data have been successfully deleted.'
            : 'Your account deletion request has been submitted successfully.';
      } else {
        message.textContent = failure;
      }
    } catch {
      message.textContent =
        'Please check your internet connection and try again.';
    } finally {
      clearTimeout(timeout);
      fields.disabled = finished;
    }
  }

  send.onclick = () => request(false);
  form.onsubmit = event => {
    event.preventDefault();
    return request(Boolean(challenge));
  };
})();
