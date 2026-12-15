// Phase 4: validated, deterministic shot-direction tracks for the browser studio.
const MOTIONS = new Set(['idle','walk','run','wave','talk','jump']);
const CAMERAS = new Set(['wide','close','top','low','orbit']);
const clamp = (n, min, max, fallback=0) => Number.isFinite(Number(n)) ? Math.max(min, Math.min(max, Number(n))) : fallback;

export function normalizeShotDirections(input, sceneCount=8) {
  const scenes = Array.isArray(input?.scenes) ? input.scenes.slice(0, Math.max(1, Math.min(8, sceneCount))) : [];
  return {
    version: 1,
    scenes: scenes.map((shot, shotIndex) => ({
      sceneIndex: shotIndex,
      durationSeconds: clamp(shot.durationSeconds, 2, 30, 6),
      camera: CAMERAS.has(shot.camera) ? shot.camera : 'orbit',
      cameraMove: ['static','push-in','pull-back','orbit'].includes(shot.cameraMove) ? shot.cameraMove : 'static',
      environment: ['cinematic','studio','neon','soft'].includes(shot.environment) ? shot.environment : 'cinematic',
      characters: (Array.isArray(shot.characters) ? shot.characters : []).slice(0, 8).map((c, i) => ({
        index: clamp(c.index, 0, 7, i),
        motion: MOTIONS.has(c.motion) ? c.motion : 'idle',
        x: clamp(c.x, -6, 6, 0),
        z: clamp(c.z, -6, 6, 0),
        facing: clamp(c.facing, -Math.PI, Math.PI, 0)
      })),
      objects: (Array.isArray(shot.objects) ? shot.objects : []).slice(0, 12).map((o, i) => ({
        index: clamp(o.index, 0, 11, i),
        motion: ['static','move','spin','bounce'].includes(o.motion) ? o.motion : 'static',
        from: {
          x: clamp(o.from?.x, -6, 6, 0), y: clamp(o.from?.y, -3, 6, 0), z: clamp(o.from?.z, -6, 6, 0)
        },
        to: {
          x: clamp(o.to?.x, -6, 6, 0), y: clamp(o.to?.y, -3, 6, 0), z: clamp(o.to?.z, -6, 6, 0)
        }
      }))
    }))
  };
}

export function applyShotDirectionFrame(direction, rigs=[], objects=[], elapsed=0, camera=null, controls=null) {
  if (!direction) return;
  const duration = Math.max(0.1, direction.durationSeconds || 6);
  const progress = Math.max(0, Math.min(1, elapsed / duration));
  for (const c of direction.characters || []) {
    const rig = rigs[c.index];
    if (!rig) continue;
    rig.motion = c.motion;
    rig.root.position.x = c.x;
    rig.root.position.z = c.z;
    rig.root.rotation.y = c.facing;
  }
  for (const o of direction.objects || []) {
    const root = objects[o.index];
    if (!root || root.userData.characterRig) continue;
    const lerp = (a,b) => a + (b-a) * progress;
    if (o.motion === 'move') {
      root.position.set(lerp(o.from.x,o.to.x), lerp(o.from.y,o.to.y), lerp(o.from.z,o.to.z));
    } else if (o.motion === 'spin') {
      root.rotation.y = elapsed * 1.1;
    } else if (o.motion === 'bounce') {
      root.position.y = o.from.y + Math.abs(Math.sin(elapsed * 2.6)) * 0.8;
    }
  }
  if (camera && controls && direction.cameraMove !== 'static') {
    const base = direction.camera === 'close' ? [3.2,2.2,4.2] : direction.camera === 'top' ? [0,13,.1] : direction.camera === 'low' ? [7,1.4,9] : direction.camera === 'wide' ? [9,5,12] : [7,5,9];
    const amount = direction.cameraMove === 'push-in' ? progress * .32 : direction.cameraMove === 'pull-back' ? -progress * .32 : 0;
    if (direction.cameraMove === 'orbit') {
      camera.position.set(base[0] * Math.cos(elapsed*.18), base[1], base[2] * Math.sin(elapsed*.18));
    } else {
      camera.position.set(base[0]*(1-amount), base[1]*(1-amount), base[2]*(1-amount));
    }
    controls.update();
  }
}
