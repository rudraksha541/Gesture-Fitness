// Exact joint-angle formula ported from Rudraksha's Media Pipe Pose Tutorial.ipynb
export function calculateAngle(a, b, c) {
  const radians =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((radians * 180.0) / Math.PI);
  if (angle > 180.0) {
    angle = 360.0 - angle;
  }
  return angle;
}

// Exercise definitions & posture thresholds (MediaPipe 33-landmark indices)
export const EXERCISES = {
  curl: {
    id: 'curl',
    name: 'Bicep Curls',
    shortLabel: 'Bicep Curls',
    jointLabel: 'Shoulder · Elbow · Wrist',
    // Left arm: 11 (shoulder), 13 (elbow), 15 (wrist)
    landmarks: [11, 13, 15],
    downAngle: 155,
    upAngle: 40,
    minDisplay: 25,
    maxDisplay: 170,
    targetReps: 12,
    tip: 'Keep your upper arm pinned close to your torso and squeeze at the top of each curl.',
    postureCheck(angle, lm) {
      // Optional elbow drift check when hip (23) is visible
      if (lm && lm[23] && lm[11] && lm[13]) {
        const torsoAngle = calculateAngle(lm[23], lm[11], lm[13]);
        if (torsoAngle > 38) {
          return {
            status: 'warn',
            title: 'Pin elbows closer',
            message: 'Your elbow is swinging forward. Keep upper arm tucked against your ribs.',
          };
        }
      }
      if (angle > 150) {
        return { status: 'good', title: 'Full extension', message: 'Great stretch at the bottom — curl smoothly upward.' };
      }
      if (angle < 42) {
        return { status: 'good', title: 'Peak contraction', message: 'Clean curl range achieved. Lower with control.' };
      }
      return { status: 'info', title: 'Tracking rep...', message: 'Maintain steady tempo without swinging your shoulders.' };
    },
  },
  squat: {
    id: 'squat',
    name: 'Squats',
    shortLabel: 'Squats',
    jointLabel: 'Hip · Knee · Ankle',
    // Left leg: 23 (hip), 25 (knee), 27 (ankle)
    landmarks: [23, 25, 27],
    downAngle: 162,
    upAngle: 95,
    minDisplay: 70,
    maxDisplay: 175,
    targetReps: 15,
    tip: 'Keep your chest proud, heels grounded, and descend until thighs approach parallel.',
    postureCheck(angle, lm) {
      if (lm && lm[11] && lm[23] && lm[25]) {
        const hipAngle = calculateAngle(lm[11], lm[23], lm[25]);
        if (angle < 120 && hipAngle < 62) {
          return {
            status: 'warn',
            title: 'Chest leaning forward',
            message: 'Brace your core and keep your torso more upright through the squat.',
          };
        }
      }
      if (angle <= 98) {
        return { status: 'good', title: 'Solid squat depth', message: 'Good hip crease below parallel — drive up through your heels.' };
      }
      if (angle >= 158) {
        return { status: 'good', title: 'Strong lockout', message: 'Full standing posture. Initiate the next rep with hips back.' };
      }
      return { status: 'info', title: 'Controlled descent', message: 'Keep knees tracking in line with your toes.' };
    },
  },
  pushup: {
    id: 'pushup',
    name: 'Push-ups',
    shortLabel: 'Push-ups',
    jointLabel: 'Shoulder · Elbow · Wrist',
    // Left arm: 11, 13, 15
    landmarks: [11, 13, 15],
    downAngle: 158,
    upAngle: 90,
    minDisplay: 75,
    maxDisplay: 172,
    targetReps: 15,
    tip: 'Maintain a straight line from shoulders through hips to ankles on every rep.',
    postureCheck(angle, lm) {
      if (lm && lm[11] && lm[23] && lm[27]) {
        const bodyLine = calculateAngle(lm[11], lm[23], lm[27]);
        if (bodyLine < 152) {
          return {
            status: 'warn',
            title: 'Align your back',
            message: 'Avoid sagging hips or piking up — engage glutes and core for a plank line.',
          };
        }
      }
      if (angle <= 95) {
        return { status: 'good', title: 'Full chest depth', message: 'Great lowering depth. Press firmly back to full plank.' };
      }
      if (angle >= 155) {
        return { status: 'good', title: 'Clean plank lockout', message: 'Strong shoulder stability. Ready for the next rep.' };
      }
      return { status: 'info', title: 'Steady tempo', message: 'Keep elbows angled ~45° from your torso.' };
    },
  },
};

export const POSE_CONNECTIONS = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];
