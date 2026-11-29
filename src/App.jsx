import React, { useEffect, useRef, useState } from 'react';
import ISLWorkspace from './ISLWorkspace';
import {
  AudioLines, Languages, Hand, MessageSquareText, ArrowLeftRight,
  Mic, MicOff, Volume2, Copy, RefreshCw, Camera, CameraOff,
  Send, Sparkles, ShieldCheck, Menu, X, Check, AlertCircle,
  Globe2, ChevronDown, Play, Pause, HeartHandshake, Settings2
} from 'lucide-react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const LANGUAGES = [
  ['English', 'en-US'], ['Hindi', 'hi-IN'], ['Spanish', 'es-ES'],
  ['French', 'fr-FR'], ['German', 'de-DE'], ['Arabic', 'ar-SA'],
  ['Bengali', 'bn-IN'], ['Tamil', 'ta-IN'], ['Portuguese', 'pt-PT'],
  ['Japanese', 'ja-JP'], ['Chinese', 'zh-CN'], ['Urdu', 'ur-PK']
];

const QUICK_PHRASES = [
  'Hello, how are you?',
  'Please help me.',
  'I need some water.',
  'Thank you.',
  'Please speak slowly.',
  'I do not understand.'
];

function App() {
  const [mode, setMode] = useState('voice');
  const [from, setFrom] = useState('en-US');
  const [to, setTo] = useState('hi-IN');
  const [spokenText, setSpokenText] = useState('');
  const [translated, setTranslated] = useState('');
  const [typedText, setTypedText] = useState('');
  const [translationBusy, setTranslationBusy] = useState(false);
  const [translationError, setTranslationError] = useState('');
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState('Ready when you are');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [handCount, setHandCount] = useState(0);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recognitionRef = useRef(null);

  const fromName = LANGUAGES.find(x => x[1] === from)?.[0] || 'English';
  const toName = LANGUAGES.find(x => x[1] === to)?.[0] || 'Hindi';

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
      streamRef.current?.getTracks?.().forEach(track => track.stop());
    };
  }, []);

useEffect(() => {
  if (!cameraOn || !videoRef.current || !streamRef.current) return;

  const video = videoRef.current;
  video.srcObject = streamRef.current;

  video.play().catch(error => {
    console.error('Video playback error:', error);
    setCameraError('Camera preview could not start. Please try again.');
  });
}, [cameraOn]);

useEffect(() => {
  if (!cameraOn) {
    setHandCount(0);
    return;
  }

  let cancelled = false;
  let animationFrameId;
  let handLandmarker = null;
  let lastVideoTime = -1;

  async function setupHandTracking() {
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'
      );

      if (cancelled) return;

      handLandmarker = await HandLandmarker.createFromOptions(
        vision,
        {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        }
      );

      if (cancelled) {
        handLandmarker.close();
        return;
      }

      function detectHands() {
        if (cancelled) return;

        const video = videoRef.current;

        if (
          video &&
          video.readyState >= 2 &&
          video.currentTime !== lastVideoTime
        ) {
          lastVideoTime = video.currentTime;

          const result = handLandmarker.detectForVideo(
            video,
            performance.now()
          );

          setHandCount(result.landmarks.length);
        }

        animationFrameId = requestAnimationFrame(detectHands);
      }

      detectHands();

    } catch (error) {
      console.error('Hand tracking error:', error);

      if (!cancelled) {
        setCameraError(
          'Hand tracking could not start. Please refresh and try again.'
        );
      }
    }
  }

  setupHandTracking();

  return () => {
    cancelled = true;
    cancelAnimationFrame(animationFrameId);

    if (handLandmarker) {
      handLandmarker.close();
    }

    setHandCount(0);
  };
}, [cameraOn]);

  async function translateText(text, source = from, target = to) {
    if (!text.trim()) return;
    setTranslationBusy(true);
    setTranslationError('');
    setTranslated('');
    try {
      // Demo translation provider. For production, proxy requests through a secure backend.
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(source.split('-')[0])}|${encodeURIComponent(target.split('-')[0])}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Translation service is unavailable right now.');
      const data = await response.json();
      const result = data?.responseData?.translatedText;
      if (!result) throw new Error('No translation was returned. Please try again.');
      setTranslated(result);
      setStatus('Translation ready');
    } catch (err) {
      setTranslationError(err.message || 'Could not translate this message.');
      setStatus('Translation needs attention');
    } finally {
      setTranslationBusy(false);
    }
  }

  function startListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setStatus('Speech recognition is not supported in this browser. Try Chrome.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = from;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onstart = () => { setListening(true); setStatus('Listening…'); };
    recognition.onresult = event => {
      let finalText = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }
      if (finalText) {
        setSpokenText(finalText);
        translateText(finalText);
      } else if (interim) {
        setSpokenText(interim);
      }
    };
    recognition.onerror = event => {
      setStatus(`Microphone issue: ${event.error}`);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
  }

  function speak(text, lang) {
    if (!text.trim()) return;
    if (!('speechSynthesis' in window)) {
      setStatus('Speech playback is not supported in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  }

  function swapLanguages() {
    setFrom(to);
    setTo(from);
    setSpokenText(translated);
    setTranslated(spokenText);
  }

async function startCamera() {
  setCameraError('');

  if (!navigator.mediaDevices?.getUserMedia) {
    setCameraError(
      'Camera requires HTTPS and a supported browser.'
    );
    return;
  }

  try {
    let stream;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false
      });
    } catch {
      // Fallback for devices that do not support
      // the preferred camera setting.
      stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });
    }

    streamRef.current = stream;
    setCameraOn(true);

  } catch (error) {
    console.error('Camera error:', error);

    setCameraError(
      error.name === 'NotAllowedError'
        ? 'Please allow camera permission in your browser settings.'
        : 'Camera unavailable. Please check your camera and try again.'
    );
  }
}

function stopCamera() {
  streamRef.current?.getTracks().forEach(track => {
    track.stop();
  });

  if (videoRef.current) {
    videoRef.current.pause();
    videoRef.current.srcObject = null;
  }

  streamRef.current = null;
  setCameraOn(false);
}


  function selectMode(next) {
    setMode(next);
    setMobileMenu(false);
    if (next !== 'visual') stopCamera();
  }

  async function copyText(text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setStatus('Copy is unavailable in this browser.');
    }
  }

  const navItems = [
    { id: 'voice', label: 'Voice translator', icon: AudioLines },
    { id: 'visual', label: 'Visual communication', icon: Hand },
    { id: 'text', label: 'Text to speech', icon: MessageSquareText },
    { id: 'conversation', label: 'Two-way conversation', icon: ArrowLeftRight }
  ];

  return (
    <div className={`app-shell ${largeText ? 'large-text' : ''}`}>
      <header className="topbar">
        <a className="brand" href="#" onClick={() => selectMode('voice')} aria-label="VOXERA home">
          <span className="brand-mark">V</span>
          <span>VOXERA<span className="brand-dot">.</span><small>COMMUNICATION WITHOUT BARRIERS</small></span>
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.map(item => <button key={item.id} className={`nav-link ${mode === item.id ? 'active' : ''}`} onClick={() => selectMode(item.id)}><item.icon size={16}/>{item.label}</button>)}
        </nav>
        <div className="top-actions">
          <button className="icon-button accessibility-toggle" title="Toggle larger text" onClick={() => setLargeText(v => !v)}><Settings2 size={18}/><span className="sr-only">Toggle larger text</span></button>
          <button className="menu-toggle" onClick={() => setMobileMenu(v => !v)} aria-label="Toggle menu">{mobileMenu ? <X/> : <Menu/>}</button>
          <span className="status-pill"><span className="status-dot"/> Prototype</span>
        </div>
      </header>

      {mobileMenu && <div className="mobile-menu">{navItems.map(item => <button key={item.id} onClick={() => selectMode(item.id)}><item.icon size={18}/>{item.label}</button>)}</div>}

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><Sparkles size={14}/> COMMUNICATION, REIMAGINED</div>
            <h1>Every voice.<br/><span>Every way.</span></h1>
            <p>Connect beyond language and speech barriers. Choose how you communicate — VOXERA helps bring your message across.</p>
            <div className="hero-proof"><span><ShieldCheck size={16}/> Designed with accessibility in mind</span><span><Globe2 size={16}/> Multiple languages</span></div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
            <div className="orb orb-main"><AudioLines size={44}/></div>
            <div className="orb orb-small orb-a"><Languages size={22}/></div>
            <div className="orb orb-small orb-b"><Hand size={22}/></div>
            <div className="orb orb-small orb-c"><MessageSquareText size={22}/></div>
            <div className="art-caption">One world. Many ways to communicate.</div>
          </div>
        </section>

        <section className="workspace">
          <div className="section-heading">
            <div><div className="eyebrow">YOUR COMMUNICATION SPACE</div><h2>How would you like to connect?</h2></div>
            <span className="secure-note"><ShieldCheck size={15}/> Your controls, your choice</span>
          </div>
          <div className="mode-grid">
            {navItems.map(item => <button key={item.id} className={`mode-card ${mode === item.id ? 'selected' : ''}`} onClick={() => selectMode(item.id)}>
              <span className="mode-icon"><item.icon size={21}/></span><span className="mode-title">{item.label}</span><span className="mode-desc">{item.id === 'voice' ? 'Translate spoken conversations.' : item.id === 'visual' ? 'Use camera and quick message tools.' : item.id === 'text' ? 'Turn typed words into speech.' : 'Switch between two speakers.'}</span><span className="mode-arrow">↗</span>
            </button>)}
          </div>

          {mode === 'voice' && <section className="panel">
            <PanelTitle icon={<AudioLines/>} title="Voice translator" subtitle="Speak naturally. Translate your message into another language."/>
            <LanguageBar from={from} to={to} setFrom={setFrom} setTo={setTo} onSwap={swapLanguages}/>
            <div className="translation-grid">
              <div className="language-card">
                <div className="card-top"><span>{fromName}</span><span className="live-label">INPUT</span></div>
                <textarea value={spokenText} onChange={e => setSpokenText(e.target.value)} placeholder="Your spoken words will appear here. You can also type a message…" rows="5"/>
                <div className="card-controls"><button className={`primary-button ${listening ? 'recording' : ''}`} onClick={startListening}>{listening ? <MicOff size={17}/> : <Mic size={17}/>} {listening ? 'Stop listening' : 'Start speaking'}</button><button className="round-button" onClick={() => speak(spokenText, from)} title="Play original message"><Volume2 size={18}/></button></div>
              </div>
              <div className="language-card output-card">
                <div className="card-top"><span>{toName}</span><span className="live-label output-label">TRANSLATION</span></div>
                <div className="translated-text">{translationBusy ? <span className="muted"><RefreshCw className="spin" size={16}/> Translating…</span> : translated || <span className="placeholder">Your translation will appear here.</span>}</div>
                <div className="card-controls"><button className="primary-button" onClick={() => translateText(spokenText)} disabled={!spokenText.trim() || translationBusy}><Languages size={17}/> Translate</button><button className="round-button" onClick={() => speak(translated, to)} title="Play translation" disabled={!translated}><Volume2 size={18}/></button><button className="round-button" onClick={() => copyText(translated)} title="Copy translation" disabled={!translated}>{copied ? <Check size={18}/> : <Copy size={18}/>}</button></div>
              </div>
            </div>
            {translationError && <p className="error-note"><AlertCircle size={15}/>{translationError}</p>}
            <p className="status-line"><span className="status-dot"/> {status}</p>
          </section>}

          {mode === 'visual' && <section className="panel">
            <PanelTitle icon={<Hand/>} title="Visual communication" subtitle="Use a camera preview and quick messages to make communication easier."/>
           <div className="notice"><AlertCircle size={17}/><span><strong>Prototype note:</strong> Automatic sign-language recognition is not enabled in this version. Sign languages have their own grammar and regional variations; this screen currently provides a camera preview and message tools, not sign interpretation.</span></div>
            <div className="visual-grid">
              <div className="camera-box">
                {cameraOn ? <video ref={videoRef} autoPlay playsInline muted/> : <div className="camera-placeholder"><Camera size={34}/><strong>Camera preview</strong><span>Allow camera access to start a live preview.</span></div>}
                <button className={`primary-button camera-button ${cameraOn ? 'secondary-button' : ''}`} onClick={cameraOn ? stopCamera : startCamera}>
{cameraOn ? <CameraOff size={17}/> : <Camera size={17}/>}
{cameraOn ? 'Turn camera off' : 'Turn camera on'}
</button>
  {cameraOn && (
  <div className="hand-detection-status">
    <Hand size={17} />
    <span>
      Hands detected: <strong>{handCount}</strong>
    </span>
    <span className="live-label">LIVE</span>
  </div>
)}

              </div>
              <div className="phrase-box"><div className="card-top"><span>Quick messages</span><span className="live-label">TAP TO SPEAK</span></div><p className="muted small">Choose a phrase to display and speak it aloud.</p><div className="phrase-list">{QUICK_PHRASES.map(phrase => <button key={phrase} className="phrase-button" onClick={() => {setTypedText(phrase); speak(phrase, to);}}>{phrase}<Volume2 size={16}/></button>)}</div></div>
            </div>
            <div className="compose-row"><input value={typedText} onChange={e => setTypedText(e.target.value)} placeholder="Type your own message…"/><button className="primary-button" onClick={() => speak(typedText, to)} disabled={!typedText.trim()}><Volume2 size={17}/> Speak message</button></div>
          </section>}

          {mode === 'text' && <section className="panel">
            <PanelTitle icon={<MessageSquareText/>} title="Text to speech" subtitle="Type what you want to say and let your device speak it aloud."/>
            <div className="single-compose">
              <label htmlFor="tts-language">Voice language</label>
              <select id="tts-language" value={to} onChange={e => setTo(e.target.value)}>{LANGUAGES.map(([name, code]) => <option key={code} value={code}>{name}</option>)}</select>
              <label htmlFor="tts-text">Your message</label>
              <textarea id="tts-text" rows="6" value={typedText} onChange={e => setTypedText(e.target.value)} placeholder="Write your message here…"/>
              <div className="compose-footer"><span className="muted small">{typedText.length} characters</span><button className="primary-button" onClick={() => speak(typedText, to)} disabled={!typedText.trim()}><Volume2 size={17}/> Speak message</button></div>
            </div>
            <div className="tip-card"><HeartHandshake size={19}/><span>You can use this feature to share messages without needing to speak aloud.</span></div>
          </section>}

          {mode === 'conversation' && <section className="panel">
            <PanelTitle icon={<ArrowLeftRight/>} title="Two-way conversation" subtitle="Take turns speaking. Translate each message for the other person."/>
            <LanguageBar from={from} to={to} setFrom={setFrom} setTo={setTo} onSwap={swapLanguages}/>
            <div className="two-way-grid">
              <div className="speaker-card"><div className="speaker-heading"><span className="speaker-avatar">A</span><div><strong>Speaker A</strong><small>{fromName}</small></div></div><textarea rows="4" value={spokenText} onChange={e => setSpokenText(e.target.value)} placeholder="Speaker A's message…"/><div className="speaker-actions"><button className="primary-button" onClick={startListening}><Mic size={16}/> {listening ? 'Listening…' : 'Speak'}</button><button className="text-button" onClick={() => translateText(spokenText, from, to)} disabled={!spokenText.trim()}>Translate for B</button></div></div>
              <div className="speaker-card"><div className="speaker-heading"><span className="speaker-avatar avatar-two">B</span><div><strong>Speaker B</strong><small>{toName}</small></div></div><div className="translated-text compact">{translated || <span className="placeholder">Speaker A's translation appears here.</span>}</div><div className="speaker-actions"><button className="primary-button" onClick={() => speak(translated, to)} disabled={!translated}><Volume2 size={16}/> Play for B</button><button className="text-button" onClick={() => {setFrom(to);setTo(from);setSpokenText('');setTranslated('');}}>Switch speakers</button></div></div>
            </div>
            <div className="notice"><AlertCircle size={17}/><span>For the return turn, switch speakers and use the microphone again. Always confirm important translations with the other person.</span></div>
          </section>}
        </section>

        <section className="principles">
          <div><span className="principle-icon"><HeartHandshake/></span><strong>People first</strong><p>Built around different ways people communicate.</p></div>
          <div><span className="principle-icon"><ShieldCheck/></span><strong>Clear and careful</strong><p>Encourages review and confirmation of messages.</p></div>
          <div><span className="principle-icon"><Globe2/></span><strong>More connected</strong><p>Designed to help conversations cross barriers.</p></div>
        </section>
      </main>

      <footer><a className="footer-brand" href="#">VOXERA<span>.</span></a><span>Communication without barriers.</span><span className="footer-note">An early prototype — not for emergency or critical communication.</span></footer>
    </div>
  );
}

function PanelTitle({icon, title, subtitle}) {
  return <div className="panel-title"><span className="panel-title-icon">{icon}</span><div><h3>{title}</h3><p>{subtitle}</p></div></div>;
}

function LanguageBar({from, to, setFrom, setTo, onSwap}) {
  return <div className="language-bar">
    <div className="language-select"><label>FROM</label><select value={from} onChange={e => setFrom(e.target.value)}>{LANGUAGES.map(([name, code]) => <option key={code} value={code}>{name}</option>)}</select></div>
    <button className="swap-button" onClick={onSwap} title="Swap languages"><ArrowLeftRight size={18}/></button>
    <div className="language-select"><label>TO</label><select value={to} onChange={e => setTo(e.target.value)}>{LANGUAGES.map(([name, code]) => <option key={code} value={code}>{name}</option>)}</select></div>
  </div>;
}

export default App;
