const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.181.0/build/three.module.js';
const PETALS_PER_FLOWER = 5;
const FORWARD_SPEED = 1.45;

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(value) {
  const clamped = clamp01(value);
  return clamped * clamped * (3 - 2 * clamped);
}

function createPetalGeometry(THREE, {
  length = .46,
  width = .15,
  curl = .065,
  twist = .018,
  tipLift = .035,
  thickness = .012,
  segments = 8,
  across = 4,
  thin = false,
} = {}) {
  const positions = [];
  const indices = [];
  const row = across + 1;
  const layerSize = (segments + 1) * row;

  for (let layer = 0; layer < (thin ? 1 : 2); layer += 1) {
    const side = layer ? -1 : 1;
    for (let segment = 0; segment <= segments; segment += 1) {
      const t = segment / segments;
      const profile = Math.pow(Math.sin(Math.PI * Math.min(.82, t * .82)), .72);
      for (let column = 0; column <= across; column += 1) {
        const u = column / across * 2 - 1;
        const halfWidth = .014 + width * profile * (.88 + t * .12);
        positions.push(
          u * halfWidth,
          t * length - u * u * .055 * Math.pow(t, 4),
          Math.sin(Math.PI * t) * curl
            + u * u * .018 * profile
            + u * twist * profile
            + Math.pow(t, 3) * tipLift
            + side * thickness * .5,
        );
      }
    }
  }

  for (let segment = 0; segment < segments; segment += 1) {
    for (let column = 0; column < across; column += 1) {
      const a = segment * row + column;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
      if (!thin) indices.push(layerSize + a, layerSize + c, layerSize + b, layerSize + b, layerSize + c, layerSize + d);
    }
  }

  if (!thin) {
  const addSide = (topA, topB, bottomA, bottomB) => {
    indices.push(topA, bottomA, topB, topB, bottomA, bottomB);
  };
  for (let segment = 0; segment < segments; segment += 1) {
    const next = (segment + 1) * row;
    addSide(segment * row, next, layerSize + segment * row, layerSize + next);
    addSide(next + across, segment * row + across, layerSize + next + across, layerSize + segment * row + across);
  }
  for (let column = 0; column < across; column += 1) {
    addSide(column + 1, column, layerSize + column + 1, layerSize + column);
    const tip = segments * row;
    addSide(tip + column, tip + column + 1, layerSize + tip + column, layerSize + tip + column + 1);
  }

  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export async function initFlowerField({ reducedMotion = false } = {}) {
  const canvas = document.querySelector('#flowerField');
  const hero = document.querySelector('.hero');
  const stage = document.querySelector('.hero-stage');
  if (!canvas || !hero || !stage) return;

  const THREE = await import(THREE_URL);
  const mobile = window.matchMedia('(max-width: 620px)').matches;
  const tablet = window.matchMedia('(max-width: 900px)').matches;
  const constrained = Boolean(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  // A staggered grid provides a continuous meadow rather than scattered clusters.
  const columns = mobile ? 22 : tablet ? 30 : constrained ? 32 : 40;
  const rows = mobile || constrained ? 38 : 44;
  const spacingX = mobile ? .89 : .91;
  const spacingZ = 1.02;
  const fieldLength = rows * spacingZ;
  const flowerCount = columns * rows;
  const maxPixelRatio = Math.min(window.devicePixelRatio || 1, mobile || constrained ? 1 : 1.25);
  let pixelRatio = maxPixelRatio;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !mobile && !constrained,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x100709, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x100709, mobile ? .065 : .053);
  const camera = new THREE.PerspectiveCamera(mobile ? 51 : 44, 1, .1, 75);
  const field = new THREE.Group();
  field.position.y = mobile ? -1.12 : -.92;
  scene.add(field);

  scene.add(new THREE.HemisphereLight(0xffb7c5, 0x21070e, 1.45));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
  keyLight.position.set(-6, 10, 8);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xff456e, .72);
  rimLight.position.set(8, 4, -12);
  scene.add(rimLight);

  const random = seededRandom(99173);
  const flowers = [];
  for (let index = 0; index < flowerCount; index += 1) {
    const row = Math.floor(index / columns);
    const col = index % columns;
    const z = 18 - row * spacingZ + (random() - .5) * .54;
    const x = (col - (columns - 1) / 2 + (row % 2 ? .5 : 0)) * spacingX + (random() - .5) * .48;
    const scale = .78 + random() * .48;
    const petals = Array.from({ length: PETALS_PER_FLOWER }, (_, petalIndex) => {
      const angle = petalIndex / PETALS_PER_FLOWER * Math.PI * 2 + (random() - .5) * .09;
      return {
        angle,
        scaleX: .9 + random() * .2,
        scaleY: .9 + random() * .2,
        tiltX: (random() - .5) * .09,
        tiltY: (random() - .5) * .08,
        phase: random() * Math.PI * 2,
        detachStart: .06 + random() * .40,
        detachDuration: .25 + random() * .17,
        lift: 3.0 + random() * 4.0,
        driftX: (random() - .5) * 4.2,
        driftZ: (random() - .5) * 2.8,
        spinX: (random() - .5) * 5.4,
        spinY: (random() - .5) * 6.2,
        spinZ: (random() - .5) * 4.8,
        spinSpeed: .55 + random() * 1.2,
        shade: .72 + random() * .25,
        cool: (random() - .5) * .025,
      };
    });
    flowers.push({
      x,
      z,
      recycle: 0,
      ground: Math.sin(x * .13) * .28
        + Math.sin(z * .12 + x * .05) * .22
        + (random() - .5) * .12,
      scale,
      height: 1.05 + random() * 1.32,
      phase: random() * Math.PI * 2,
      leanX: (random() - .5) * .16,
      leanZ: (random() - .5) * .08,
      turn: (random() - .5) * .82,
      tiltX: (random() - .5) * .24,
      tiltY: (random() - .5) * .38,
      leafSide: random() > .5 ? 1 : -1,
      petals,
    });
  }
  if (flowers.length !== flowerCount) throw new Error('Flower field generation did not complete.');

  const petalGeometry = createPetalGeometry(THREE, { segments: mobile || constrained ? 4 : 5, across: 2 });
  const farPetalGeometry = createPetalGeometry(THREE, { segments: 4, across: 2, thin: true });
  const leafGeometry = createPetalGeometry(THREE, { length: .33, width: .082, curl: .025, twist: .018, tipLift: .012, thickness: .008, segments: 3, across: 2, thin: true });
  const stemGeometry = new THREE.CylinderGeometry(.009, .012, 1, 5, 1, true);
  const centerGeometry = new THREE.IcosahedronGeometry(.043, 0);
  const petalMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: .54,
    metalness: 0,
    emissive: 0x400711,
    emissiveIntensity: .34,
    side: THREE.DoubleSide,
  });
  const centerMaterial = new THREE.MeshStandardMaterial({
    color: 0xff8a9b,
    roughness: .32,
    emissive: 0xa92544,
    emissiveIntensity: 1.15,
  });
  const stemMaterial = new THREE.MeshStandardMaterial({
    color: 0x58202c,
    roughness: .92,
    emissive: 0x18070c,
    emissiveIntensity: .18,
  });
  const leafMaterial = new THREE.MeshStandardMaterial({
    color: 0x702637,
    roughness: .82,
    emissive: 0x210910,
    emissiveIntensity: .2,
    side: THREE.DoubleSide,
  });

  const petals = new THREE.InstancedMesh(petalGeometry, petalMaterial, flowerCount * PETALS_PER_FLOWER);
  const farPetals = new THREE.InstancedMesh(farPetalGeometry, petalMaterial, flowerCount * PETALS_PER_FLOWER);
  const centers = new THREE.InstancedMesh(centerGeometry, centerMaterial, flowerCount);
  const stems = new THREE.InstancedMesh(stemGeometry, stemMaterial, flowerCount * 2);
  const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, flowerCount * 2);
  const meshes = [petals, farPetals, centers, stems, leaves];
  meshes.forEach((mesh) => {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
  });

  // Colors belong to each flower, while instance slots are packed by visibility.
  for (const flower of flowers) {
    for (const petal of flower.petals) {
      petal.r = Math.min(1, petal.shade * .85 + .08);
      petal.g = petal.shade * (.035 + petal.cool * .25);
      petal.b = petal.shade * (.09 + petal.cool * .45);
      petal.radialX = -Math.sin(petal.angle) * .24;
      petal.radialY = Math.cos(petal.angle) * .16;
    }
  }
  for (const mesh of [petals, farPetals]) {
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(flowerCount * PETALS_PER_FLOWER * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  field.add(stems, leaves, petals, farPetals, centers);

  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const stemDirection = new THREE.Vector3();
  function setMatrix(mesh, index, x, y, z, rotationX, rotationY, rotationZ, scaleX, scaleY, scaleZ) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rotationX, rotationY, rotationZ);
    dummy.scale.set(scaleX, scaleY, scaleZ);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }

  function setStem(index, startX, startY, startZ, endX, endY, endZ, radius) {
    stemDirection.set(endX - startX, endY - startY, endZ - startZ);
    const length = stemDirection.length();
    dummy.position.set((startX + endX) * .5, (startY + endY) * .5, (startZ + endZ) * .5);
    dummy.quaternion.setFromUnitVectors(up, stemDirection.normalize());
    dummy.scale.set(radius, length, radius);
    dummy.updateMatrix();
    stems.setMatrixAt(index, dummy.matrix);
  }

  function recycleFlower(flower, index, cameraZ) {
    if (flower.z <= cameraZ + 5) return;
    flower.z -= fieldLength;
    flower.recycle += 1;
    const hash = Math.sin((index + 1) * 12.9898 + flower.recycle * 78.233) * 43758.5453;
    // Keep every column occupied after recycling; no random empty lanes.
    flower.ground = Math.sin(flower.x * .13) * .28
      + Math.sin(flower.z * .12 + flower.x * .05) * .22
      + Math.sin(hash) * .06;
    flower.phase += 2.399;
  }

  function updateField(elapsed, scrollProgress, cameraZ, cameraX) {
    const halfView = Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    const visibilityMargin = scrollProgress > .01 ? 6 : 2.6;
    let active = 0;
    let nearCount = 0;
    let farCount = 0;
    for (let flowerIndex = 0; flowerIndex < flowers.length; flowerIndex++) {
      const flower = flowers[flowerIndex];
      recycleFlower(flower, flowerIndex, cameraZ);
      const distance = cameraZ - flower.z;
      if (distance < -visibilityMargin || Math.abs(flower.x - cameraX) >= Math.max(0, distance) * halfView + visibilityMargin) continue;
      const slot = active++;
      // Small distant flowers retain their silhouette without closed-volume geometry.
      const far = distance > 18;
      const petalMesh = far ? farPetals : petals;
      const wind = Math.sin(elapsed * .72 + flower.phase) * .68
        + Math.sin(elapsed * 1.17 + flower.phase * 1.63) * .32;
      const gust = Math.sin(elapsed * .19 + flower.z * .06) * .5 + .5;
      const bendX = flower.leanX + wind * (.055 + gust * .025);
      const bendZ = flower.leanZ + Math.cos(elapsed * .58 + flower.phase) * .025;
      const midX = flower.x + bendX * flower.height * .19;
      const midY = flower.ground + flower.height * .52;
      const midZ = flower.z + bendZ * flower.height * .18;
      const topX = flower.x + bendX * flower.height;
      const topY = flower.ground + flower.height;
      const topZ = flower.z + bendZ * flower.height;
      const radius = .72 + flower.scale * .3;

      setStem(slot * 2, flower.x, flower.ground, flower.z, midX, midY, midZ, radius);
      setStem(slot * 2 + 1, midX, midY, midZ, topX, topY, topZ, radius * .82);
      setMatrix(
        centers, slot,
        topX, topY, topZ + .025,
        flower.tiltX, flower.tiltY, flower.turn,
        flower.scale, flower.scale, flower.scale,
      );

      for (const petal of flower.petals) {
        const release = smoothstep((scrollProgress - petal.detachStart) / (petal.detachDuration + .09));
        const flutter = Math.sin(elapsed * 1.9 + petal.phase) * .018;
        const instanceIndex = far ? farCount++ : nearCount++;
        petalMesh.instanceColor.setXYZ(instanceIndex, petal.r, petal.g, petal.b);
        if (release === 0) {
          setMatrix(petalMesh, instanceIndex, topX, topY, topZ,
            flower.tiltX + petal.tiltX + flutter, flower.tiltY + petal.tiltY,
            flower.turn + petal.angle + wind * .035,
            flower.scale * petal.scaleX * (1 + flutter),
            flower.scale * petal.scaleY * (1 - flutter * .45), flower.scale);
          continue;
        }
        const flight = release * release;
        const orbit = elapsed * petal.spinSpeed + petal.phase;
        const radialX = petal.radialX * release;
        const radialY = petal.radialY * release;
        setMatrix(
          petalMesh, instanceIndex,
          topX + radialX + petal.driftX * flight + Math.sin(orbit) * .18 * release,
          topY + radialY + petal.lift * flight + Math.sin(orbit * .73) * .24 * release,
          topZ + petal.driftZ * flight + Math.cos(orbit * .61) * .2 * release,
          flower.tiltX + petal.tiltX + flutter + petal.spinX * flight + Math.sin(orbit) * .32 * release,
          flower.tiltY + petal.tiltY + petal.spinY * flight + Math.cos(orbit * .82) * .42 * release,
          flower.turn + petal.angle + wind * .035 + petal.spinZ * flight + Math.sin(orbit * .67) * .35 * release,
          flower.scale * petal.scaleX * (1 + flutter),
          flower.scale * petal.scaleY * (1 - flutter * .45),
          flower.scale,
        );
      }

      for (let leafIndex = 0; leafIndex < 2; leafIndex += 1) {
        const fraction = leafIndex ? .58 : .34;
        const side = leafIndex ? -flower.leafSide : flower.leafSide;
        const leafScale = flower.scale * (leafIndex ? .74 : .62);
        setMatrix(
          leaves, slot * 2 + leafIndex,
          flower.x + (topX - flower.x) * fraction,
          flower.ground + flower.height * fraction,
          flower.z + (topZ - flower.z) * fraction + .012,
          flower.tiltX * .35,
          flower.tiltY * .28,
          side * (1.02 + wind * .045) - bendX * .4,
          leafScale, leafScale, leafScale,
        );
      }
    }
    petals.count = nearCount;
    farPetals.count = farCount;
    centers.count = active;
    stems.count = active * 2;
    leaves.count = active * 2;
    for (const mesh of meshes) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, mesh.count * 3);
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  const pointer = { x: 0, y: 0 };
  const pointerTarget = { x: 0, y: 0 };
  stage.addEventListener('pointermove', (event) => {
    if (reducedMotion) return;
    const rect = stage.getBoundingClientRect();
    pointerTarget.x = (event.clientX - rect.left) / rect.width - .5;
    pointerTarget.y = (event.clientY - rect.top) / rect.height - .5;
  }, { passive: true });
  stage.addEventListener('pointerleave', () => {
    pointerTarget.x = 0;
    pointerTarget.y = 0;
  });

  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const budget = mobile || constrained ? 1_000_000 : 2_500_000;
    const effective = Math.min(pixelRatio, Math.sqrt(budget / (width * height)));
    if (renderer.getPixelRatio() !== effective) renderer.setPixelRatio(effective);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  let animationId = null;
  let lastTime;
  let elapsed = 0;
  let flightDistance = 0;
  let inView = true;
  let contextLost = false;
  let frameAverage = 0;
  let sampleCount = 0;
  let lastQualityChange = -Infinity;
  function shouldAnimate() {
    return !reducedMotion && inView && !document.hidden && !contextLost && Number(hero.dataset.progress || 0) < .999;
  }
  function stop() {
    if (animationId !== null) cancelAnimationFrame(animationId);
    animationId = null;
    lastTime = undefined;
    sampleCount = 0;
    frameAverage = 0;
  }
  function start() {
    if (animationId === null && shouldAnimate()) animationId = requestAnimationFrame(render);
  }
  function render(time = 0) {
    animationId = null;
    if (contextLost) return;
    // Frame-rate independent movement, with a cap to avoid jumps after stalls.
    const frameMs = lastTime === undefined ? 0 : Math.max(0, time - lastTime);
    const delta = Math.min(.05, frameMs * .001);
    lastTime = time;
    if (frameMs > 0 && frameMs < 250 && !reducedMotion) {
      frameAverage = sampleCount ? frameAverage * .95 + frameMs * .05 : frameMs;
      sampleCount++;
      if (sampleCount >= 100 && time - lastQualityChange > 4000) {
        const nextRatio = frameAverage > 24 ? Math.max(.65, pixelRatio * .85)
          : frameAverage < 17.5 ? Math.min(maxPixelRatio, pixelRatio + .08) : pixelRatio;
        if (Math.abs(nextRatio - pixelRatio) > .01) {
          pixelRatio = nextRatio;
          resize();
          lastQualityChange = time;
          sampleCount = 0;
        }
      }
    }
    if (inView && !reducedMotion) {
      elapsed += delta;
      flightDistance += delta * FORWARD_SPEED;
    }
    const pointerEase = 1 - Math.exp(-delta * 3.2);
    pointer.x += (pointerTarget.x - pointer.x) * pointerEase;
    pointer.y += (pointerTarget.y - pointer.y) * pointerEase;
    const scrollProgress = clamp01(Number(hero.dataset.progress || 0));
    const cameraZ = 14 - flightDistance;
    const pathX = Math.sin(flightDistance * .035) * .38;
    camera.position.set(
      pathX + pointer.x * .50,
      4.05 - smoothstep(scrollProgress) * 3.20 - pointer.y * .09,
      cameraZ,
    );
    camera.lookAt(
      pathX * .22 + pointer.x * .15,
      1.15 - scrollProgress * .45,
      cameraZ - 25,
    );
    // Update every rendered frame, not at a separate 28–36 ms cadence.
    updateField(elapsed, scrollProgress, cameraZ, camera.position.x);
    renderer.render(scene, camera);
    if (shouldAnimate()) start(); else stop();
  }

  stage.addEventListener('fieldvisibilitychange', () => {
    if (shouldAnimate()) start(); else stop();
  });

  // Keep the expensive field paused when outside the viewport or in a hidden tab.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start(); else stop();
    }).observe(stage);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else start();
  });
  window.addEventListener('resize', () => {
    if (reducedMotion && !contextLost) render(performance.now());
  }, { passive: true });
  const fallback = document.querySelector('#flowerFallback');
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    stop();
    canvas.classList.remove('ready');
    fallback?.classList.remove('hidden');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    lastTime = undefined;
    render(performance.now());
    canvas.classList.add('ready');
    fallback?.classList.add('hidden');
  });
  render(performance.now());
  canvas.classList.add('ready');
  fallback?.classList.add('hidden');
}
