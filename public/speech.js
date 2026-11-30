export async function checkMicrophone(mediaDevices, timeoutMs = 10000) {
  if (!mediaDevices?.getUserMedia) return 'Microphone check is unavailable here. Open in desktop Chrome on localhost or HTTPS.';
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(() => mediaDevices.getUserMedia({ audio: true })).then(stream => {
        const tracks = stream.getAudioTracks();
        const available = tracks.some(track => track.readyState === 'live');
        for (const track of stream.getTracks()) track.stop();
        return available
          ? 'The browser opened an audio input and released it. If recognition still times out, check the browser speech service or try regular desktop Chrome.'
          : 'The browser did not provide a live audio input. Check the selected microphone in system settings.';
      }),
      new Promise(resolve => {
        timer = setTimeout(() => resolve('No microphone permission or input response yet. Check the browser permission prompt and system settings.'), timeoutMs);
      }),
    ]);
  } catch (error) {
    const messages = {
      NotAllowedError: 'Microphone access was blocked. Check site and system permissions, or open the widget directly.',
      NotFoundError: 'No audio input was found. Connect or select a microphone in system settings.',
      NotReadableError: 'The browser could not open the microphone. Check whether another app is using it.',
    };
    return messages[error.name] || 'The browser could not check the audio input. You can still type feedback.';
  } finally {
    clearTimeout(timer);
  }
}

export function bindMicrophone(mic, status, getLanguage, onTranscript) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const policy = document.permissionsPolicy ?? document.featurePolicy;
  const unavailable = !window.isSecureContext ? 'Use localhost or HTTPS to enable the microphone.'
    : !Recognition ? 'This browser has no speech recognition. Try desktop Chrome or type below.'
    : policy?.allowsFeature('microphone') === false ? 'This page blocks microphone access. Open the widget directly or type below.' : '';
  let active;
  let phase = 'idle';
  let timer;
  let busy = false;

  function show(state, message) {
    phase = state;
    status.dataset.state = state;
    status.textContent = message;
    const engaged = Boolean(active);
    mic.setAttribute('aria-pressed', String(engaged));
    mic.setAttribute('aria-label', engaged ? (state === 'starting' ? 'Cancel microphone startup' : 'Stop microphone') : 'Start microphone');
    mic.disabled = busy || Boolean(unavailable) || state === 'processing';
  }

  function finish(recognition, state, message, abort = false) {
    if (active !== recognition) return;
    clearTimeout(timer);
    active = undefined;
    show(state, message);
    if (abort) {
      try { recognition.abort(); } catch {}
    }
  }

  function cancel() {
    if (active) finish(active, 'idle', 'Tap to speak', true);
  }

  function stop(recognition) {
    if (phase === 'processing') return;
    clearTimeout(timer);
    show('processing', 'Processing speech…');
    timer = setTimeout(() => finish(recognition, 'error', 'Speech processing timed out. Retry or type below.', true), 8000);
    try { recognition.stop(); }
    catch { finish(recognition, 'error', 'Could not finish recognition. Retry or type below.', true); }
  }

  mic.addEventListener('click', () => {
    if (busy || unavailable) return;
    if (active) return phase === 'starting' ? cancel() : stop(active);

    let recognition;
    try {
      recognition = new Recognition();
      recognition.lang = getLanguage();
      recognition.interimResults = true;
      recognition.continuous = false;
    } catch {
      show('error', 'Could not initialize speech recognition. Retry or type below.');
      return;
    }

    active = recognition;
    show('starting', 'Waiting for microphone permission or input…');
    let serviceStarted = false;
    recognition.onstart = () => { serviceStarted = true; };
    timer = setTimeout(() => finish(recognition, 'error', serviceStarted
      ? 'Recognition started, but audio capture did not. Check microphone access and input, then retry.'
      : 'Speech recognition did not start. Use Check microphone or try regular desktop Chrome.', true), 15000);
    const finalResults = new Map();
    recognition.onaudiostart = () => {
      if (active !== recognition || phase !== 'starting') return;
      clearTimeout(timer);
      show('listening', 'Listening…');
      timer = setTimeout(() => stop(recognition), 30000);
    };
    recognition.onspeechend = () => { if (active === recognition) stop(recognition); };
    recognition.onresult = event => {
      if (active !== recognition) return;
      const interim = [];
      for (let index = 0; index < event.results.length; index++) {
        const result = event.results[index];
        const text = result[0].transcript.trim();
        if (result.isFinal) finalResults.set(index, text);
        else if (text) interim.push(text);
      }
      if (phase === 'listening' && interim.length) status.textContent = 'Listening · ' + interim.join(' ');
    };
    recognition.onerror = event => {
      const errors = {
        'not-allowed': 'Microphone permission was denied. Allow it in site settings and retry, or type below.',
        'audio-capture': 'No microphone input was available. Check the Windows input device or type below.',
        'no-speech': 'No speech detected. Tap the microphone to try again.',
        network: 'The browser speech service is unreachable. Check your connection or type below.',
        'service-not-allowed': 'Your browser blocked its speech service. Try desktop Chrome or type below.',
        'language-not-supported': 'Your browser could not use this recognition language. Select another or type below.',
      };
      finish(recognition, 'error', errors[event.error] || 'Speech recognition ended unexpectedly. Retry or type below.', true);
    };
    recognition.onend = () => {
      if (active !== recognition) return;
      const transcript = [...finalResults.values()].filter(Boolean).join(' ');
      finish(recognition, transcript ? 'idle' : 'error', transcript ? 'Tap to speak' : 'No transcript received. Retry or type below.');
      if (transcript) onTranscript(transcript);
    };
    try { recognition.start(); }
    catch { finish(recognition, 'error', 'Could not start the microphone. Retry or type below.', true); }
  });

  show(unavailable ? 'error' : 'idle', unavailable || 'Tap to speak');
  window.addEventListener('pagehide', cancel);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
  return {
    cancel,
    setBusy(value) { busy = value; mic.disabled = busy || Boolean(unavailable) || phase === 'processing'; },
  };
}
