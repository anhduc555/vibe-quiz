// ============================================================
//  ScoreRing.jsx  —  Phase 3
//  Vòng tròn tiến độ SVG hiển thị điểm phần trăm, có animation.
// ============================================================

import { useEffect, useState } from 'react';
import { gradeFromScore } from '../lib/constants';
import './ScoreRing.css';

export default function ScoreRing({
  score = 0,
  size = 180,
  stroke = 14,
  showGrade = true,
  label = 'Score',
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const [displayed, setDisplayed] = useState(0);

  // Animate từ 0 → score
  useEffect(() => {
    let frame;
    const duration = 900;
    const start = performance.now();

    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayed(Math.round(clamped * eased));
      if (p < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clamped]);

  const radius        = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset        = circumference * (1 - displayed / 100);
  const { grade, label: gradeLabel, color } = gradeFromScore(clamped);

  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${label}: ${clamped}%`}>
        {/* track */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          strokeWidth={stroke}
        />
        {/* progress */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ filter: `drop-shadow(0 0 8px ${color}66)` }}
        />
      </svg>

      <div className="score-ring-center">
        <div className="score-ring-value font-display" style={{ color }}>
          {displayed}<span className="score-ring-pct">%</span>
        </div>
        {showGrade
          ? <div className="score-ring-grade" style={{ color }}>{grade} · {gradeLabel}</div>
          : <div className="score-ring-grade">{label}</div>}
      </div>
    </div>
  );
}