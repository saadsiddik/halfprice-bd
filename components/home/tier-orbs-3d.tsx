"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useRouter } from "@/i18n/navigation";
import { formatNumber } from "@/lib/utils";
import type { Orb } from "./orb-layout";

/** White "60%" painted on the front of the sphere (u = 0.25 faces the camera in three.js). */
function numberTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = "#ffffff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const font = getComputedStyle(document.body).getPropertyValue("--font-display") || "system-ui";
  g.font = `900 104px ${font}, system-ui, sans-serif`;
  g.fillText(text, 256, 270);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Soft round contact shadow under each orb (a transparent radial gradient, no lights needed). */
let shadowTex: THREE.Texture | null = null;
function shadowTexture() {
  if (shadowTex) return shadowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(22,21,31,0.28)");
  grd.addColorStop(1, "rgba(22,21,31,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}

function OrbMesh({ orb, index, locale, onPick, picked }: { orb: Orb; index: number; locale: string; onPick: (o: Orb) => void; picked: Orb | null }) {
  const group = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const label = useMemo(() => numberTexture(`${formatNumber(orb.percent, locale)}%`), [orb.percent, locale]);
  const base = useMemo(() => new THREE.Color(orb.color), [orb.color]);
  useEffect(() => () => label.dispose(), [label]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime + index * 1.3;
    if (!group.current || !ball.current) return;
    group.current.position.y = orb.y + Math.sin(t * 0.9) * 0.07;
    // gentle sway so the number stays readable
    ball.current.rotation.y = Math.sin(t * 0.5) * 0.28 + state.pointer.x * 0.25;
    ball.current.rotation.x = Math.cos(t * 0.4) * 0.08 - state.pointer.y * 0.15;
    const target = picked === orb ? 1.18 : hover ? 1.08 : picked ? 0.85 : 1;
    const s = THREE.MathUtils.damp(group.current.scale.x, target, 8, delta);
    group.current.scale.setScalar(s);
  });

  return (
    <group ref={group} position={[orb.x, orb.y, 0]}>
      <mesh
        ref={ball}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = ""; }}
        onClick={(e) => { e.stopPropagation(); onPick(orb); }}
      >
        <sphereGeometry args={[orb.r, 64, 48]} />
        {/* matte base + printed number as a second, transparent layer */}
        <meshStandardMaterial color={base} roughness={0.62} metalness={0} />
      </mesh>
      <mesh rotation={[0, 0, 0]} scale={1.002} raycast={() => null}>
        <sphereGeometry args={[orb.r, 64, 48]} />
        <meshStandardMaterial map={label} transparent roughness={0.6} depthWrite={false} />
      </mesh>
      <mesh position={[0, -orb.r - 0.12, -0.2]} rotation={[-Math.PI / 2.4, 0, 0]} raycast={() => null}>
        <planeGeometry args={[orb.r * 2.2, orb.r * 2.2]} />
        <meshBasicMaterial map={shadowTexture()} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Mouse (desktop) or device tilt (phones) gently turns the whole scene. Click → camera zooms in, then navigates. */
function Scene({ orbs, locale, onReady }: { orbs: Orb[]; locale: string; onReady: () => void }) {
  const router = useRouter();
  const scene = useRef<THREE.Group>(null);
  const gyro = useRef({ x: 0, y: 0 });
  const [picked, setPicked] = useState<Orb | null>(null);
  const pickedAt = useRef(-1); // clock time of the click, set inside the render loop
  const navigated = useRef(false);

  useEffect(() => {
    onReady();
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      gyro.current = { x: THREE.MathUtils.clamp(e.gamma / 30, -1, 1), y: THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1) };
    };
    window.addEventListener("deviceorientation", onTilt);
    return () => { window.removeEventListener("deviceorientation", onTilt); document.body.style.cursor = ""; };
  }, [onReady]);

  useFrame((state, delta) => {
    const g = scene.current;
    if (!g) return;
    const px = state.pointer.x || gyro.current.x;
    const py = state.pointer.y || -gyro.current.y;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, px * 0.18, 4, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -py * 0.12, 4, delta);
    if (picked) {
      if (pickedAt.current < 0) pickedAt.current = state.clock.elapsedTime;
      const camera = state.camera;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, picked.x * 0.9, 5, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, picked.y * 0.9, 5, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, 2.6, 5, delta);
      camera.lookAt(picked.x, picked.y, 0);
      if (!navigated.current && state.clock.elapsedTime - pickedAt.current > 0.42) {
        navigated.current = true;
        router.push(`/deals/${picked.percent}`);
      }
    }
  });

  return (
    <group ref={scene}>
      {orbs.map((o, i) => (
        <OrbMesh key={o.percent} orb={o} index={i} locale={locale} picked={picked}
          onPick={(orb) => { if (!picked) setPicked(orb); }} />
      ))}
    </group>
  );
}

export default function TierOrbs3D({ orbs, locale, onReady, active }: { orbs: Orb[]; locale: string; onReady: () => void; active: boolean }) {
  return (
    <Canvas
      camera={{ position: [0, 0, 7], fov: 35 }}
      dpr={[1, 1.75]}
      frameloop={active ? "always" : "never"}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      style={{ touchAction: "pan-y" }}
      aria-hidden
    >
      <hemisphereLight args={["#ffffff", "#e9e2d6", 1.5]} />
      <directionalLight position={[-3, 4, 5]} intensity={1.6} />
      <directionalLight position={[4, -2, 3]} intensity={0.35} />
      <Scene orbs={orbs} locale={locale} onReady={onReady} />
    </Canvas>
  );
}
