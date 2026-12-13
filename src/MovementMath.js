/**
 * Remove horizontal velocity that continues pushing a character controller
 * into a blocking surface. Rapier's computed movement already contains its
 * wall-slide result; projecting velocity onto that realised direction makes
 * the next frame follow the slide instead of jitter.
 */
export function resolveBlockedHorizontalVelocity(
  velocityX, velocityZ, requestedX, requestedZ, actualX, actualZ
) {
  const requestedLength = Math.hypot(requestedX, requestedZ);
  const actualLength = Math.hypot(actualX, actualZ);
  if (requestedLength < 1e-4 || actualLength >= requestedLength * 0.86) {
    return { x: velocityX, z: velocityZ };
  }
  if (actualLength < 1e-3) return { x: 0, z: 0 };
  const directionX = actualX / actualLength;
  const directionZ = actualZ / actualLength;
  const allowedSpeed = Math.max(0, velocityX * directionX + velocityZ * directionZ);
  return { x: directionX * allowedSpeed, z: directionZ * allowedSpeed };
}
