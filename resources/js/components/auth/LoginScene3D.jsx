import React, { useEffect, useRef } from "react";

/**
 * Lightweight HiDPI Canvas 3D spatial horizon grid + connected depot telemetry
 * constellation + depth parallax particles. GPU-friendly, theme-aware, and
 * automatically pauses for prefers-reduced-motion or hidden browser tabs.
 */
const LoginScene3D = ({ isDark = false }) => {
    const canvasRef = useRef(null);
    const themeRef = useRef(isDark);
    themeRef.current = isDark;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
        let reduceMotion = Boolean(reducedMotionQuery?.matches);

        let width = 0;
        let height = 0;
        let dpr = 1;
        let rafId = null;
        let isHidden = document.hidden;
        let time = 0;

        // Smoothed normalized pointer (-1..1) for subtle spatial parallax
        const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

        // Deterministic-feeling floating constellation nodes in 3D space
        const NODE_COUNT = 34;
        const nodes = Array.from({ length: NODE_COUNT }, (_, i) => {
            const angle = (i / NODE_COUNT) * Math.PI * 2 + (i % 5) * 0.45;
            const ring = 0.25 + ((i * 37) % 100) / 100;
            return {
                x: Math.cos(angle) * (0.28 + ring * 0.72),
                y: (((i * 53) % 100) / 100 - 0.5) * 1.15,
                z: 0.25 + ((i * 71) % 100) / 100 * 1.5,
                size: 1.4 + ((i * 19) % 10) * 0.2,
                speed: 0.16 + ((i * 29) % 10) * 0.025,
                phase: i * 0.9,
            };
        });

        // Pre-compute sparse nearest links so lines look intentional & architectural
        const links = [];
        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const dx = nodes[i].x - nodes[j].x;
                const dy = nodes[i].y - nodes[j].y;
                const dz = nodes[i].z - nodes[j].z;
                const dist = Math.hypot(dx, dy, dz);
                if (dist < 0.62 && links.length < 52) {
                    links.push({
                        a: i,
                        b: j,
                        dist,
                        hasPulse: (i + j) % 4 === 0,
                        pulseSpeed: 0.22 + ((i * 13 + j * 7) % 10) * 0.03,
                        pulseOffset: ((i * 17 + j * 3) % 100) / 100,
                    });
                }
            }
        }

        // Depth motes / dust particles
        const PARTICLE_COUNT = 58;
        const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
            x: ((i * 61.7) % 100) / 100,
            y: ((i * 38.3) % 100) / 100,
            z: 0.25 + ((i * 23.1) % 100) / 100,
            r: 0.65 + ((i * 11) % 8) * 0.22,
            vy: 0.008 + ((i * 17) % 10) * 0.0018,
            drift: ((i * 7) % 10) * 0.004 - 0.018,
            phase: i * 1.13,
        }));

        const resize = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.max(1, Math.floor(width * dpr));
            canvas.height = Math.max(1, Math.floor(height * dpr));
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            if (reduceMotion) renderFrame(0);
        };

        const renderFrame = (dt) => {
            time += dt;
            // Smooth lerp pointer
            pointer.x += (pointer.tx - pointer.x) * 0.045;
            pointer.y += (pointer.ty - pointer.y) * 0.045;

            ctx.clearRect(0, 0, width, height);

            const dark = themeRef.current;
            // Harmonized matte 3D Neumorphic palette (Steel Blue & Mist / Deep Ocean Pine Teal)
            const gridRGB = dark ? "58, 154, 138" : "59, 110, 140";
            const accentRGB = dark ? "94, 198, 184" : "58, 138, 156";
            const moteRGB = dark ? "155, 212, 210" : "82, 122, 148";

            const horizonY = height * 0.62 - pointer.y * 22;
            const vanishX = width * 0.5 + pointer.x * 46;

            // --- 1. 3D Perspective Floor Mesh ---
            const floorDepth = height - horizonY + 80;
            if (floorDepth > 20) {
                const maxSpread = width * 1.18;
                const colCount = width < 640 ? 12 : 20;
                const rowCount = 12;

                ctx.save();
                ctx.lineWidth = 1;

                // Vertical converging perspective rails
                for (let c = -colCount / 2; c <= colCount / 2; c++) {
                    const norm = c / (colCount / 2);
                    const bottomX = width * 0.5 + norm * maxSpread + pointer.x * 84;
                    const grad = ctx.createLinearGradient(vanishX, horizonY, bottomX, height + 20);
                    const edgeFade = 1 - Math.abs(norm) * 0.62;
                    grad.addColorStop(0, `rgba(${gridRGB}, 0)`);
                    grad.addColorStop(0.28, `rgba(${gridRGB}, ${(dark ? 0.09 : 0.08) * edgeFade})`);
                    grad.addColorStop(1, `rgba(${gridRGB}, ${(dark ? 0.24 : 0.16) * edgeFade})`);
                    ctx.strokeStyle = grad;
                    ctx.beginPath();
                    ctx.moveTo(vanishX + norm * 36, horizonY);
                    ctx.lineTo(bottomX, height + 24);
                    ctx.stroke();
                }

                // Horizontal moving depth lines (exponential perspective spacing)
                const flowOffset = (time * 0.14) % 1;
                for (let r = 0; r < rowCount; r++) {
                    const raw = (r + flowOffset) / rowCount;
                    const zCurve = raw * raw * raw;
                    const y = horizonY + zCurve * (height - horizonY + 40);
                    const alpha = Math.sin(raw * Math.PI * 0.92) * (dark ? 0.22 : 0.14);
                    const rowGrad = ctx.createLinearGradient(0, y, width, y);
                    rowGrad.addColorStop(0, `rgba(${gridRGB}, 0)`);
                    rowGrad.addColorStop(0.25, `rgba(${gridRGB}, ${alpha * 0.7})`);
                    rowGrad.addColorStop(0.5, `rgba(${accentRGB}, ${alpha * 1.15})`);
                    rowGrad.addColorStop(0.75, `rgba(${gridRGB}, ${alpha * 0.7})`);
                    rowGrad.addColorStop(1, `rgba(${gridRGB}, 0)`);
                    ctx.strokeStyle = rowGrad;
                    ctx.beginPath();
                    ctx.moveTo(0, y);
                    ctx.lineTo(width, y);
                    ctx.stroke();
                }
                ctx.restore();
            }

            // --- 2. 3D Rotating Constellation Lattice ---
            const fov = Math.min(width, height) * 0.95;
            const rotY = time * 0.055 + pointer.x * 0.22;
            const rotX = -0.14 + pointer.y * 0.12;
            const cosY = Math.cos(rotY);
            const sinY = Math.sin(rotY);
            const cosX = Math.cos(rotX);
            const sinX = Math.sin(rotX);

            const projected = nodes.map((n) => {
                const waveY = n.y + Math.sin(time * n.speed + n.phase) * 0.08;
                const wx = n.x * Math.max(width * 0.56, 460) * 0.0021;
                const wy = waveY * 0.85;
                const wz = n.z - 0.9;

                // Rotate Y then X
                const x1 = wx * cosY - wz * sinY;
                const z1 = wx * sinY + wz * cosY;
                const y2 = wy * cosX - z1 * sinX;
                const z2 = wy * sinX + z1 * cosX + 1.95;

                const scale = fov / Math.max(0.45, z2 * 1.55);
                return {
                    sx: width * 0.5 + x1 * scale,
                    sy: height * 0.44 + y2 * scale,
                    depth: z2,
                    alpha: Math.max(0.08, Math.min(1, 1.35 - z2 * 0.4)),
                    size: n.size * Math.max(0.6, Math.min(1.6, 1.55 / Math.max(0.7, z2))),
                };
            });

            // Draw constellation links + subtle data pulses
            ctx.save();
            ctx.lineWidth = 0.9;
            for (const link of links) {
                const pa = projected[link.a];
                const pb = projected[link.b];
                const a = Math.min(pa.alpha, pb.alpha) * (dark ? 0.24 : 0.17) * (1 - link.dist * 0.8);
                if (a <= 0.015) continue;

                ctx.strokeStyle = `rgba(${gridRGB}, ${a})`;
                ctx.beginPath();
                ctx.moveTo(pa.sx, pa.sy);
                ctx.lineTo(pb.sx, pb.sy);
                ctx.stroke();

                if (link.hasPulse && !reduceMotion) {
                    const p = (time * link.pulseSpeed + link.pulseOffset) % 1;
                    const px = pa.sx + (pb.sx - pa.sx) * p;
                    const py = pa.sy + (pb.sy - pa.sy) * p;
                    const glow = Math.sin(p * Math.PI);
                    ctx.fillStyle = `rgba(${accentRGB}, ${glow * (dark ? 0.8 : 0.55)})`;
                    ctx.beginPath();
                    ctx.arc(px, py, 1.9, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Draw glowing nodes
            for (const p of projected) {
                const haloR = p.size * 4.2;
                const g = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, haloR);
                g.addColorStop(0, `rgba(${accentRGB}, ${p.alpha * (dark ? 0.65 : 0.42)})`);
                g.addColorStop(0.45, `rgba(${gridRGB}, ${p.alpha * (dark ? 0.2 : 0.12)})`);
                g.addColorStop(1, `rgba(${gridRGB}, 0)`);
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(p.sx, p.sy, haloR, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = `rgba(${moteRGB}, ${p.alpha * (dark ? 0.85 : 0.62)})`;
                ctx.beginPath();
                ctx.arc(p.sx, p.sy, p.size * 0.78, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();

            // --- 3. Ambient Depth Dust Motes ---
            ctx.save();
            for (const m of particles) {
                const py = ((m.y - time * m.vy) % 1 + 1) % 1;
                const px = ((m.x + Math.sin(time * 0.22 + m.phase) * 0.015 + m.drift * 0.1) % 1 + 1) % 1;
                const sx = px * width + pointer.x * m.z * 34;
                const sy = py * height + pointer.y * m.z * 26;
                const twinkle = 0.45 + 0.55 * Math.sin(time * 1.4 + m.phase);
                const alpha = (dark ? 0.42 : 0.28) * m.z * twinkle;
                ctx.fillStyle = `rgba(${moteRGB}, ${alpha})`;
                ctx.beginPath();
                ctx.arc(sx, sy, m.r * (0.65 + m.z * 0.55), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        };

        let lastTs = performance.now();
        const loop = (now) => {
            if (isHidden || reduceMotion) {
                rafId = null;
                return;
            }
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
            lastTs = now;
            renderFrame(dt);
            rafId = requestAnimationFrame(loop);
        };

        const startLoop = () => {
            if (rafId || isHidden || reduceMotion) return;
            lastTs = performance.now();
            rafId = requestAnimationFrame(loop);
        };

        const handlePointerMove = (e) => {
            if (!width || !height) return;
            pointer.tx = (e.clientX / width) * 2 - 1;
            pointer.ty = (e.clientY / height) * 2 - 1;
        };

        const handleVisibility = () => {
            isHidden = document.hidden;
            if (isHidden) {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
            } else if (!reduceMotion) {
                startLoop();
            }
        };

        const handleMotionPref = (e) => {
            reduceMotion = Boolean(e.matches);
            if (reduceMotion) {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                renderFrame(0);
            } else {
                startLoop();
            }
        };

        resize();
        renderFrame(0.016);
        startLoop();

        window.addEventListener("resize", resize, { passive: true });
        window.addEventListener("pointermove", handlePointerMove, { passive: true });
        document.addEventListener("visibilitychange", handleVisibility);
        reducedMotionQuery?.addEventListener?.("change", handleMotionPref);

        return () => {
            if (rafId) cancelAnimationFrame(rafId);
            window.removeEventListener("resize", resize);
            window.removeEventListener("pointermove", handlePointerMove);
            document.removeEventListener("visibilitychange", handleVisibility);
            reducedMotionQuery?.removeEventListener?.("change", handleMotionPref);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            className="login-3d-canvas"
            aria-hidden="true"
        />
    );
};

export default LoginScene3D;
