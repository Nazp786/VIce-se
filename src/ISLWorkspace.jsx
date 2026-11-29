
import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  Camera, Video, Upload, Hand, Download, Volume2,
  Square, Play, Image as ImageIcon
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
  const animationRef = useRef(null);
  const lastSampleRef = useRef(0);

  const [mode, setMode] = useState('live');
  const [cameraOn, setCameraOn] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [status, setStatus] = useState('Ready');
  const [handCount, setHandCount] = useState(0);
  const [samples, setSamples] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach(track => track.stop());
      cancelAnimationFrame(animationRef.current);
      landmarkerRef.current?.close();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  async function loadLandmarker() {
    if (landmarkerRef.current) return landmarkerRef.current;

    setLoading(true);
    setStatus('Loading hand tracker...');

    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'
      );

      landmarkerRef.current = await HandLandmarker.createFromOptions(
        vision,
        {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU'
          },
          runningMode: 'VIDEO',
          numHands: 2
        }
      );

      setStatus('Hand tracker ready');
      return landmarkerRef.current;
    } catch (error) {
      console.error(error);
      setStatus('Could not load hand tracker. Check internet connection.');
      throw error;
    } finally {
      setLoading(false);
    }
  }

  async function startCamera() {
    try {
      setStatus('Requesting camera permission...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false
      });

      streamRef.current = stream;
      setMode('live');
      setCameraOn(true);

      requestAnimationFrame(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          await loadLandmarker();
          detectLive();
        }
      });
    } catch (error) {
      console.error(error);
      setStatus('Camera unavailable. Please allow camera access.');
    }
  }

  function stopCamera() {
    cancelAnimationFrame(animationRef.current);
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setCameraOn(false);
    setHandCount(0);
    setStatus('Camera stopped');
  }

  function detectLive() {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;

    if (!video || !landmarker || video.readyState < 2) {
      animationRef.current = requestAnimationFrame(detectLive);
      return;
    }

    const now = performance.now();

    if (now - lastSampleRef.current > 100) {
      try {
        const result = landmarker.detectForVideo(video, now);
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
      } catch (error) {
        console.error(error);
      }

      lastSampleRef.current = now;
    }

    animationRef.current = requestAnimationFrame(detectLive);
  }

  async function handleRecordedVideo(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const newUrl = URL.createObjectURL(file);

    stopCamera();
    setMode('recorded');
    setVideoUrl(newUrl);
    setSamples([]);
    setHandCount(0);
    setStatus('Video loaded. Press play to begin tracking.');
  }

  async function trackRecordedVideo() {
    const video = videoRef.current;
    if (!video) return;

    try {
      const landmarker = await loadLandmarker();

      function processFrame() {
        if (!video || video.paused || video.ended) return;

        const now = performance.now();

        try {
          const result = landmarker.detectForVideo(video, now);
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
        } catch (error) {
          console.error(error);
        }

        animationRef.current = requestAnimationFrame(processFrame);
      }

      video.onplay = () => {
        cancelAnimationFrame(animationRef.current);
        processFrame();
      };

      if (!video.paused) processFrame();
      setStatus('Tracking recorded video...');
    } catch (error) {
      setStatus('Could not start video tracking.');
    }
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
    link.click();
    URL.revokeObjectURL(url);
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

              <button onClick={cameraOn ? stopCamera : startCamera}>
                {cameraOn ? <Square size={16} /> : <Camera size={16} />}
                {cameraOn ? 'Stop camera' : 'Start camera'}
              </button>
            </>
          ) : (
            <>
              <input
                type="file"
                accept="video/*"
                onChange={handleRecordedVideo}
              />

              {videoUrl && (
                <video
                  ref={videoRef}
                  src={videoUrl}
                  controls
                  playsInline
                  className="isl-video"
                  onPlay={trackRecordedVideo}
                />
              )}
            </>
          )}

          <div className="hand-detection-status">
            <Hand size={17} />
            Hands detected: {handCount}
          </div>

          <p className="isl-status">{status}</p>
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
