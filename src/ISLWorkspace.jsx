aimport React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  Camera, Video, Upload, Hand, Download, Volume2,
  Square, Image as ImageIcon
} from 'lucide-react';

const PHRASES = [
  { emoji: '👋', text: 'Hello' },
  { emoji: '🙏', text: 'Thank you' },
  { emoji: '💧', text: 'I need water' },
  { emoji: '🍽️', text: 'I need food' },
  { emoji: '🆘', text: 'Please help me' },
  { emoji: '🏠', text: 'I want to go home' },
  { emoji: '😊', text: 'I am happy' },
  { emoji: '❓', text: 'I do not understand' }
];

export default function ISLWorkspace() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const landmarkerPromiseRef = useRef(null);
  const animationRef = useRef(null);
  const liveActiveRef = useRef(false);
  const recordedActiveRef = useRef(false);
  const lastSampleRef = useRef(0);

  const [mode, setMode] = useState('live');
  const [cameraOn, setCameraOn] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [status, setStatus] = useState('Ready');
  const [handCount, setHandCount] = useState(0);
  const [samples, setSamples] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  function stopFrameLoop() {
    liveActiveRef.current = false;
    recordedActiveRef.current = false;
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      stopFrameLoop();
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  async function loadLandmarker() {
    if (landmarkerRef.current) return landmarkerRef.current;
    if (landmarkerPromiseRef.current) return landmarkerPromiseRef.current;

    const loadPromise = (async () => {
      setLoading(true);
      setStatus('Loading hand tracker...');

      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'
        );

        const options = {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
          },
          runningMode: 'VIDEO',
          numHands: 2
        };

        try {
          landmarkerRef.current = await HandLandmarker.createFromOptions(
            vision,
            { ...options, baseOptions: { ...options.baseOptions, delegate: 'GPU' } }
          );
        } catch (gpuError) {
          console.warn('GPU hand tracking unavailable; trying CPU.', gpuError);
          landmarkerRef.current = await HandLandmarker.createFromOptions(
            vision,
            { ...options, baseOptions: { ...options.baseOptions, delegate: 'CPU' } }
          );
        }

        setStatus('Hand tracker ready');
        return landmarkerRef.current;
      } catch (error) {
        console.error(error);
        setStatus('Could not load hand tracker. Check your internet connection and try again.');
        throw error;
      } finally {
        setLoading(false);
        landmarkerPromiseRef.current = null;
      }
    })();

    landmarkerPromiseRef.current = loadPromise;
    return loadPromise;
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('Camera access is not available in this browser or page context.');
      return;
    }

    try {
      stopFrameLoop();
      setStatus('Requesting camera permission...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false
      });

      streamRef.current = stream;
      setMode('live');
      setCameraOn(true);
      setHandCount(0);
      setStatus('Camera permission granted. Starting preview...');
    } catch (error) {
      console.error(error);
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setCameraOn(false);
      setStatus('Camera unavailable. Please allow camera access and try again.');
    }
  }

  function stopCamera() {
    stopFrameLoop();

    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }

    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setCameraOn(false);
    setHandCount(0);
    setStatus('Camera stopped');
  }

  function recordHandResult(result) {
    const hands = result.landmarks || [];
    setHandCount(hands.length);

    if (hands.length) {
      setSamples(previous => [
        ...previous,
        {
          time: Date.now(),
          hands: result.landmarks,
          handedness: result.handedness
        }
      ].slice(-1200));
    }
  }

  function detectLive() {
    if (!liveActiveRef.current) return;

    const video = videoRef.current;
    const landmarker = landmarkerRef.current;

    if (!streamRef.current || !video || !landmarker) {
      stopFrameLoop();
      return;
    }

    if (video.readyState >= 2) {
      const now = performance.now();

      if (now - lastSampleRef.current > 100) {
        try {
          recordHandResult(landmarker.detectForVideo(video, now));
        } catch (error) {
          console.error('Live hand detection error:', error);
        }
        lastSampleRef.current = now;
      }
    }

    animationRef.current = requestAnimationFrame(detectLive);
  }

  useEffect(() => {
    if (!cameraOn || mode !== 'live' || !streamRef.current) return;

    let cancelled = false;

    async function setupCamera() {
      const video = videoRef.current;
      const stream = streamRef.current;
      if (!video || !stream) return;

      try {
        video.srcObject = stream;
        await video.play();
        await loadLandmarker();

        if (cancelled) return;

        lastSampleRef.current = 0;
        liveActiveRef.current = true;
        setStatus('Camera tracking is running');
        detectLive();
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          streamRef.current?.getTracks().forEach(track => track.stop());
          streamRef.current = null;
          setCameraOn(false);
          setHandCount(0);
          setStatus('Could not start camera tracking. Check permission and internet, then try again.');
        }
      }
    }

    setupCamera();

    return () => {
      cancelled = true;
      liveActiveRef.current = false;
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [cameraOn, mode]);

  function handleRecordedVideo(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setStatus('Please choose a video file.');
      event.target.value = '';
      return;
    }

    stopCamera();
    stopFrameLoop();
    setMode('recorded');
    setVideoUrl(URL.createObjectURL(file));
    setSamples([]);
    setHandCount(0);
    setStatus('Video loaded. Press play to begin hand tracking.');
    event.target.value = '';
  }

  async function trackRecordedVideo() {
    const video = videoRef.current;
    if (!video) return;

    stopFrameLoop();

    try {
      const landmarker = await loadLandmarker();
      if (videoRef.current !== video || video.paused || video.ended) return;

      recordedActiveRef.current = true;
      setStatus('Tracking recorded video...');

      function processFrame() {
        if (!recordedActiveRef.current || video.paused || video.ended) return;

        if (video.readyState >= 2) {
          const now = performance.now();
          try {
            recordHandResult(landmarker.detectForVideo(video, now));
          } catch (error) {
            console.error('Recorded video hand detection error:', error);
          }
        }

        animationRef.current = requestAnimationFrame(processFrame);
      }

      processFrame();
    } catch (error) {
      console.error(error);
      setStatus('Could not start video tracking. Check your internet connection and try again.');
    }
  }

  function pauseRecordedTracking() {
    recordedActiveRef.current = false;
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    setStatus('Video paused');
  }

  function finishRecordedTracking() {
    pauseRecordedTracking();
    setHandCount(0);
    setStatus('Video finished');
  }

  function exportSamples() {
    if (!samples.length) {
      setStatus('No hand data captured yet.');
      return;
    }

    const data = {
      project: 'VOXERA',
      language: 'Indian Sign Language (ISL) research',
      note: 'Hand landmarks only. These are not translated sign labels.',
      samples
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'voxera-isl-landmarks.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Landmark data exported');
  }

  function speak(text) {
    setMessage(text);

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-IN';
      window.speechSynthesis.speak(utterance);
    }
  }

  return (
    <section className="panel">
      <div className="panel-title">
        <Hand size={22} />
        <div>
          <h2>ISL Communication Workspace</h2>
          <p>Indian Sign Language — camera and communication tools</p>
        </div>
      </div>

      <div className="notice">
        Hand tracking is available in this prototype. Actual ISL sign
        recognition and translation require a trained and validated model.
      </div>

      <div className="visual-grid">
        <div className="camera-box">
          <div className="isl-mode-tabs">
            <button onClick={() => { stopCamera(); setMode('live'); }}>
              <Camera size={16} /> Live camera
            </button>
            <button onClick={() => { stopCamera(); setMode('recorded'); }}>
              <Video size={16} /> Recorded video
            </button>
          </div>

          {mode === 'live' ? (
            <>
              {cameraOn ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="isl-video"
                />
              ) : (
                <div className="camera-placeholder">
                  <Camera size={38} />
                  <p>Start your camera to begin hand tracking</p>
                </div>
              )}

              <button onClick={cameraOn ? stopCamera : startCamera} disabled={loading && !cameraOn}>
                {cameraOn ? <Square size={16} /> : <Camera size={16} />}
                {cameraOn ? 'Stop camera' : 'Start camera'}
              </button>
            </>
          ) : (
            <>
              <label className="isl-upload-control">
                <Upload size={16} /> Choose a video
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleRecordedVideo}
                />
              </label>

              {videoUrl && (
                <video
                  ref={videoRef}
                  src={videoUrl}
                  controls
                  playsInline
                  className="isl-video"
                  onPlay={trackRecordedVideo}
                  onPause={pauseRecordedTracking}
                  onEnded={finishRecordedTracking}
                />
              )}
            </>
          )}

          <div className="hand-detection-status">
            <Hand size={17} />
            Hands detected: {handCount}
          </div>

          <p className="isl-status" role="status">{loading ? 'Loading hand tracker...' : status}</p>
        </div>

        <div className="phrase-box">
          <h3><ImageIcon size={18} /> Picture communication board</h3>
          <p>Select a message to display and speak it.</p>

          <div className="isl-phrase-grid">
            {PHRASES.map(phrase => (
              <button
                key={phrase.text}
                onClick={() => speak(phrase.text)}
                className="isl-phrase"
              >
                <span>{phrase.emoji}</span>
                {phrase.text}
              </button>
            ))}
          </div>

          {message && (
            <div className="isl-message">
              <p>{message}</p>
              <button onClick={() => speak(message)}>
                <Volume2 size={16} /> Speak again
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="isl-data-panel">
        <div>
          <h3>Hand tracking data</h3>
          <p>{samples.length} samples collected</p>
          <p>Data can help us prepare and test a future ISL recognition model.</p>
        </div>

        <button onClick={exportSamples} disabled={!samples.length}>
          <Download size={16} /> Export data
        </button>
      </div>
    </section>
  );
}
