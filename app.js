// Public address of the Vercel project, without a trailing slash. Not a secret.
const PRODUCTION_API = 'https://crystal-ball-2027.vercel.app';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const API_URL = `${isLocal ? '' : PRODUCTION_API}/api/fortune`;

const button = document.getElementById('check');
const result = document.getElementById('result');

function showResult(text, isError = false) {
  result.textContent = text;
  result.classList.toggle('is-error', isError);
}

button.addEventListener('click', async () => {
  button.disabled = true;
  showResult('בודקים...');

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    const data = await response.json();
    if (!response.ok || data.ok !== true) throw new Error('Unexpected response');

    // Show the key that came back from the function, not a fixed word.
    showResult(`✓ ${Object.keys(data)[0]}`);
  } catch {
    showResult('⚠ החיבור נכשל. כדאי לנסות שוב.', true);
  } finally {
    button.disabled = false;
  }
});
