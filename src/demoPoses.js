// Generates smooth normalized skeletal poses (MediaPipe landmark indices)
// so visitors without a webcam can immediately inspect live angle tracking & posture feedback.

function pt(x, y) {
  return { x, y, z: 0, visibility: 0.99 };
}

export function getDemoPose(exerciseId, phase) {
  // phase oscillates smoothly 0 (extended) -> 1 (flexed/bottom) -> 0
  const t = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  const lm = {};

  if (exerciseId === 'curl') {
    const elbowAngleRad = (166 - t * 136) * (Math.PI / 180);
    const sx = 0.49;
    const sy = 0.31;
    const upperLen = 0.175;
    const foreLen = 0.165;
    const ex = sx + 0.012;
    const ey = sy + upperLen;
    // Rotate forearm upward from vertical
    const wx = ex + Math.sin(Math.PI - elbowAngleRad) * foreLen;
    const wy = ey + Math.cos(Math.PI - elbowAngleRad) * foreLen;

    lm[0] = pt(0.5, 0.17);
    lm[11] = pt(sx, sy);
    lm[12] = pt(0.455, 0.32);
    lm[13] = pt(ex, ey);
    lm[14] = pt(0.455, 0.485);
    lm[15] = pt(wx, wy);
    lm[16] = pt(0.46, 0.635);
    lm[23] = pt(0.485, 0.59);
    lm[24] = pt(0.455, 0.595);
    lm[25] = pt(0.49, 0.76);
    lm[26] = pt(0.46, 0.76);
    lm[27] = pt(0.485, 0.91);
    lm[28] = pt(0.455, 0.91);
  } else if (exerciseId === 'squat') {
    const drop = t * 0.185;
    const hipBack = t * 0.11;
    const torsoLean = t * 0.07;

    lm[0] = pt(0.52 + torsoLean, 0.16 + drop * 0.95);
    lm[11] = pt(0.50 + torsoLean, 0.28 + drop);
    lm[12] = pt(0.465 + torsoLean, 0.29 + drop);
    lm[13] = pt(0.55 + torsoLean * 1.15, 0.36 + drop * 0.85);
    lm[14] = pt(0.52 + torsoLean * 1.1, 0.37 + drop * 0.85);
    lm[15] = pt(0.60 + torsoLean * 1.3, 0.33 + drop * 0.65);
    lm[16] = pt(0.58 + torsoLean * 1.25, 0.34 + drop * 0.65);
    lm[23] = pt(0.48 - hipBack, 0.55 + drop * 1.05);
    lm[24] = pt(0.45 - hipBack, 0.555 + drop * 1.05);
    lm[25] = pt(0.50 + t * 0.07, 0.72 + t * 0.01);
    lm[26] = pt(0.47 + t * 0.06, 0.725 + t * 0.01);
    lm[27] = pt(0.49, 0.89);
    lm[28] = pt(0.46, 0.89);
  } else {
    // Push-up (side profile)
    const dip = t * 0.135;
    lm[0] = pt(0.73, 0.39 + dip * 1.08);
    lm[11] = pt(0.66, 0.44 + dip);
    lm[12] = pt(0.64, 0.45 + dip);
    lm[13] = pt(0.61 - t * 0.04, 0.58 + dip * 0.38);
    lm[14] = pt(0.59 - t * 0.04, 0.59 + dip * 0.38);
    lm[15] = pt(0.66, 0.74);
    lm[16] = pt(0.64, 0.74);
    lm[23] = pt(0.46, 0.54 + dip * 0.62);
    lm[24] = pt(0.44, 0.545 + dip * 0.62);
    lm[25] = pt(0.32, 0.63 + dip * 0.3);
    lm[26] = pt(0.30, 0.635 + dip * 0.3);
    lm[27] = pt(0.20, 0.74);
    lm[28] = pt(0.18, 0.74);
  }

  return lm;
}
