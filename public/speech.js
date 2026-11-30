export function bindMicrophone(mic, status, getLanguage, onTranscript) {
  let active = null;
  const recognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!recognitionClass || !window.isSecureContext) {
    mic.disabled = true;
    status.textContent = 'Microphone recognition is unavailable here. You can type below.';
  }

  mic.addEventListener('click', () => {
    if (active) {
      if (status.textContent === 'Waiting for microphone…') {
        active.abort();
        resetMicrophone('Tap to speak');
      } else {
        active.stop();
      }
      return;
    }
    const recognition = new recognitionClass();
    active = recognition;
    recognition.lang = getLanguage();
    recognition.interimResults = true;
    let message = 'Tap to speak';
    status.textContent = 'Waiting for microphone…';
    mic.setAttribute('aria-pressed', 'true');
    mic.setAttribute('aria-label', 'Stop microphone');
    const startupTimer = setTimeout(() => {
      if (active !== recognition) return;
      resetMicrophone('The microphone didn’t start. Check browser permissions or type below.');
      recognition.abort();
    }, 15000);
    recognition.onstart = () => {
      clearTimeout(startupTimer);
      if (active === recognition) status.textContent = 'Listening…';
    };
    recognition.onresult = event => {
      if (active !== recognition) return;
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        const transcript = result[0].transcript.trim();
        if (result.isFinal && transcript) {
          message = 'Tap to speak';
          onTranscript(transcript);
        } else {
          status.textContent = transcript || 'Listening…';
        }
      }
    };
    recognition.onerror = event => {
      if (active !== recognition) return;
      const errors = {
        'not-allowed': 'Microphone permission was denied. Allow it or type below.',
        'audio-capture': 'No microphone was available. Check your input or type below.',
        'no-speech': 'No speech detected. Try again or type below.',
        network: 'The browser speech service is unreachable. Try again or type below.',
        'service-not-allowed': 'Your browser blocked its speech service. You can type below.',
        aborted: 'Tap to speak',
      };
      message = errors[event.error] || 'Voice recognition is unavailable. You can type below.';
      status.textContent = message;
    };
    function finish() {
      clearTimeout(startupTimer);
      if (active === recognition) resetMicrophone(message);
    }
    recognition.onend = finish;
    try { recognition.start(); }
    catch {
      message = 'Couldn’t start the microphone. Try typing below.';
      finish();
    }
  });
  function resetMicrophone(message) {
    active = null;
    status.textContent = message;
    mic.setAttribute('aria-label', 'Start microphone');
    mic.setAttribute('aria-pressed', 'false');
  }
  return {
    cancel() {
      active?.abort();
      if (active) resetMicrophone('Tap to speak');
    },
    setBusy(busy) { mic.disabled = busy || !recognitionClass || !window.isSecureContext; },
  };
}
