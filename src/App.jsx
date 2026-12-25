import React, { useEffect, useRef, useState } from 'react';
import { calculateAngle, EXERCISES, POSE_CONNECTIONS } from './poseMath';
import { getDemoPose } from './demoPoses';

const NOTEBOOK_URL =
  'https://github.com/rudraksha541/Gesture-Fitness/blob/main/Media%20Pipe%20Pose%20Tutorial.ipynb';

function drawPoseOnCanvas(ctx, width, height, lm, exercise, angle, postureStatus) {
  ctx.clearRect(0, 0, width, height);
  if (!lm) return;

  const lineColor =
    postureStatus === 'warn' ? 'rgba(251, 113, 133, 0.9)' : 'rgba(52, 211, 153, 0.85)';
  const [iA, iB, iC] = exercise.landmarks;

  // Draw skeletal connections
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = lineColor;
  POSE_CONNECTIONS.forEach(([a, b]) => {
    const p1 = lm[a];
    const p2 = lm[b];
    if (!p1 || !p2) return;
    ctx.beginPath();
    ctx.moveTo(p1.x * width, p1.y * height);
    ctx.lineTo(p2.x * width, p2.y * height);
    ctx.stroke();
  });

  // Highlight active tracked limb segment in neon lime
  if (lm[iA] && lm[iB] && lm[iC]) {
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = postureStatus === 'warn' ? '#fb7185' : '#cdf564';
    ctx.beginPath();
    ctx.moveTo(lm[iA].x * width, lm[iA].y * height);
    ctx.lineTo(lm[iB].x * width, lm[iB].y * height);
    ctx.lineTo(lm[iC].x * width, lm[iC].y * height);
    ctx.stroke();

    // Draw joint angle arc
    const bx = lm[iB].x * width;
    const by = lm[iB].y * height;
    const a1 = Math.atan2(lm[iA].y * height - by, lm[iA].x * width - bx);
    const a2 = Math.atan2(lm[iC].y * height - by, lm[iC].x * width - bx);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    ctx.beginPath();
    ctx.arc(bx, by, 34, a1, a1 + diff, diff < 0);
    ctx.strokeStyle = 'rgba(205, 245, 100, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Joint degree callout
    ctx.font = '700 14px "Space Grotesk", sans-serif';
    const label = `${Math.round(angle)}°`;
    const lx = bx + 16;
    const ly = by - 14;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.85)';
    ctx.beginPath();
    ctx.roundRect(lx - 8, ly - 15, 48, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#cdf564';
    ctx.fillText(label, lx, ly);
  }

  // Draw head silhouette circle
  if (lm[0]) {
    ctx.beginPath();
    ctx.arc(lm[0].x * width, lm[0].y * height, 20, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 245, 100, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Draw landmark nodes
  Object.entries(lm).forEach(([idx, pt]) => {
    const num = Number(idx);
    if (!pt || num === 0) return;
    const isActive = num === iA || num === iB || num === iC;
    const x = pt.x * width;
    const y = pt.y * height;
    ctx.beginPath();
    ctx.arc(x, y, isActive ? 7.5 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? '#cdf564' : '#34d399';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#080c12';
    ctx.stroke();
  });
}

export default function App() {
  const [exerciseId, setExerciseId] = useState('squat');
  const [mode, setMode] = useState('demo'); // 'demo' | 'loading' | 'live'
  const [demoPaused, setDemoPaused] = useState(false);
  const [reps, setReps] = useState(0);
  const [stage, setStage] = useState('READY');
  const [angle, setAngle] = useState(160);
  const [posture, setPosture] = useState({
    status: 'good',
    title: 'Solid posture tracking',
    message: 'Simulated MediaPipe pose feed active. Click "Start Live Camera" to use your webcam.',
  });
  const [cameraError, setCameraError] = useState('');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const repsRef = useRef(0);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(null);

  const exercise = EXERCISES[exerciseId];

  const resetCounter = () => {
    repsRef.current = 0;
    stageRef.current = null;
    setReps(0);
    setStage('READY');
  };

  const handleExerciseChange = (id) => {
    setExerciseId(id);
    resetCounter();
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setMode('demo');
    setCameraError('');
  };

  const startCamera = async () => {
    setCameraError('');
    setMode('loading');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 960 }, height: { ideal: 600 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      if (!landmarkerRef.current) {
        const vision = await import(
          /* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm'
        );
        const filesetResolver = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        landmarkerRef.current = await vision.PoseLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      }
      resetCounter();
      setMode('live');
    } catch (err) {
      console.error(err);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraError(
        'Could not start webcam or load MediaPipe model. Running interactive Demo Mode instead.'
      );
      setMode('demo');
    }
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Main render loop (Demo animation or Live webcam MediaPipe inference)
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const ex = EXERCISES[exerciseId];
    let lastTime = performance.now();
    let phase = 0;
    let lastVideoTime = -1;

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      let lm = null;

      if (mode === 'live' && videoRef.current && landmarkerRef.current) {
        const video = videoRef.current;
        if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          const result = landmarkerRef.current.detectForVideo(video, now);
          if (result?.landmarks?.[0]) {
            // Mirror X to match CSS mirrored webcam feed
            lm = {};
            result.landmarks[0].forEach((p, idx) => {
              lm[idx] = { x: 1 - p.x, y: p.y, z: p.z, visibility: p.visibility };
            });
          }
        }
      } else {
        if (!demoPaused) {
          phase = (phase + dt * 0.42) % 1;
        }
        lm = getDemoPose(exerciseId, phase);
      }

      if (lm) {
        const [iA, iB, iC] = ex.landmarks;
        const a = lm[iA];
        const b = lm[iB];
        const c = lm[iC];
        if (a && b && c) {
          const curAngle = calculateAngle(a, b, c);
          setAngle(curAngle);

          if (curAngle > ex.downAngle) {
            if (stageRef.current !== 'down') {
              stageRef.current = 'down';
              setStage('DOWN');
            }
          }
          if (curAngle < ex.upAngle && stageRef.current === 'down') {
            stageRef.current = 'up';
            repsRef.current += 1;
            setReps(repsRef.current);
            setStage('UP');
          }

          const check = ex.postureCheck(curAngle, lm);
          setPosture(check);
          drawPoseOnCanvas(ctx, rect.width, rect.height, lm, ex, curAngle, check.status);
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [exerciseId, mode, demoPaused]);

  const pct = Math.max(
    0,
    Math.min(
      100,
      Math.round(((exercise.maxDisplay - angle) / (exercise.maxDisplay - exercise.minDisplay)) * 100)
    )
  );
  const ringCircumference = 2 * Math.PI * 38;
  const ringOffset = ringCircumference * (1 - pct / 100);

  return (
    <div className="app">
      <div className="ambient ambient--a" aria-hidden="true" />
      <div className="ambient ambient--b" aria-hidden="true" />

      <header className="topbar">
        <div className="container topbar__inner">
          <div className="brand">
            <div className="brand__logo" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="5" r="2.2" />
                <path d="M5 10l7 2 7-2M12 12v4l-3 5M12 16l3 5" />
              </svg>
            </div>
            <div>
              <h1>Gesture Fitness</h1>
              <p>AI Rep Counter &amp; Posture Correction System</p>
            </div>
          </div>

          <div className="topbar__right">
            <div className="mode-pill">
              <span className={`mode-dot ${mode === 'live' ? 'is-live' : ''}`} />
              <span>{mode === 'live' ? 'Live Webcam' : mode === 'loading' ? 'Loading AI...' : 'Interactive Demo'}</span>
            </div>
            <a href={NOTEBOOK_URL} target="_blank" rel="noopener noreferrer" className="ghost-link">
              Python Notebook ↗
            </a>
          </div>
        </div>
      </header>

      <main className="container workspace">
        <section className="stage-col">
          <div className="exercise-bar">
            <div className="exercise-tabs" role="tablist" aria-label="Select exercise">
              {Object.values(EXERCISES).map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  role="tab"
                  aria-selected={exerciseId === ex.id}
                  className={`exercise-tab ${exerciseId === ex.id ? 'is-active' : ''}`}
                  onClick={() => handleExerciseChange(ex.id)}
                >
                  {ex.shortLabel}
                </button>
              ))}
            </div>
            <span className="joint-chip">Tracking: {exercise.jointLabel}</span>
          </div>

          <div className="viewport">
            <div className="viewport-grid" aria-hidden="true" />
            <video ref={videoRef} playsInline muted className={mode === 'live' ? 'is-visible' : ''} />
            <canvas ref={canvasRef} />
            <div className="reticle reticle--tl" aria-hidden="true" />
            <div className="reticle reticle--tr" aria-hidden="true" />
            <div className="reticle reticle--bl" aria-hidden="true" />
            <div className="reticle reticle--br" aria-hidden="true" />

            <div className="hud-badge">
              {mode === 'live' ? 'LIVE MEDIAPIPE POSE' : `DEMO · ${exercise.name.toUpperCase()}`}
            </div>
            <div className="hud-angle">{Math.round(angle)}°</div>
          </div>

          <div className="controls-row">
            {mode === 'live' ? (
              <button type="button" className="btn btn--danger" onClick={stopCamera}>
                Stop Live Camera
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary"
                onClick={startCamera}
                disabled={mode === 'loading'}
              >
                {mode === 'loading' ? 'Starting Camera...' : 'Start Live Camera'}
              </button>
            )}

            {mode === 'demo' && (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setDemoPaused((p) => !p)}
              >
                {demoPaused ? 'Resume Demo' : 'Pause Demo'}
              </button>
            )}

            <button type="button" className="btn btn--ghost" onClick={resetCounter}>
              Reset Counter
            </button>
          </div>

          {cameraError && <div className="error-banner">{cameraError}</div>}
        </section>

        <aside className="telemetry-col">
          <div className="card">
            <div className="card__label">Live Rep Telemetry</div>
            <div className="counter-grid">
              <div className="rep-box">
                <div className="rep-box__num">{reps}</div>
                <div className="rep-box__target">Target: {exercise.targetReps} reps</div>
              </div>
              <div className="stage-box">
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                  Stage
                </div>
                <div className="stage-box__val">{stage}</div>
              </div>
            </div>

            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="progress-meta">
              <span>Range of Motion</span>
              <span>{pct}%</span>
            </div>
          </div>

          <div className="card">
            <div className="card__label">Active Joint Angle</div>
            <div className="gauge-row">
              <svg className="gauge-svg" viewBox="0 0 96 96" aria-hidden="true">
                <circle cx="48" cy="48" r="38" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="9" />
                <circle
                  cx="48"
                  cy="48"
                  r="38"
                  fill="none"
                  stroke={posture.status === 'warn' ? '#fb7185' : '#cdf564'}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 48 48)"
                />
                <text
                  x="48"
                  y="53"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontFamily="Space Grotesk, sans-serif"
                  fontSize="18"
                  fontWeight="700"
                >
                  {pct}%
                </text>
              </svg>
              <div>
                <div className="gauge-val">{Math.round(angle)}°</div>
                <div className="gauge-sub">
                  Threshold: {exercise.upAngle}° – {exercise.downAngle}°
                </div>
              </div>
            </div>
          </div>

          <div className={`card posture-card is-${posture.status}`}>
            <div className="card__label">Posture Correction</div>
            <div className="posture-title">{posture.title}</div>
            <p className="posture-msg">{posture.message}</p>
          </div>

          <div className="card">
            <div className="card__label">Coaching Cue</div>
            <p className="tip-text">{exercise.tip}</p>
          </div>
        </aside>
      </main>

      <footer className="footer">
        <div className="container footer__inner">
          <span>Powered by MediaPipe Pose Landmarks · React &amp; HTML5 Canvas</span>
          <span>Gesture Fitness · Rudraksha Kambale</span>
        </div>
      </footer>
    </div>
  );
}
