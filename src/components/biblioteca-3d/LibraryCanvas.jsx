"use client";

import {
  Environment,
  Html,
  Lightformer,
  Preload,
  RoundedBox,
  useTexture
} from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./BibliotecaDigital3D.module.css";

const SHELF_Y = [3.05, -6.8];
// Keep the sliding books within the span between the brass supports.
const BOOK_CLIP = [
  new THREE.Plane(new THREE.Vector3(1, 0, 0), 10.65),
  new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10.65)
];
const WOOD = "/textures/wood/walnut-premium.webp";
const SHELF_SUPPORT_X = [-10.65, 10.65];
const BOOK_WIDTHS = [1.43, 1.62, 1.52, 1.73, 1.45];
const BOOK_HEIGHTS = [6.1, 6.71, 6.34, 7.02, 6.49, 6.27];
const BOOK_ROTATIONS = [-0.018, 0.008, 0, 0.014, -0.01, 0.018];
const BOOK_COLORS = ["#566456", "#f2efe7", "#6b5d4b", "#7d1735", "#4f665b", "#9a805f"];


function useTiledTexture(src, repeatX, repeatY, colorSpace = THREE.SRGBColorSpace) {
  const source = useTexture(src);
  return useMemo(() => {
    const texture = source.clone();
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.center.set(0.5, 0.5);
    texture.rotation = Math.PI / 2;
    texture.repeat.set(repeatX, repeatY);
    texture.colorSpace = colorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }, [source, repeatX, repeatY, colorSpace]);
}

function ShelfPlaque({ category, section, y }) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1500;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    const glass = ctx.createLinearGradient(0, 26, 0, 250);
    glass.addColorStop(0, "#e6ddda");
    glass.addColorStop(0.65, "#f1eae7");
    glass.addColorStop(1, "#fffdfb");
    ctx.beginPath();
    ctx.roundRect(60, 26, 1380, 224, 45);
    ctx.shadowColor = "rgba(74, 43, 34, .24)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#861331";

    function line(text, font, spacing, center) {
      ctx.font = font;
      ctx.letterSpacing = spacing;
      const title = text.toLocaleUpperCase("es-MX");
      const metrics = ctx.measureText(title);
      const scale = Math.min(1, 1250 / metrics.width);
      ctx.save();
      ctx.translate(750, center);
      ctx.scale(scale, scale);
      ctx.fillText(title, 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
      ctx.restore();
    }
    line(category, 'bold 106px Georgia, "Times New Roman", serif', "12px", 98);
    line(section, '500 46px Arial, sans-serif', "6px", 193);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [category, section]);

  useEffect(() => () => map.dispose(), [map]);

  return (
    <mesh position={[0, y, 1.1]}>
      <planeGeometry args={[10, 2]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

// Measure in reading direction before rotating the entire label onto the spine.
function drawSpineTitle(ctx, title, length, breadth) {
  const words = title.trim().split(/\s+/);
  for (let size = 64; size >= 1; size--) {
    ctx.font = `bold ${size}px Georgia, "Times New Roman", serif`;
    const lines = [];
    let line = "";
    for (const word of words) {
      const candidate = line ? line + " " + word : word;
      if (line && ctx.measureText(candidate).width > length) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
    const spacing = size * 1.12;
    if (lines.length * spacing > breadth || lines.some(text => ctx.measureText(text).width > length)) continue;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#142337";
    lines.forEach((text, i) => ctx.fillText(text, 0, (i - (lines.length - 1) / 2) * spacing));
    return;
  }
}

function useSpineTexture(title, year, width, height, color) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    const w = canvas.width = 320;
    const h = canvas.height = Math.round(w * height / width);
    const ctx = canvas.getContext("2d");
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 24);
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const linen = document.createElement("canvas");
    linen.width = linen.height = 12;
    const weave = linen.getContext("2d");
    weave.fillStyle = "#ffffff30";
    weave.fillRect(0, 0, 4, 8);
    weave.fillRect(6, 6, 4, 6);
    weave.fillStyle = "#28120942";
    weave.fillRect(0, 8, 6, 3);
    weave.fillRect(6, 2, 6, 3);
    ctx.fillStyle = ctx.createPattern(linen, "repeat");
    ctx.fillRect(0, 0, w, h);

    const gold = ctx.createLinearGradient(0, 0, w, 0);
    ["#926020", "#ffe19a", "#c78c36", "#ffe6a2", "#985b18"].forEach((tone, i) => gold.addColorStop(i / 4, tone));
    for (const y of [h * 0.07, h * 0.93]) {
      ctx.fillStyle = gold;
      ctx.fillRect(0, y - 16, w, 10);
      ctx.fillRect(0, y + 5, w, 6);
    }
    ctx.fillStyle = gold;
    ctx.fillRect(22, h * 0.117, w - 44, h * 0.766);
    ctx.fillStyle = "#fff3de";
    ctx.fillRect(28, h * 0.117 + 6, w - 56, h * 0.766 - 12);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    const hasYear = /\b\d{4}\b/.test(title);
    const caption = year && year !== "Sin año" && !hasYear ? title + " · " + year : title;
    drawSpineTitle(ctx, caption, h * 0.71, w - 82);
    ctx.restore();

    const curve = ctx.createLinearGradient(0, 0, w, 0);
    curve.addColorStop(0, "#1a080998");
    curve.addColorStop(0.12, "#ffffff13");
    curve.addColorStop(0.5, "#ffffff00");
    curve.addColorStop(0.86, "#230c090c");
    curve.addColorStop(1, "#1a080995");
    ctx.fillStyle = curve;
    ctx.fillRect(0, 0, w, h);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, [title, year, width, height, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

// Keep the shelf shadow stationary while the book silhouettes follow the row.
function ShelfShadow({ count, row, y }) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    const unit = 56;
    canvas.width = 28 * unit;
    canvas.height = 10 * unit;
    const ctx = canvas.getContext("2d");
    ctx.scale(unit, unit);
    ctx.translate(14, 8);
    function shadow(left, top, width, height, blur, opacity) {
      ctx.shadowColor = `rgba(62, 29, 13, ${opacity})`;
      ctx.shadowBlur = blur * unit;
      ctx.fillStyle = "#593620";
      ctx.beginPath();
      ctx.roundRect(left, top, width, height, 0.11);
      ctx.fill();
    }
    // Draw the silhouettes off-canvas so only their soft shadows are visible.
    ctx.translate(-30, 0);
    ctx.shadowOffsetX = 30 * unit;
    for (let i = 0; i < count; i++) {
      const { x, width, height } = bookLayout(i, row, count);
      shadow(x - width / 2 + 0.13, -height + 0.39, width, height - 0.36, 0.43, 0.38);
      shadow(x - width / 2, -height + 0.25, width, height - 0.24, 0.12, 0.36);
    }
    if (!count) {
      shadow(-11.9, 0.04, 23.8, 0.58, 0.55, 0.46);
      shadow(-11.95, 0.05, 23.9, 0.37, 0.18, 0.5);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [count, row]);

  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[0, y + 2.75, 0.42]}>
      <planeGeometry args={[28, 10]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} clippingPlanes={count ? BOOK_CLIP : null} />
    </mesh>
  );
}

function bookLayout(index, row, count) {
  const variant = row % 2 === 0 ? index : count - index - 1;
  return {
    variant,
    x: (index - (count - 1) / 2) * 1.68,
    width: BOOK_WIDTHS[variant % BOOK_WIDTHS.length],
    height: BOOK_HEIGHTS[variant % BOOK_HEIGHTS.length]
  };
}

function StaticShelves({ shelves, showShelfLabels = true }) {
  const woodMap = useTiledTexture(WOOD, 0.17, 3.5);
  const woodBump = useTiledTexture(WOOD, 0.17, 3.5, THREE.NoColorSpace);
  const woodProps = { map: woodMap, bumpMap: woodBump, bumpScale: 0.012, roughness: 0.52, metalness: 0.02 };
  return (
    <group position={[0, 0.05, -0.22]}>
      {shelves.map((shelfDocuments, index) => {
        const shelfY = SHELF_Y[index];
        const shelfCategoryKeys = [...new Set(shelfDocuments.map((document) => document.categoryKey))];
        const subcategories = [...new Set(shelfDocuments.map((document) => document.subcategory))];
        const categoryLabel = shelfCategoryKeys.length === 1 ? shelfDocuments[0].categoryLabel : "Acervo mixto";
        const sectionLabel = subcategories.length === 1 ? shelfDocuments[0].subcategoryLabel : "Todas las subcategorías";
        return (
          <group key={shelfY}>
            <ShelfShadow count={0} row={index} y={shelfY} />
            <RoundedBox position={[0, shelfY - 0.44, 0.52]} args={[24, 0.38, 1.26]} radius={0.07} smoothness={4}>
              <meshStandardMaterial
                {...woodProps}
                color="#ffebda"
                emissiveMap={woodMap}
                emissive="#ffdfbd"
                emissiveIntensity={1.15}
                toneMapped={false}
              />
            </RoundedBox>
            <mesh position={[0, shelfY - 0.53, 1.16]}>
              <boxGeometry args={[23.88, 0.022, 0.014]} />
              <meshStandardMaterial color="#e6b770" roughness={0.35} metalness={0.52} />
            </mesh>
            {SHELF_SUPPORT_X.map((x) => (
              <mesh key={x} position={[x, shelfY - 0.78, 0.56]}>
                <cylinderGeometry args={[0.18, 0.17, 0.34, 32]} />
                <meshStandardMaterial color="#dba44c" roughness={0.32} metalness={0.58} />
              </mesh>
            ))}
            {showShelfLabels && (
              <ShelfPlaque category={categoryLabel} section={sectionLabel} y={shelfY + 7.95} />
            )}
            <pointLight
              position={[0, shelfY - 0.16, 1.32]}
              color="#edc97a"
              intensity={0.3}
              distance={4.4}
              decay={2}
            />
          </group>
        );
      })}
    </group>
  );
}

function Book({ document, index, count, shelfIndex, shelfY, selected, onSelect, tooltipPortal, sliding }) {
  const ref = useRef(null);
  const scaleRef = useRef(new THREE.Vector3(1, 1, 1));
  const [hovered, setHovered] = useState(false);
  const { x, width, height, variant: visualIndex } = bookLayout(index, shelfIndex, count);
  const depth = 0.44 + (visualIndex % 3) * 0.025;
  const baseY = shelfY + height / 2 - 0.34;
  const baseRotation = BOOK_ROTATIONS[visualIndex % BOOK_ROTATIONS.length];
  const targetY = selected ? baseY + 0.12 : hovered ? baseY + 0.08 : baseY;
  const targetZ = selected ? 1.46 : hovered ? 1.25 : 0.58;
  const targetRotationY = (x > 0 ? 1 : -1) * (selected ? 0.16 : hovered ? 0.12 : 0);
  const targetRotationZ = selected || hovered ? 0 : baseRotation;
  const targetScale = selected ? 1.035 : hovered ? 1.015 : 1;
  const bookColor = BOOK_COLORS[visualIndex % BOOK_COLORS.length];
  const pageColor = bookColor === "#f2efe7" ? "#f8f4ea" : "#e9dfc7";
  const spine = useSpineTexture(document.title, document.year, width, height, bookColor);

  useEffect(() => {
    if (sliding) setHovered(false);
    if (!hovered || sliding) return;
    const body = globalThis.document.body;
    body.style.cursor = "pointer";
    return () => { body.style.cursor = ""; };
  }, [hovered, sliding]);

  useFrame((_, delta) => {
    if (!ref.current) return;
    const blend = 1 - Math.exp(-9 * delta);
    ref.current.position.y = THREE.MathUtils.lerp(ref.current.position.y, targetY, blend);
    ref.current.position.z = THREE.MathUtils.lerp(ref.current.position.z, targetZ, blend);
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, targetRotationY, blend);
    ref.current.rotation.z = THREE.MathUtils.lerp(ref.current.rotation.z, targetRotationZ, blend);
    scaleRef.current.set(targetScale, targetScale, targetScale);
    ref.current.scale.lerp(scaleRef.current, blend);
  });

  return (
    <group
      ref={ref}
      position={[x, baseY, 0.58]}
      rotation={[0, 0, baseRotation]}
      onPointerEnter={(event) => {
        if (sliding) return;
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (!sliding) onSelect(document);
      }}
    >
      <RoundedBox position={[0, 0, -0.48]} args={[width, height, depth + 0.96]} radius={0.12} smoothness={3}>
        <meshStandardMaterial color={bookColor} roughness={0.86} clippingPlanes={BOOK_CLIP} />
      </RoundedBox>
      <mesh position={[0, 0, depth / 2 + 0.005]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={spine} alphaTest={0.5} toneMapped={false} clippingPlanes={BOOK_CLIP} />
      </mesh>
      <mesh position={[0, height / 2 + 0.003, -0.53]}>
        <boxGeometry args={[width - 0.26, 0.008, depth + 0.54]} />
        <meshStandardMaterial color={pageColor} roughness={0.96} clippingPlanes={BOOK_CLIP} />
      </mesh>
      {selected && <pointLight position={[0, 0, 0.6]} color="#d8bd78" intensity={0.62} distance={2} decay={2} />}
      {hovered && !selected && !sliding && (
        <Html
          portal={tooltipPortal}
          position={[(x > 0 ? -1 : 1) * (width / 2 + 0.42), 0, depth / 2]}
          style={{ transform: x > 0 ? "translate(-100%, -50%)" : "translateY(-50%)", pointerEvents: "none" }}
          zIndexRange={[1000, 100]}
        >
          <div role="tooltip" className={styles.bookTooltip} data-side={x > 0 ? "left" : "right"}>
            <div className={styles.tooltipMeta}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14" />
              </svg>
              {document.categoryLabel}
              <span>{document.year}</span>
            </div>
            <strong>{document.title}</strong>
            <div className={styles.tooltipDetail}>
              {[document.subcategoryLabel, document.municipalityKey !== "no aplica" && document.municipality].filter(Boolean).join(" · ")}
            </div>
            <div className={styles.tooltipHint}>Ver ficha del documento <span aria-hidden="true">→</span></div>
          </div>
        </Html>
      )}
    </group>
  );
}

// Only the two adjacent sets of books move. The shelves, labels and camera stay put.
const PAGE_WIDTH = 21.5;
const SLIDE_DURATION = 0.48;
const ROW_DELAY = 0.045;

function BookPages({ page, collection, shelves, selectedDocument, onSelect, tooltipPortal }) {
  const [view, setView] = useState({ page, collection, shelves, outgoing: null });
  const track = useRef(null);
  const elapsed = useRef(0);
  const direction = view.outgoing ? Math.sign(page - view.outgoing.page) : 0;

  // Keep at most one outgoing page, even if navigation repeats mid-slide.
  if (view.page !== page || view.collection !== collection) {
    const animate = view.collection === collection && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setView({
      page, collection, shelves,
      outgoing: animate ? { page: view.page, shelves: view.shelves } : null
    });
  }

  useLayoutEffect(() => {
    elapsed.current = 0;
    for (const row of track.current.children) row.position.x = 0;
  }, [view]);

  useFrame((_, delta) => {
    if (!direction) return;
    // Texture preparation on the first frame must not consume the animation.
    const time = elapsed.current;
    elapsed.current += Math.min(delta, 0.06);
    track.current.children.forEach((row, i) => {
      const t = THREE.MathUtils.smootherstep(time - i * ROW_DELAY, 0, SLIDE_DURATION);
      row.position.x = -direction * PAGE_WIDTH * t;
    });
    if (time >= SLIDE_DURATION + ROW_DELAY) {
      setView(current => current === view ? { ...current, outgoing: null } : current);
    }
  });

  const layers = view.outgoing ? [view.outgoing, view] : [view];
  return (
    <group ref={track}>
      {shelves.map((_, shelfIndex) => (
        <group key={shelfIndex}>
          {layers.map(layer => {
            const row = layer.shelves[shelfIndex];
            if (!row) return null;
            const offset = layer === view ? direction * PAGE_WIDTH : 0;
            return (
              <group key={layer.page} position={[offset, 0, 0]}>
                <group position={[0, 0.05, -0.22]}>
                  <ShelfShadow count={row.length} row={shelfIndex} y={SHELF_Y[shelfIndex]} />
                </group>
                {row.map((document, index) => (
                  <Book
                    key={document.id}
                    document={document}
                    index={index}
                    count={row.length}
                    shelfIndex={shelfIndex}
                    shelfY={SHELF_Y[shelfIndex]}
                    sliding={Boolean(direction)}
                    selected={selectedDocument?.id === document.id}
                    onSelect={onSelect}
                    tooltipPortal={tooltipPortal}
                  />
                ))}
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}

function Scene({ shelves, page, collection, selectedDocument, onSelect, tooltipPortal, showShelfLabels, onReady }) {

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => onReady?.());
    return () => window.cancelAnimationFrame(frame);
  }, [onReady]);

  return (
    <>
      <ambientLight intensity={0.7} color="#fff7ed" />
      <hemisphereLight intensity={0.62} color="#fff8ee" groundColor="#5b3628" />
      <directionalLight position={[0, 3, 8]} intensity={1.1} color="#fff4df" />
      <StaticShelves shelves={shelves} showShelfLabels={showShelfLabels} />
      <BookPages
        shelves={shelves}
        page={page}
        collection={collection}
        selectedDocument={selectedDocument}
        onSelect={onSelect}
        tooltipPortal={tooltipPortal}
      />
      <Environment resolution={256}>
        <Lightformer intensity={2.4} color="#fff0d5" position={[0, 5, 3]} scale={[7, 2, 1]} rotation-x={Math.PI / 2} />
        <Lightformer intensity={1.8} color="#b7dff0" position={[-6, 0, 2]} scale={[2, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer intensity={1.1} color="#c9a24a" position={[6, 1, 0]} scale={[2, 5, 1]} rotation-y={-Math.PI / 2} />
      </Environment>
      <Preload all />
    </>
  );
}

export default function LibraryCanvas(props) {
  return (
    <Canvas
      className={styles.canvas}
      camera={{ position: [-0.2, 0.9, 29], fov: 48, near: 0.1, far: 48 }}
      dpr={[1, 1.5]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
        gl.setClearColor("#000000", 0);
        gl.toneMappingExposure = 1.08;
      }}
      onPointerMissed={() => props.onSelect(null)}
    >
      <Suspense fallback={null}>
        <Scene {...props} />
      </Suspense>
    </Canvas>
  );
}
