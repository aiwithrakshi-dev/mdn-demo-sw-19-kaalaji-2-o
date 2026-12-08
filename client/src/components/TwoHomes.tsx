/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { createRoot, extend } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BufferGeometry,
  Float32BufferAttribute,
  CubicBezierCurve3,
  Vector3,
  Group, Mesh, BoxGeometry, MeshStandardMaterial, CircleGeometry,
  CylinderGeometry, SphereGeometry, TubeGeometry, AmbientLight, DirectionalLight,
} from "three";

// Canvas registers the entire THREE namespace. The root API lets this tiny scene
// register its actual primitives, allowing unused loaders/materials to tree-shake.
extend({ Group, Mesh, BoxGeometry, MeshStandardMaterial, CircleGeometry,
  CylinderGeometry, SphereGeometry, TubeGeometry, AmbientLight, DirectionalLight });

function Box({
  at,
  size,
  color,
}: {
  at: [number, number, number];
  size: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
}
function Homes() {
  const css = getComputedStyle(document.documentElement);
  const c = (s: string) => css.getPropertyValue(s).trim();
  const cream = c("--surface-2"),
    sage = c("--primary"),
    sand = c("--line"),
    amber = c("--window"),
    roof = c("--roof"),
    ink = c("--ink-2");
  const roofGeometry = useMemo(() => {
    const geo = new BufferGeometry();
    const points = [
      -1, 0, -1, 1, 0, -1, 0, 0.8, -1, -1, 0, 1, 0, 0.8, 1, 1, 0, 1, -1, 0, -1,
      0, 0.8, -1, 0, 0.8, 1, -1, 0, -1, 0, 0.8, 1, -1, 0, 1, 1, 0, -1, 1, 0, 1,
      0, 0.8, 1, 1, 0, -1, 0, 0.8, 1, 0, 0.8, -1,
    ];
    geo.setAttribute("position", new Float32BufferAttribute(points, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);
  const thread = useMemo(
    () =>
      new CubicBezierCurve3(
        new Vector3(-0.8, 1, 0.6),
        new Vector3(0.2, 1.1, 1.8),
        new Vector3(1.4, 2.8, 1),
        new Vector3(2.4, 2.5, -0.6)
      ),
    []
  );
  return (
    <group position={[0, -0.4, 0]}>
      <mesh
        position={[-1.7, 0.02, 0.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[2.2, 48]} />
        <meshStandardMaterial color={sand} />
      </mesh>
      <mesh
        position={[2.3, 0.015, -1]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[1, 0.75, 1]}
        receiveShadow
      >
        <circleGeometry args={[1.45, 48]} />
        <meshStandardMaterial color={sand} />
      </mesh>
      <group position={[-1.65, 0, 0]}>
        <Box at={[0, 0.8, 0]} size={[1.8, 1.6, 1.5]} color={cream} />
        <mesh position={[0, 1.65, 0]} geometry={roofGeometry} castShadow>
          <meshStandardMaterial color={roof} roughness={0.9} />
        </mesh>
        <Box at={[0, 0.12, 1]} size={[2.3, 0.2, 1.1]} color={cream} />
        <Box at={[0, 0.2, 1.15]} size={[1.1, 0.18, 0.65]} color={sand} />
        <Box at={[0, 1.36, 1.02]} size={[2.25, 0.13, 0.9]} color={roof} />
        {[-0.94, 0.94].map(x => (
          <Box
            key={x}
            at={[x, 0.78, 1.25]}
            size={[0.12, 1.2, 0.12]}
            color={cream}
          />
        ))}
        <Box at={[0.35, 0.85, 0.762]} size={[0.5, 0.55, 0.035]} color={amber} />
        <Box at={[0.35, 0.85, 0.785]} size={[0.035, 0.58, 0.02]} color={sage} />
        <Box at={[0.35, 0.85, 0.79]} size={[0.53, 0.035, 0.02]} color={sage} />
        <Box at={[-0.52, 0.62, 0.76]} size={[0.4, 1.1, 0.03]} color={sage} />
        <Box
          at={[-0.52, 0.83, 0.785]}
          size={[0.05, 0.05, 0.02]}
          color={amber}
        />
      </group>
      <group position={[2.4, 0, -1]}>
        <Box at={[0, 1.8, 0]} size={[1.15, 3.6, 1.15]} color={cream} />
        <Box at={[0, 3.7, 0]} size={[1.3, 0.15, 1.3]} color={sage} />
        {[0.55, 1.2, 1.85, 2.5, 3.15].map((y, i) => (
          <group key={y}>
            {[-0.32, 0.32].map(x => (
              <Box
                key={x}
                at={[x, y, 0.58]}
                size={[0.32, 0.36, 0.035]}
                color={i === 3 && x < 0 ? amber : sage}
              />
            ))}
            <Box at={[0.59, y, 0]} size={[0.03, 0.36, 0.5]} color={sage} />
          </group>
        ))}
      </group>
      <group position={[-3.45, 0, -0.5]}>
        <mesh position={[0, 1.15, 0]} rotation={[0, 0, -0.12]} castShadow>
          <cylinderGeometry args={[0.065, 0.1, 2.3, 7]} />
          <meshStandardMaterial color={ink} />
        </mesh>
        {Array.from({ length: 7 }, (_, i) => (
          <group
            key={i}
            position={[0.12, 2.25, 0]}
            rotation={[0, (i * Math.PI * 2) / 7, 0]}
          >
            <mesh
              position={[0.45, 0, 0]}
              rotation={[0, 0, -0.22]}
              scale={[0.8, 0.09, 0.22]}
              castShadow
            >
              <sphereGeometry args={[1, 12, 6]} />
              <meshStandardMaterial color={sage} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh>
        <tubeGeometry args={[thread, 60, 0.018, 6, false]} />
        <meshStandardMaterial
          color={amber}
          emissive={amber}
          emissiveIntensity={0.3}
        />
      </mesh>
      <mesh position={[-3, 0.18, 1.25]} scale={[0.4, 0.35, 0.4]} castShadow>
        <sphereGeometry args={[0.4, 12, 8]} />
        <meshStandardMaterial color={sage} />
      </mesh>
    </group>
  );
}
export default function TwoHomes() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const root = createRoot(node);
    let disposed = false;
    const scene = () => <>
      <ambientLight intensity={1.7} />
      <directionalLight position={[-3, 7, 5]} intensity={2.4} castShadow
        shadow-mapSize={[1024, 1024]} />
      <Homes />
    </>;
    const update = () => {
      const box = node.parentElement?.getBoundingClientRect();
      if (!box || box.width <= 0 || box.height <= 0 || disposed) return;
      void root.configure({
        orthographic: true, shadows: true,
        camera: { position: [7, 5.5, 8], zoom: 63, near: 0.1, far: 100 },
        dpr: [1, 1.5], frameloop: "demand",
        size: { width: box.width, height: box.height, top: box.top, left: box.left },
        gl: { alpha: true, antialias: true },
      }).then(() => { if (!disposed) root.render(scene()); })
        .catch(() => { if (!disposed) setFailed(true); });
    };
    const resize = new ResizeObserver(update);
    if (node.parentElement) resize.observe(node.parentElement);
    const theme = new MutationObserver(update);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    update();
    return () => { disposed = true; resize.disconnect(); theme.disconnect(); root.unmount(); };
  }, []);
  return (
    <div
      className="three-homes"
      role="img"
      aria-label="A Hassan verandah home and a distant city apartment joined by a thread of light"
    >
      {failed ? <img src="/manus-storage/public/two-homes-poster_ec2e5c27.webp"
        width="640" height="480" alt="" className="homes-art" /> :
        <canvas ref={canvas} aria-hidden="true"
          style={{ width: "100%", height: "100%", display: "block" }} />}
    </div>
  );
}
