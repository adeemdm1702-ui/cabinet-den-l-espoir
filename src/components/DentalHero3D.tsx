import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Module-scoped reusable vectors to prevent GC churn in animation loop
const _targetRot = { x: 0, y: 0 };
const _dummy = new THREE.Object3D();

function probeWebGl(canvas: HTMLCanvasElement): {
  gl: WebGL2RenderingContext | WebGLRenderingContext | null;
  isSoftwareGl: boolean;
} {
  try {
    const attrs: WebGLContextAttributes = {
      alpha: true,
      antialias: true,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    };
    const gl = canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null;
    if (!gl || gl.isContextLost()) {
      return { gl: null, isSoftwareGl: true };
    }
    let gpu = '';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      gpu = String(gl.getParameter(param) || '');
    } catch {
      gpu = '';
    }
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { gl, isSoftwareGl };
  } catch {
    return { gl: null, isSoftwareGl: true };
  }
}

function createCeramicMolar(): THREE.Group {
  const group = new THREE.Group();

  // Pearlescent porcelain enamel material
  const enamelMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f2e8,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xfff1d6),
  });

  // Subtle brushed champagne gold prosthetic collar & ring
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9ad7e,
    roughness: 0.24,
    metalness: 0.94,
    anisotropy: 0.75,
  });

  const rootMat = new THREE.MeshPhysicalMaterial({
    color: 0xdccdb3,
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.35,
  });

  // Crown base (LatheGeometry silhouette)
  const lathePoints: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.35),
    new THREE.Vector2(0.55, -0.34),
    new THREE.Vector2(0.68, -0.15),
    new THREE.Vector2(0.84, 0.25),
    new THREE.Vector2(0.86, 0.62),
    new THREE.Vector2(0.76, 0.85),
    new THREE.Vector2(0.45, 0.94),
    new THREE.Vector2(0.01, 0.82),
  ];
  const crownGeo = new THREE.LatheGeometry(lathePoints, 48);
  const crown = new THREE.Mesh(crownGeo, enamelMat);
  crown.castShadow = true;
  crown.receiveShadow = true;
  group.add(crown);

  // 4 sculpted rounded occlusal cusps
  const cuspGeo = new THREE.SphereGeometry(0.41, 28, 22);
  cuspGeo.scale(1.0, 0.78, 1.0);
  const cuspPositions: Array<[number, number, number]> = [
    [-0.36, 0.78, -0.36],
    [0.36, 0.8, -0.34],
    [-0.34, 0.76, 0.36],
    [0.35, 0.82, 0.35],
  ];
  for (const [x, y, z] of cuspPositions) {
    const cusp = new THREE.Mesh(cuspGeo, enamelMat);
    cusp.position.set(x, y, z);
    group.add(cusp);
  }

  // Cervical brushed gold band accent
  const collarGeo = new THREE.TorusGeometry(0.68, 0.042, 20, 64);
  const collar = new THREE.Mesh(collarGeo, goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.18;
  group.add(collar);

  // Dual tapered roots
  const rootGeo = new THREE.CylinderGeometry(0.28, 0.06, 1.25, 24);
  const rootL = new THREE.Mesh(rootGeo, rootMat);
  rootL.position.set(-0.28, -0.88, 0);
  rootL.rotation.z = -0.14;
  group.add(rootL);

  const rootR = new THREE.Mesh(rootGeo, rootMat);
  rootR.position.set(0.28, -0.88, 0.04);
  rootR.rotation.z = 0.14;
  group.add(rootR);

  return group;
}

export function DentalHero3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const canvas = document.createElement('canvas');
    const { gl, isSoftwareGl } = probeWebGl(canvas);
    if (!gl) {
      setFallback(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setFallback(true);
      return;
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth || 400, mount.clientHeight || 400);
    renderer.shadowMap.enabled = !isSoftwareGl;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio reflection environment map
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (mount.clientWidth || 400) / (mount.clientHeight || 400),
      0.1,
      60
    );
    camera.position.set(0, 0.35, 6.2);

    // 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(0xf6f0e4, 0x262a20, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe7bd, 2.2);
    key.position.set(4, 5, 4);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x9fb89f, 1.35);
    rim.position.set(-4, 2, -3);
    scene.add(rim);

    // Main hero pivot group
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const molar = createCeramicMolar();
    molar.position.set(0, 0.08, 0);
    molar.scale.setScalar(1.08);
    heroGroup.add(molar);

    // Orbital brushed champagne-gold gyroscopic rings
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: 0xc9ad7e,
      roughness: 0.2,
      metalness: 0.96,
      anisotropy: 0.85,
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.022, 16, 96), ringMat);
    ring1.rotation.set(Math.PI * 0.42, 0.3, 0);
    heroGroup.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.014, 16, 96), ringMat);
    ring2.rotation.set(-Math.PI * 0.32, -0.5, 0.2);
    heroGroup.add(ring2);

    // Floating pearlescent mini beads along orbital ring
    const pearlGeo = new THREE.SphereGeometry(0.065, 16, 16);
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff6e5,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
    });
    const archBeads = new THREE.InstancedMesh(pearlGeo, pearlMat, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      _dummy.position.set(Math.cos(a) * 1.92, Math.sin(a) * 1.92, 0);
      _dummy.scale.setScalar(0.8 + (i % 3) * 0.15);
      _dummy.updateMatrix();
      archBeads.setMatrixAt(i, _dummy.matrix);
    }
    archBeads.computeBoundingSphere();
    ring1.add(archBeads);

    // Ambient floating champagne dust particles
    const dustGeo = new THREE.OctahedronGeometry(0.028, 0);
    const dustMat = new THREE.MeshBasicMaterial({ color: 0xe6cda0, transparent: true, opacity: 0.7 });
    const dustCount = 34;
    const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    const dustSeeds: Array<{ x: number; y: number; z: number; s: number; p: number }> = [];
    for (let i = 0; i < dustCount; i++) {
      const seed = {
        x: (Math.random() - 0.5) * 6.5,
        y: (Math.random() - 0.5) * 4.5,
        z: (Math.random() - 0.5) * 3.5 - 0.5,
        s: 0.4 + Math.random() * 0.9,
        p: Math.random() * Math.PI * 2,
      };
      dustSeeds.push(seed);
      _dummy.position.set(seed.x, seed.y, seed.z);
      _dummy.scale.setScalar(seed.s);
      _dummy.updateMatrix();
      dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    dustMesh.computeBoundingSphere();
    scene.add(dustMesh);

    const onPointerMove = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      _targetRot.y = x * 0.45;
      _targetRot.x = y * 0.25;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 400;
      const h = mount.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      molar.rotation.y += delta * 0.28;
      molar.position.y = 0.08 + Math.sin(elapsed * 1.15) * 0.11;

      ring1.rotation.z += delta * 0.18;
      ring2.rotation.z -= delta * 0.13;

      heroGroup.rotation.y = THREE.MathUtils.damp(heroGroup.rotation.y, _targetRot.y, 4.2, delta);
      heroGroup.rotation.x = THREE.MathUtils.damp(heroGroup.rotation.x, _targetRot.x, 4.2, delta);

      for (let i = 0; i < dustCount; i++) {
        const s = dustSeeds[i];
        _dummy.position.set(
          s.x + Math.sin(elapsed * 0.4 + s.p) * 0.15,
          s.y + Math.cos(elapsed * 0.55 + s.p) * 0.18,
          s.z
        );
        _dummy.rotation.y = elapsed * 0.5 + s.p;
        _dummy.scale.setScalar(s.s);
        _dummy.updateMatrix();
        dustMesh.setMatrixAt(i, _dummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      envTex.dispose();
      renderer.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallback) {
    return (
      <div className="relative flex h-full min-h-[340px] w-full items-center justify-center overflow-hidden">
        {/* Ambient golden radial halo */}
        <div className="pointer-events-none absolute h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(201,173,126,0.22)_0%,rgba(47,52,40,0.08)_48%,transparent_72%)]" />

        {/* Layered CSS 3D orbital rings */}
        <div className="relative flex h-72 w-72 items-center justify-center [perspective:900px]">
          <div className="absolute inset-0 rounded-full border border-[#C9AD7E]/45 animate-[spin_22s_linear_infinite] [transform:rotateX(62deg)_rotateY(18deg)]" />
          <div className="absolute inset-4 rounded-full border border-[#E2CB9E]/30 animate-[spin_16s_linear_infinite_reverse] [transform:rotateX(-54deg)_rotateY(-24deg)]" />
          <div className="absolute inset-9 rounded-full border border-dashed border-[#C9AD7E]/35 animate-[spin_32s_linear_infinite]" />

          {/* Floating porcelain pearl accents */}
          <span className="absolute top-3 start-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-gradient-to-br from-[#FFF9EE] to-[#C9AD7E] shadow-[0_0_14px_rgba(226,203,158,0.8)]" />
          <span className="absolute bottom-5 end-8 h-2 w-2 rounded-full bg-gradient-to-br from-[#FFF9EE] to-[#C9AD7E] shadow-[0_0_10px_rgba(226,203,158,0.65)]" />
          <span className="absolute top-14 start-6 h-1.5 w-1.5 rounded-full bg-[#E2CB9E]/80" />

          {/* Sculpted central porcelain-gold medallion */}
          <div className="relative flex h-44 w-44 items-center justify-center rounded-full border border-[#C9AD7E]/55 bg-[radial-gradient(circle_at_35%_28%,#3A4032_0%,#20231B_58%,#131510_100%)] shadow-[0_28px_70px_rgba(0,0,0,0.65),inset_0_1px_18px_rgba(226,203,158,0.2)]">
            <img
              src="/assets/clinical/logo-original.jpg"
              alt="عيادة الأمل لطب الأسنان"
              referrerPolicy="no-referrer"
              className="h-28 w-28 object-contain mix-blend-lighten opacity-95"
            />
          </div>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="h-full w-full min-h-[340px]" aria-hidden="true" />;
}
