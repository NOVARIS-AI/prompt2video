// NOVARIS Video Phase 2: reusable procedural 3D production engine.
// Geometry is generated locally in Three.js; no external model provider is required.
export function createProductionEngine(THREE, { scene, camera, controls }) {
  const assetRegistry = new Map();
  const environmentLights = [];
  const materialCache = new Map();
  const disposeTree = (root) => root.traverse?.((node) => {
    if (node.geometry) node.geometry.dispose();
    if (node.material) (Array.isArray(node.material) ? node.material : [node.material]).forEach((m) => m.dispose());
  });
  const material = (preset, color) => {
    const key = preset + ':' + color;
    if (materialCache.has(key)) return materialCache.get(key).clone();
    const configs = {
      metal: { metalness: .82, roughness: .24 },
      glass: { metalness: .12, roughness: .08, transparent: true, opacity: .58 },
      matte: { metalness: 0, roughness: .9 },
      neon: { metalness: .35, roughness: .2, emissive: new THREE.Color(color), emissiveIntensity: 1.25 }
    };
    const m = new THREE.MeshStandardMaterial({ color, ...(configs[preset] || configs.metal) });
    materialCache.set(key, m);
    return m.clone();
  };
  const mesh = (geometry, preset, color) => {
    const item = new THREE.Mesh(geometry, material(preset, color));
    item.castShadow = true;
    item.receiveShadow = true;
    return item;
  };
  function createAsset(shape, options = {}) {
    const { x = 0, y = 0, z = 0, scale = 1, color = '#55cbd8', material: preset = 'metal' } = options;
    const root = new THREE.Group();
    root.name = options.name || shape;
    const add = (geometry, px = 0, py = 0, pz = 0, sx = 1, sy = 1, sz = 1) => {
      const part = mesh(geometry, preset, color);
      part.position.set(px, py, pz);
      part.scale.set(sx, sy, sz);
      root.add(part);
      return part;
    };
    if (shape === 'box') add(new THREE.BoxGeometry(1.6, 1.6, 1.6));
    else if (shape === 'sphere') add(new THREE.SphereGeometry(1, 48, 32));
    else if (shape === 'torus') add(new THREE.TorusGeometry(1, .2, 20, 80));
    else if (shape === 'cone') add(new THREE.ConeGeometry(1, 2, 48));
    else if (shape === 'cylinder') add(new THREE.CylinderGeometry(.8, .8, 1.8, 48));
    else if (shape === 'knot') add(new THREE.TorusKnotGeometry(.8, .22, 120, 18));
    else if (shape === 'arch') {
      add(new THREE.TorusGeometry(1, .16, 18, 64, Math.PI), 0, .35, 0, 1.15, 1.15, .8);
      add(new THREE.BoxGeometry(2.3, .35, .32), 0, -.72, 0);
      add(new THREE.BoxGeometry(.32, 1.15, .32), -1.0, -.2, 0);
      add(new THREE.BoxGeometry(.32, 1.15, .32), 1.0, -.2, 0);
    } else if (shape === 'stairs') {
      for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(1.8, .25, .55), 0, -.55 + i * .25, .95 - i * .42);
    } else if (shape === 'tree') {
      add(new THREE.CylinderGeometry(.13, .2, 1.5, 12), 0, -.15, 0);
      const foliage = mesh(new THREE.ConeGeometry(.85, 1.8, 16), preset, '#54b978');
      foliage.position.y = 1.05;
      root.add(foliage);
      const crown = mesh(new THREE.SphereGeometry(.55, 20, 16), preset, '#77d78c');
      crown.position.y = 1.65;
      root.add(crown);
    } else if (shape === 'rock') {
      const g = new THREE.IcosahedronGeometry(1, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const n = .82 + .28 * Math.sin(i * 12.9898);
        p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n);
      }
      g.computeVertexNormals();
      add(g, 0, 0, 0, 1.15, .78, .95);
    } else if (shape === 'building') {
      add(new THREE.BoxGeometry(1.7, 3, 1.5), 0, .1, 0);
      for (let floor = 0; floor < 4; floor++) {
        for (let side = -1; side <= 1; side++) {
          const w = mesh(new THREE.BoxGeometry(.22, .32, .035), 'neon', '#9ccaff');
          w.position.set(side * .48, -.85 + floor * .68, .77);
          root.add(w);
        }
      }
      add(new THREE.BoxGeometry(1.9, .18, 1.7), 0, 1.72, 0);
    } else if (shape === 'platform') {
      add(new THREE.CylinderGeometry(1.5, 1.65, .35, 64), 0, -.35, 0);
      add(new THREE.TorusGeometry(1.45, .055, 12, 80), 0, -.13, 0);
    } else {
      add(new THREE.BoxGeometry(1, 1, 1));
    }
    root.position.set(x, y, z);
    root.scale.setScalar(Math.max(.1, Math.min(5, Number(scale) || 1)));
    root.userData.productionAsset = true;
    root.userData.assetType = shape;
    root.userData.baseY = y;
    root.userData.phase = Math.random() * Math.PI * 2;
    assetRegistry.set(root.uuid, { id: root.uuid, type: shape, name: root.name });
    return root;
  }
  function setEnvironment(kind = 'cinematic') {
    environmentLights.splice(0).forEach((light) => {
      scene.remove(light);
      if (light.dispose) light.dispose();
    });
    const presets = {
      cinematic: { bg: 0x090e1a, hemi: 1.45, key: 2.6, rim: 24, fog: 0x101629 },
      studio: { bg: 0x171b25, hemi: 2.1, key: 2.1, rim: 8, fog: 0x171b25 },
      neon: { bg: 0x08051a, hemi: .75, key: 1.35, rim: 38, fog: 0x170b31 },
      soft: { bg: 0x18202b, hemi: 2.4, key: 1.35, rim: 5, fog: 0x18202b }
    };
    const p = presets[kind] || presets.cinematic;
    scene.background = new THREE.Color(p.bg);
    scene.fog = new THREE.Fog(p.fog, 16, 55);
    const hemi = new THREE.HemisphereLight(0xbfdcff, 0x28243a, p.hemi);
    const key = new THREE.DirectionalLight(0xffffff, p.key);
    key.position.set(5, 9, 6);
    key.castShadow = true;
    const rim = new THREE.PointLight(kind === 'neon' ? 0x9a55ff : 0x5b8dff, p.rim, 28);
    rim.position.set(-5, 3, -4);
    [hemi, key, rim].forEach((light) => { scene.add(light); environmentLights.push(light); });
    return kind;
  }
  const cameraPresets = {
    wide: { position: [9, 5, 12], target: [0, 0, 0] },
    close: { position: [3.2, 2.2, 4.2], target: [0, .2, 0] },
    top: { position: [0, 13, .1], target: [0, 0, 0] },
    low: { position: [7, 1.4, 9], target: [0, .3, 0] },
    orbit: { position: [7, 5, 9], target: [0, 0, 0] }
  };
  function setCamera(kind = 'orbit') {
    const p = cameraPresets[kind] || cameraPresets.orbit;
    camera.position.set(...p.position);
    controls.target.set(...p.target);
    controls.update();
    return kind;
  }
  function applyMaterial(root, preset) {
    root.traverse((node) => {
      if (!node.isMesh) return;
      const old = node.material;
      const color = old?.color?.getHexString ? '#' + old.color.getHexString() : '#55cbd8';
      node.material = material(preset, color);
      if (old && !Array.isArray(old)) old.dispose();
    });
  }
  function update(root, elapsed, mode = 'orbit') {
    if (!root?.userData?.productionAsset) return;
    const phase = root.userData.phase || 0;
    if (mode === 'spin') root.rotation.y = elapsed * .7;
    else if (mode === 'bounce') root.position.y = root.userData.baseY + Math.abs(Math.sin(elapsed * 2 + phase)) * .8;
    else if (mode === 'orbit') {
      root.rotation.y = elapsed * .25;
      root.position.y = root.userData.baseY + Math.sin(elapsed * 1.3 + phase) * .16;
    }
  }
  function manifest(objects = []) {
    return objects.map((root) => ({
      id: root.uuid, type: root.userData.assetType || root.name,
      name: root.name, position: root.position.toArray(),
      rotation: root.rotation.toArray(), scale: root.scale.toArray()
    }));
  }
  return { createAsset, setEnvironment, setCamera, applyMaterial, update, manifest, disposeTree, assetRegistry };
}


// Phase 3: reusable bone-based character rig with deterministic animation clips.
export function createCharacterRig(THREE, options = {}) {
  const root = new THREE.Group();
  root.name = options.name || 'NOVARIS Character';
  const body = new THREE.MeshStandardMaterial({ color: options.color || '#58c8d8', metalness: .32, roughness: .46 });
  const accent = new THREE.MeshStandardMaterial({ color: options.accent || '#9c78ff', metalness: .4, roughness: .32 });
  const makeBone = (name, parent, position) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(...position);
    parent.add(bone);
    return bone;
  };
  const segment = (parent, material, radius, length, position, scale = [1,1,1]) => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 5, 12), material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const joint = (parent, material, radius, position, scale = [1,1,1]) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const pelvis = makeBone('Pelvis', root, [0, 1.05, 0]);
  segment(pelvis, body, .29, .26, [0, .12, 0], [1, .9, .72]);
  const spine = makeBone('Spine', pelvis, [0, .34, 0]);
  segment(spine, body, .32, .48, [0, .22, 0], [1, 1, .72]);
  const chest = makeBone('Chest', spine, [0, .48, 0]);
  joint(chest, accent, .1, [0, .03, 0]);
  const neck = makeBone('Neck', chest, [0, .42, 0]);
  segment(neck, accent, .09, .12, [0, .02, 0]);
  const head = makeBone('Head', neck, [0, .18, 0]);
  joint(head, body, .25, [0, .12, 0], [.88, 1.12, .9]);
  joint(head, accent, .045, [-.09, .15, .21]);
  joint(head, accent, .045, [.09, .15, .21]);

  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const arm = makeBone(side < 0 ? 'LeftUpperArm' : 'RightUpperArm', chest, [side * .39, .28, 0]);
    segment(arm, body, .095, .34, [0, -.22, 0]);
    const forearm = makeBone(side < 0 ? 'LeftForearm' : 'RightForearm', arm, [0, -.48, 0]);
    segment(forearm, accent, .078, .32, [0, -.19, 0]);
    joint(forearm, body, .085, [0, -.4, 0]);
    arms.push({ arm, forearm, side });

    const thigh = makeBone(side < 0 ? 'LeftThigh' : 'RightThigh', pelvis, [side * .17, -.08, 0]);
    segment(thigh, body, .125, .43, [0, -.28, 0]);
    const shin = makeBone(side < 0 ? 'LeftShin' : 'RightShin', thigh, [0, -.62, 0]);
    segment(shin, accent, .09, .42, [0, -.25, 0]);
    joint(shin, body, .11, [0, -.52, .07], [1, .55, 1.5]);
    legs.push({ thigh, shin, side });
  }

  root.position.set(Number(options.x) || 0, Number(options.y ?? -1.2), Number(options.z) || 0);
  root.userData.characterRig = true;
  root.userData.motion = 'idle';
  root.userData.baseY = root.position.y;
  return { root, bones: { pelvis, spine, chest, neck, head }, arms, legs, body, accent };
}

export function updateCharacterRig(rig, elapsed, motion = 'idle') {
  if (!rig) return;
  const { root, bones, arms, legs } = rig;
  const t = elapsed;
  const speed = motion === 'run' ? 8 : motion === 'walk' ? 4.2 : 2.2;
  const stride = Math.sin(t * speed);
  const swing = motion === 'run' ? .95 : .62;
  root.position.y = rig.baseY ?? root.userData.baseY ?? -1.2;
  bones.spine.rotation.set(0, Math.sin(t * .7) * .035, 0);
  bones.chest.rotation.z = motion === 'talk' ? Math.sin(t * 3) * .045 : 0;
  bones.head.rotation.y = Math.sin(t * .8) * .09;
  bones.head.rotation.x = motion === 'talk' ? Math.sin(t * 2.4) * .06 : 0;

  for (const limb of arms) {
    limb.forearm.rotation.set(0, 0, 0);
    if (motion === 'walk' || motion === 'run') limb.arm.rotation.x = stride * swing * -limb.side;
    else if (motion === 'wave' && limb.side === 1) {
      limb.arm.rotation.z = -2.15 + Math.sin(t * 5) * .22;
      limb.forearm.rotation.z = -.25 + Math.sin(t * 5) * .18;
    } else if (motion === 'talk') {
      limb.arm.rotation.x = Math.sin(t * 2.8 + limb.side) * .24;
      limb.arm.rotation.z = limb.side * (.18 + Math.max(0, Math.sin(t * 3 + limb.side)) * .2);
      limb.forearm.rotation.x = -.25 - Math.max(0, Math.sin(t * 3 + limb.side)) * .25;
    } else {
      limb.arm.rotation.set(0, 0, limb.side * .06);
    }
  }
  for (const limb of legs) {
    if (motion === 'walk' || motion === 'run') {
      limb.thigh.rotation.x = stride * swing * limb.side;
      limb.shin.rotation.x = Math.max(0, -stride * limb.side) * (motion === 'run' ? .9 : .55);
    } else if (motion === 'jump') {
      limb.thigh.rotation.x = -.48;
      limb.shin.rotation.x = .72;
    } else {
      limb.thigh.rotation.set(0, 0, 0);
      limb.shin.rotation.set(0, 0, 0);
    }
  }
  if (motion === 'jump') root.position.y += Math.abs(Math.sin(t * 2.8)) * .95;
}
