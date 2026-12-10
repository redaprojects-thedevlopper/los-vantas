import * as THREE from 'three';
import type { BuildingBlock, StuntRamp } from './cityLayout';
import type { TransitLineId, TransitStation, VehicleType } from './types';

export interface VehicleRig {
  group: THREE.Group;
  bodyTilt: THREE.Group;
  wheelSteerPivots: THREE.Group[];
  wheelSpinners: THREE.Mesh[];
  taillightMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  policeRedMat?: THREE.MeshStandardMaterial;
  policeBlueMat?: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
}

export interface CharacterRig {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torso: THREE.Mesh;
}

let cachedTireGeo: THREE.CylinderGeometry | null = null;
let cachedRimGeo: THREE.CylinderGeometry | null = null;
let cachedHubGeo: THREE.CylinderGeometry | null = null;

function getWheelGeos() {
  if (!cachedTireGeo) {
    cachedTireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18);
    cachedTireGeo.rotateZ(Math.PI / 2);
    cachedRimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.295, 12);
    cachedRimGeo.rotateZ(Math.PI / 2);
    cachedHubGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.31, 8);
    cachedHubGeo.rotateZ(Math.PI / 2);
  }
  return {
    tireGeo: cachedTireGeo,
    rimGeo: cachedRimGeo!,
    hubGeo: cachedHubGeo!,
  };
}

export function createVehicleModel(
  type: VehicleType,
  paintHex: number,
  contactShadowTex: THREE.Texture,
): VehicleRig {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);

  const isPolice = type === 'police';
  const isTaxi = type === 'taxi';
  const isSports = type === 'sports';
  const isVan = type === 'van';
  const isSuv = type === 'suv';

  const length = isVan ? 5.1 : isSuv ? 4.75 : 4.5;
  const width = isVan || isSuv ? 2.1 : 1.96;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: isPolice ? 0x0f172a : isTaxi ? 0xfacc15 : paintHex,
    metalness: 0.65,
    roughness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const whitePoliceMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    metalness: 0.3,
    roughness: 0.25,
    clearcoat: 0.9,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    metalness: 0.2,
    roughness: 0.85,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.16,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1320,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.9, length + 0.9),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  const lowerH = isSports ? 0.56 : isVan ? 0.82 : 0.64;
  const chassisShape = new THREE.Shape();
  const halfL = length * 0.5;
  chassisShape.moveTo(-halfL + 0.12, 0.26);
  chassisShape.lineTo(halfL - 0.1, 0.26);
  chassisShape.lineTo(halfL, 0.44);
  chassisShape.lineTo(halfL - 0.15, lowerH + 0.18);
  chassisShape.lineTo(-halfL + 0.1, lowerH + 0.24);
  chassisShape.lineTo(-halfL, lowerH + 0.08);
  chassisShape.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: width - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  chassisGeo.center();
  chassisGeo.rotateY(Math.PI / 2);

  const chassisMesh = new THREE.Mesh(chassisGeo, paintMat);
  chassisMesh.position.y = 0.26 + lowerH * 0.5;
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyTilt.add(chassisMesh);

  if (isPolice) {
    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.03, 0.46, 1.85),
      whitePoliceMat,
    );
    doorPanel.position.set(0, 0.62, 0.05);
    bodyTilt.add(doorPanel);
  }

  const cabinLen = isVan ? 3.9 : isSuv ? 2.7 : isSports ? 1.85 : 2.15;
  const cabinH = isVan ? 1.05 : isSuv ? 0.68 : isSports ? 0.46 : 0.54;
  const cabinZ = isVan ? 0.2 : isSuv ? 0.22 : 0.18;

  const cabinMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.34, cabinH, cabinLen),
    isPolice ? whitePoliceMat : isVan ? paintMat : glassMat,
  );
  cabinMesh.position.set(0, lowerH + 0.22 + cabinH * 0.5, cabinZ);
  cabinMesh.castShadow = true;
  bodyTilt.add(cabinMesh);

  const roofMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.42, 0.08, cabinLen - 0.18),
    isPolice ? whitePoliceMat : paintMat,
  );
  roofMesh.position.set(0, lowerH + 0.24 + cabinH, cabinZ);
  bodyTilt.add(roofMesh);

  if (isPolice || isVan) {
    const wind = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.42, cabinH * 0.72, 0.08),
      glassMat,
    );
    wind.position.set(0, lowerH + 0.24 + cabinH * 0.5, cabinZ - cabinLen * 0.5 + 0.02);
    wind.rotation.x = 0.24;
    bodyTilt.add(wind);
  }

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.22, 0.24), trimMat);
  frontBumper.position.set(0, 0.36, -halfL + 0.04);
  bodyTilt.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.22, 0.24), trimMat);
  rearBumper.position.set(0, 0.36, halfL - 0.04);
  bodyTilt.add(rearBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.22, 0.08), chromeMat);
  grille.position.set(0, 0.56, -halfL - 0.01);
  bodyTilt.add(grille);

  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.08), headlightMat);
    hl.position.set(side * (width * 0.34), 0.58, -halfL - 0.01);
    bodyTilt.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), taillightMat);
    tl.position.set(side * (width * 0.33), 0.62, halfL + 0.01);
    bodyTilt.add(tl);
  }

  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 8), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * 0.52, 0.27, halfL + 0.05);
    bodyTilt.add(pipe);
  }

  if (isSports) {
    const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.06, 0.32), trimMat);
    spoilerWing.position.set(0, lowerH + 0.44, halfL - 0.22);
    bodyTilt.add(spoilerWing);
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.14), trimMat);
      strut.position.set(side * 0.55, lowerH + 0.32, halfL - 0.24);
      bodyTilt.add(strut);
    }
  } else if (type === 'muscle') {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.72), trimMat);
    scoop.position.set(0, lowerH + 0.26, -halfL * 0.45);
    bodyTilt.add(scoop);
  }

  let policeRedMat: THREE.MeshStandardMaterial | undefined;
  let policeBlueMat: THREE.MeshStandardMaterial | undefined;
  if (isPolice) {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.26), trimMat);
    barBase.position.set(0, lowerH + 0.31 + cabinH, cabinZ - 0.1);
    bodyTilt.add(barBase);

    policeRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.3,
      roughness: 0.2,
    });
    policeBlueMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.3,
      roughness: 0.2,
    });

    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.24), policeRedMat);
    redPod.position.set(-0.3, lowerH + 0.37 + cabinH, cabinZ - 0.1);
    bodyTilt.add(redPod);

    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.24), policeBlueMat);
    bluePod.position.set(0.3, lowerH + 0.37 + cabinH, cabinZ - 0.1);
    bodyTilt.add(bluePod);
  }

  if (isTaxi) {
    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.18, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.8,
        roughness: 0.3,
      }),
    );
    taxiSign.position.set(0, lowerH + 0.34 + cabinH, cabinZ);
    bodyTilt.add(taxiSign);
  }

  const { tireGeo, rimGeo, hubGeo } = getWheelGeos();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.9, metalness: 0.05 });
  const wheelSteerPivots: THREE.Group[] = [];
  const wheelSpinners: THREE.Mesh[] = [];

  const wheelbaseZ = length * 0.32;
  const trackX = width * 0.47;
  const wheelPositions: [number, number, boolean][] = [
    [-trackX, -wheelbaseZ, true],
    [trackX, -wheelbaseZ, true],
    [-trackX, wheelbaseZ, false],
    [trackX, wheelbaseZ, false],
  ];

  for (const [wx, wz, isFront] of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.38, wz);
    group.add(steerPivot);
    if (isFront) wheelSteerPivots.push(steerPivot);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    steerPivot.add(tire);

    const rim = new THREE.Mesh(rimGeo, chromeMat);
    tire.add(rim);

    const hub = new THREE.Mesh(hubGeo, trimMat);
    tire.add(hub);

    wheelSpinners.push(tire);
  }

  return {
    group,
    bodyTilt,
    wheelSteerPivots,
    wheelSpinners,
    taillightMat,
    headlightMat,
    policeRedMat,
    policeBlueMat,
    paintMat,
  };
}

export function createCharacterModel(
  shirtHex: number,
  pantsHex: number,
  skinHex: number,
  contactShadowTex: THREE.Texture,
  isHero = false,
): CharacterRig {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.65 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 });
  const shadeMat = new THREE.MeshPhysicalMaterial({ color: 0x09090b, roughness: 0.1, clearcoat: 1 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.66, 0.28), shirtMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
  head.position.y = 1.62;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.12, 0.34),
    new THREE.MeshStandardMaterial({ color: isHero ? 0x1e1b18 : 0x292524, roughness: 0.9 }),
  );
  hair.position.y = 1.77;
  group.add(hair);

  if (isHero) {
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.08), shadeMat);
    shades.position.set(0, 1.64, -0.15);
    group.add(shades);
  }

  const armGeo = new THREE.BoxGeometry(0.15, 0.56, 0.16);
  armGeo.translate(0, -0.24, 0);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.35, 1.36, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, shirtMat);
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.35, 1.36, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);
  group.add(rightArm);

  const legGeo = new THREE.BoxGeometry(0.2, 0.68, 0.22);
  legGeo.translate(0, -0.34, 0);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.74, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.castShadow = true;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.28), shoeMat);
  leftShoe.position.set(0, -0.68, -0.03);
  leftLeg.add(leftLegMesh, leftShoe);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.74, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.castShadow = true;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.28), shoeMat);
  rightShoe.position.set(0, -0.68, -0.03);
  rightLeg.add(rightLegMesh, rightShoe);
  group.add(rightLeg);

  return { group, leftArm, rightArm, leftLeg, rightLeg, torso };
}

export function createBuildingGroup(
  block: BuildingBlock,
  facadeMat: THREE.Material,
  trimMat: THREE.Material,
  parkMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(block.x, 0, block.z);

  if (block.style === 'park') {
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(block.width, 0.22, block.depth), parkMat);
    lawn.position.y = 0.11;
    lawn.receiveShadow = true;
    group.add(lawn);

    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 6.2, 0.8, 20),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }),
    );
    basin.position.y = 0.4;
    group.add(basin);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(4.9, 4.9, 0.65, 20),
      new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.08, clearcoat: 1 }),
    );
    water.position.y = 0.52;
    group.add(water);

    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 1.4, 3.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }),
    );
    spire.position.y = 1.6;
    group.add(spire);
    return group;
  }

  if (block.style === 'airport') {
    const hangar = new THREE.Mesh(
      new THREE.BoxGeometry(block.width, block.height, block.depth),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 }),
    );
    hangar.position.y = block.height * 0.5;
    hangar.castShadow = true;
    hangar.receiveShadow = true;
    group.add(hangar);

    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(block.depth * 0.5, block.depth * 0.5, block.width, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.28 }),
    );
    roof.rotation.z = Math.PI / 2;
    roof.position.y = block.height;
    group.add(roof);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(block.width + 0.3, 0.5, block.depth + 0.3),
      new THREE.MeshStandardMaterial({
        color: block.accentColor,
        emissive: block.accentColor,
        emissiveIntensity: 0.8,
      }),
    );
    stripe.position.y = block.height - 0.5;
    group.add(stripe);
    return group;
  }

  const podiumH = Math.min(4.2, block.height * 0.28);
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(block.width + 0.8, podiumH, block.depth + 0.8),
    trimMat,
  );
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  const towerH = Math.max(4, block.height - podiumH);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(block.width, towerH, block.depth), facadeMat);
  tower.position.y = podiumH + towerH * 0.5;
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(block.width * 0.72, 2.2, block.depth * 0.72),
    trimMat,
  );
  crown.position.y = block.height + 1.1;
  crown.castShadow = true;
  group.add(crown);

  const neonTrim = new THREE.Mesh(
    new THREE.BoxGeometry(block.width + 0.2, 0.38, block.depth + 0.2),
    new THREE.MeshStandardMaterial({
      color: block.accentColor,
      emissive: block.accentColor,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    }),
  );
  neonTrim.position.y = block.height - 0.3;
  group.add(neonTrim);

  return group;
}

export function createStuntRampMesh(ramp: StuntRamp): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-ramp.length * 0.5, 0);
  shape.lineTo(ramp.length * 0.5, 0);
  shape.lineTo(ramp.length * 0.5, ramp.height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: ramp.width,
    bevelEnabled: true,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 1,
  });
  geo.center();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.45,
    metalness: 0.3,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(ramp.x, ramp.height * 0.5, ramp.z);
  mesh.rotation.y = Math.atan2(-ramp.dirZ, ramp.dirX);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createTransitTrainModel(line: TransitLineId): THREE.Group {
  const trainGroup = new THREE.Group();
  const isMetro = line === 'metro';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isMetro ? 0xe2e8f0 : 0x1e293b,
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 0.9,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: isMetro ? 0x06b6d4 : 0xf59e0b,
    emissive: isMetro ? 0x0891b2 : 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.3,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });
  const bogieMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.6,
  });

  // 3 coupled articulated rail cars centered at Z=0 (front is -Z)
  const carLen = isMetro ? 9.5 : 11.5;
  const carW = isMetro ? 3.0 : 3.4;
  const carH = isMetro ? 3.1 : 3.6;
  const gap = 0.8;

  for (let i = -1; i <= 1; i++) {
    const carZ = i * (carLen + gap);
    const car = new THREE.Group();
    car.position.z = carZ;

    // Lower bogie undercarriage
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(carW - 0.5, 0.55, carLen - 0.8), bogieMat);
    bogie.position.y = 0.35;
    car.add(bogie);

    // Main coach hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(carW, carH, carLen), bodyMat);
    hull.position.y = 0.6 + carH * 0.5;
    hull.castShadow = true;
    car.add(hull);

    // Livery stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.06, 0.42, carLen + 0.04), stripeMat);
    stripe.position.y = 1.45;
    car.add(stripe);

    // Glowing passenger windows strip
    const win = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.04, 0.95, carLen - 1.1), windowMat);
    win.position.y = 2.45;
    car.add(win);

    // Roof AC / pantograph pod
    const ac = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.58, 0.35, carLen * 0.62), bogieMat);
    ac.position.y = 0.6 + carH + 0.17;
    car.add(ac);

    // Coupler bellows between cars
    if (i < 1) {
      const coupler = new THREE.Mesh(
        new THREE.BoxGeometry(carW * 0.65, carH * 0.72, gap + 0.2),
        bogieMat,
      );
      coupler.position.set(0, 0.6 + carH * 0.48, (carLen + gap) * 0.5);
      car.add(coupler);
    }

    // Lead nose & headlights on front car (i === -1)
    if (i === -1) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(carW - 0.2, carH * 0.72, 1.1), stripeMat);
      nose.position.set(0, 1.65, -carLen * 0.5 - 0.45);
      nose.rotation.x = 0.18;
      car.add(nose);

      for (const side of [-1, 1]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.15), headlightMat);
        hl.position.set(side * 0.95, 1.25, -carLen * 0.5 - 0.92);
        car.add(hl);
      }
    }

    trainGroup.add(car);
  }

  return trainGroup;
}

export function createTransitStationStructure(station: TransitStation): THREE.Group {
  const group = new THREE.Group();
  group.position.set(station.x, station.y, station.z);

  const isMetro = station.line === 'metro';
  const rotateZ = Math.abs(station.x) > Math.abs(station.z);
  if (rotateZ) group.rotation.y = Math.PI / 2;

  const platformMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: isMetro ? 0x0f172a : 0x1e293b,
    metalness: 0.6,
    roughness: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isMetro ? 0x06b6d4 : 0xf59e0b,
    emissive: isMetro ? 0x06b6d4 : 0xf59e0b,
    emissiveIntensity: 0.9,
  });

  // Side boarding platform offset beside track
  const platform = new THREE.Mesh(new THREE.BoxGeometry(22, 0.7, 6.2), platformMat);
  platform.position.set(0, 0.2, 5.2);
  platform.receiveShadow = true;
  group.add(platform);

  // Overhead canopy roof
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(20, 0.28, 5.6), canopyMat);
  canopy.position.set(0, 4.1, 5.2);
  group.add(canopy);

  // Support pillars
  for (const sx of [-7.5, 0, 7.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.8, 8), canopyMat);
    col.position.set(sx, 2.2, 6.8);
    group.add(col);
  }

  // Glowing transit beacon sign
  const sign = new THREE.Mesh(new THREE.BoxGeometry(8, 0.55, 0.25), accentMat);
  sign.position.set(0, 4.45, 2.6);
  group.add(sign);

  // Elevated Metro support ramp/stairs to ground
  if (isMetro) {
    const stairTower = new THREE.Mesh(new THREE.BoxGeometry(3.5, station.y, 3.5), platformMat);
    stairTower.position.set(9, -station.y * 0.5, 6.5);
    group.add(stairTower);
  }

  return group;
}

export function createFoodStandModel(x: number, z: number): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 1.3, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.6 }),
  );
  counter.position.y = 0.65;
  counter.castShadow = true;
  group.add(counter);

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 0.35, 3.8),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55 }),
  );
  awning.position.y = 3.1;
  awning.castShadow = true;
  group.add(awning);

  for (const px of [-2.1, 2.1]) {
    for (const pz of [-1.2, 1.2]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }),
      );
      post.position.set(px, 1.6, pz);
      group.add(post);
    }
  }

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.75, 0.25),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
    }),
  );
  sign.position.set(0, 3.7, 1.6);
  group.add(sign);

  return group;
}
