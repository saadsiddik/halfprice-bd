"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * 3D Profile Score ring: a glossy progress torus that fills up to the score on a matte track,
 * with ten small beads (one per step). Soft studio light, no glow.
 */
function Ring({ score, color }: { score: number; color: string }) {
  const group = useRef<THREE.Group>(null);
  const arc = useRef<THREE.Mesh>(null);
  const progress = useRef(0);
  const target = Math.max(0.0001, score / 100);

  useFrame((state, delta) => {
    // ease the fill toward the score
    const gap = target - progress.current;
    // rebuild the arc only while it is still filling (not every frame forever)
    if (Math.abs(gap) > 0.001 && arc.current) {
      progress.current = Math.abs(gap) < 0.002 ? target : progress.current + gap * Math.min(1, delta * 2.2);
      const geo = new THREE.TorusGeometry(1, 0.17, 32, 160, Math.PI * 2 * progress.current);
      arc.current.geometry.dispose();
      arc.current.geometry = geo;
    }
    if (group.current) {
      const t = state.clock.elapsedTime;
      group.current.rotation.x = -0.12 + Math.sin(t * 0.6) * 0.05 + state.pointer.y * 0.12;
      group.current.rotation.y = Math.sin(t * 0.4) * 0.1 + state.pointer.x * 0.2;
    }
  });

  const beads = useMemo(() => Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2 + Math.PI / 2), []);

  return (
    <group ref={group}>
      {/* track */}
      <mesh>
        <torusGeometry args={[1, 0.17, 32, 160]} />
        <meshStandardMaterial color="#EEEAE3" roughness={0.9} />
      </mesh>
      {/* progress (starts at 12 o'clock, runs clockwise) */}
      <group rotation={[0, 0, Math.PI / 2]} scale={[1, -1, 1]}>
        <mesh ref={arc} position={[0, 0, 0.002]}>
          <torusGeometry args={[1, 0.17, 32, 160, 0.0001]} />
          <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={1} clearcoatRoughness={0.15} />
        </mesh>
      </group>
      {/* step beads on the outer edge */}
      {beads.map((a, i) => {
        const done = i < Math.round(score / 10);
        return (
          <mesh key={i} position={[Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0]}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshStandardMaterial color={done ? color : "#DAD5CB"} roughness={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}

export default function ScoreRing3D({ score, color }: { score: number; color: string }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 4.6], fov: 40 }} gl={{ antialias: true, alpha: true }} style={{ background: "transparent" }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <directionalLight position={[-4, -2, 2]} intensity={0.4} />
      {/* no drei <Environment>: its presets download an HDR file from a CDN at runtime */}
      <hemisphereLight args={["#ffffff", "#e9e4da", 0.6]} />
      <Ring score={score} color={color} />
    </Canvas>
  );
}
