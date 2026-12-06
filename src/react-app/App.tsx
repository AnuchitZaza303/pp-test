import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import "./App.css";

interface SparkleItem {
	id: number;
	x: number;
	y: number;
	tx: string;
	ty: string;
	rot: string;
	icon: string;
	color: string;
}

interface RippleItem {
	id: number;
	x: number;
	y: number;
}

interface CanvasParticle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	radius: number;
	alpha: number;
	decay: number;
	color: string;
	kind: "node" | "trail" | "burst";
	pulsePhase?: number;
}

interface LaserStreak {
	x: number;
	y: number;
	vx: number;
	vy: number;
	len: number;
	alpha: number;
	color: string;
}

const TACTICAL_ICONS = [
	"bi-lightning-charge-fill",
	"bi-shield-shaded",
	"bi-fire",
	"bi-cpu-fill",
	"bi-trophy-fill",
	"bi-diamond-fill",
	"bi-hexagon-fill",
	"bi-rocket-takeoff-fill",
	"bi-crosshair2",
	"bi-gear-wide-connected",
];

const PALETTE_COLORS: string[][] = [
	["#2563eb", "#0ea5e9", "#38bdf8", "#cbd5e1", "#ffffff"], // Cobalt Steel
	["#dc2626", "#f97316", "#f59e0b", "#e2e8f0", "#ffffff"], // Crimson Ignition
	["#ca8a04", "#f59e0b", "#fde047", "#94a3b8", "#ffffff"], // Championship Gold
	["#059669", "#10b981", "#22d3ee", "#cbd5e1", "#ffffff"], // Tactical Night-Ops
];

const BRAND_WORDS = ["Anuchit", "Page"];

function App() {
	const [prismIndex, setPrismIndex] = useState(0);
	const [sparkles, setSparkles] = useState<SparkleItem[]>([]);
	const [ripples, setRipples] = useState<RippleItem[]>([]);
	const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
	const [cursorPos, setCursorPos] = useState({ x: "50%", y: "50%" });
	const [isKicking, setIsKicking] = useState(false);

	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const prismRef = useRef(0);
	const burstQueueRef = useRef<{ x: number; y: number; colors: string[] }[]>([]);
	const kickTimeoutRef = useRef<number | null>(null);

	useEffect(() => {
		prismRef.current = prismIndex;
	}, [prismIndex]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		let width = window.innerWidth;
		let height = window.innerHeight;
		let dpr = Math.min(window.devicePixelRatio || 1, 2);

		const resize = () => {
			width = window.innerWidth;
			height = window.innerHeight;
			dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.floor(width * dpr);
			canvas.height = Math.floor(height * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};
		resize();

		const nodes: CanvasParticle[] = Array.from({ length: 85 }, () => {
			const colors = PALETTE_COLORS[0];
			return {
				x: Math.random() * width,
				y: Math.random() * height,
				vx: (Math.random() - 0.5) * 0.38,
				vy: (Math.random() - 0.5) * 0.38,
				radius: 1 + Math.random() * 1.8,
				alpha: 0.35 + Math.random() * 0.55,
				decay: 0,
				color: colors[Math.floor(Math.random() * colors.length)],
				kind: "node",
				pulsePhase: Math.random() * Math.PI * 2,
			};
		});

		const dynamicParticles: CanvasParticle[] = [];
		const streaks: LaserStreak[] = [];

		const spawnStreak = () => {
			const colors = PALETTE_COLORS[prismRef.current];
			const fromLeft = Math.random() > 0.5;
			streaks.push({
				x: fromLeft ? -40 : width + 40,
				y: Math.random() * height * 0.75,
				vx: (fromLeft ? 1 : -1) * (10 + Math.random() * 10),
				vy: 2 + Math.random() * 4,
				len: 110 + Math.random() * 120,
				alpha: 1,
				color: colors[Math.floor(Math.random() * 3)],
			});
		};

		const onPointerMove = (ev: PointerEvent) => {
			const colors = PALETTE_COLORS[prismRef.current];
			for (let i = 0; i < 2; i++) {
				dynamicParticles.push({
					x: ev.clientX + (Math.random() - 0.5) * 8,
					y: ev.clientY + (Math.random() - 0.5) * 8,
					vx: (Math.random() - 0.5) * 1.8,
					vy: (Math.random() - 0.5) * 1.8,
					radius: 1.3 + Math.random() * 2.2,
					alpha: 0.9,
					decay: 0.03 + Math.random() * 0.02,
					color: colors[Math.floor(Math.random() * colors.length)],
					kind: "trail",
				});
			}
			if (dynamicParticles.length > 260) {
				dynamicParticles.splice(0, dynamicParticles.length - 260);
			}
		};

		window.addEventListener("resize", resize);
		window.addEventListener("pointermove", onPointerMove);

		const streakTimer = window.setInterval(() => {
			if (streaks.length < 4) spawnStreak();
		}, 1400);

		let frameId = 0;
		let tick = 0;

		const render = () => {
			tick += 0.035;
			ctx.clearRect(0, 0, width, height);

			while (burstQueueRef.current.length > 0) {
				const burst = burstQueueRef.current.shift()!;
				for (let i = 0; i < 52; i++) {
					const angle = (Math.PI * 2 * i) / 52 + (Math.random() - 0.5) * 0.2;
					const speed = 3 + Math.random() * 9.5;
					dynamicParticles.push({
						x: burst.x,
						y: burst.y,
						vx: Math.cos(angle) * speed,
						vy: Math.sin(angle) * speed,
						radius: 1.6 + Math.random() * 2.8,
						alpha: 1,
						decay: 0.018 + Math.random() * 0.014,
						color: burst.colors[Math.floor(Math.random() * burst.colors.length)],
						kind: "burst",
					});
				}
			}

			// Tactical Mesh Nodes & Connections
			const activePalette = PALETTE_COLORS[prismRef.current];
			for (let i = 0; i < nodes.length; i++) {
				const n = nodes[i];
				n.x += n.vx;
				n.y += n.vy;
				if (n.x < 0) n.x = width;
				if (n.x > width) n.x = 0;
				if (n.y < 0) n.y = height;
				if (n.y > height) n.y = 0;

				const pulse = 0.5 + 0.5 * Math.sin(tick * 2 + (n.pulsePhase ?? 0));
				ctx.globalAlpha = n.alpha * pulse;
				ctx.fillStyle = activePalette[i % 3];
				ctx.fillRect(n.x - n.radius / 2, n.y - n.radius / 2, n.radius * 1.4, n.radius * 1.4);

				for (let j = i + 1; j < nodes.length; j++) {
					const o = nodes[j];
					const dx = n.x - o.x;
					const dy = n.y - o.y;
					const distSq = dx * dx + dy * dy;
					if (distSq < 13500) {
						ctx.globalAlpha = (1 - distSq / 13500) * 0.2;
						ctx.strokeStyle = activePalette[1];
						ctx.lineWidth = 0.85;
						ctx.beginPath();
						ctx.moveTo(n.x, n.y);
						ctx.lineTo(o.x, o.y);
						ctx.stroke();
					}
				}
			}

			// High-speed Laser Streaks
			for (let i = streaks.length - 1; i >= 0; i--) {
				const s = streaks[i];
				s.x += s.vx;
				s.y += s.vy;
				s.alpha -= 0.014;
				if (s.alpha <= 0 || s.x < -260 || s.x > width + 260) {
					streaks.splice(i, 1);
					continue;
				}
				const tailX = s.x - s.vx * (s.len / 12);
				const tailY = s.y - s.vy * (s.len / 12);
				const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
				grad.addColorStop(0, "#ffffff");
				grad.addColorStop(0.25, s.color);
				grad.addColorStop(1, "transparent");

				ctx.globalAlpha = s.alpha;
				ctx.strokeStyle = grad;
				ctx.lineWidth = 2.6;
				ctx.beginPath();
				ctx.moveTo(s.x, s.y);
				ctx.lineTo(tailX, tailY);
				ctx.stroke();
			}

			// Explosive Sparks & Trail
			for (let i = dynamicParticles.length - 1; i >= 0; i--) {
				const p = dynamicParticles[i];
				p.x += p.vx;
				p.y += p.vy;
				if (p.kind === "burst") {
					p.vx *= 0.955;
					p.vy = p.vy * 0.955 + 0.07;
				}
				p.alpha -= p.decay;
				if (p.alpha <= 0) {
					dynamicParticles.splice(i, 1);
					continue;
				}
				ctx.globalAlpha = p.alpha;
				ctx.fillStyle = p.color;
				ctx.shadowBlur = 12;
				ctx.shadowColor = p.color;

				// Sharp diamond shard shape
				ctx.beginPath();
				ctx.moveTo(p.x, p.y - p.radius * 1.4);
				ctx.lineTo(p.x + p.radius * 1.4, p.y);
				ctx.lineTo(p.x, p.y + p.radius * 1.4);
				ctx.lineTo(p.x - p.radius * 1.4, p.y);
				ctx.closePath();
				ctx.fill();
			}
			ctx.shadowBlur = 0;
			ctx.globalAlpha = 1;

			frameId = window.requestAnimationFrame(render);
		};

		frameId = window.requestAnimationFrame(render);

		return () => {
			window.cancelAnimationFrame(frameId);
			window.clearInterval(streakTimer);
			window.removeEventListener("resize", resize);
			window.removeEventListener("pointermove", onPointerMove);
		};
	}, []);

	const handleStageMouseMove = (e: MouseEvent<HTMLDivElement>) => {
		const nx = e.clientX / window.innerWidth - 0.5;
		const ny = e.clientY / window.innerHeight - 0.5;
		setTilt({
			rx: Number((-ny * 14).toFixed(2)),
			ry: Number((nx * 16).toFixed(2)),
		});
		setCursorPos({ x: `${e.clientX}px`, y: `${e.clientY}px` });
	};

	const handleStageMouseLeave = () => {
		setTilt({ rx: 0, ry: 0 });
	};

	const handleStageClick = (e: MouseEvent<HTMLDivElement>) => {
		const originX = e.clientX;
		const originY = e.clientY;
		const now = Date.now();
		const nextPrism = (prismIndex + 1) % 4;
		const colors = PALETTE_COLORS[nextPrism];

		burstQueueRef.current.push({ x: originX, y: originY, colors });

		const batch: SparkleItem[] = Array.from({ length: 18 }, (_, idx) => {
			const angle = (Math.PI * 2 * idx) / 18 + Math.random() * 0.25;
			const dist = 90 + Math.random() * 160;
			return {
				id: now + idx + Math.random(),
				x: originX,
				y: originY,
				tx: `${Math.cos(angle) * dist}px`,
				ty: `${Math.sin(angle) * dist - 16}px`,
				rot: `${Math.round((Math.random() - 0.5) * 380)}deg`,
				icon: TACTICAL_ICONS[idx % TACTICAL_ICONS.length],
				color: colors[idx % colors.length],
			};
		});

		setSparkles((prev) => [...prev.slice(-36), ...batch]);
		setRipples((prev) => [...prev.slice(-8), { id: now + Math.random(), x: originX, y: originY }]);
		setPrismIndex(nextPrism);
		setIsKicking(true);
		if (kickTimeoutRef.current !== null) {
			window.clearTimeout(kickTimeoutRef.current);
		}
		kickTimeoutRef.current = window.setTimeout(() => {
			setIsKicking(false);
		}, 200);
	};

	let charCounter = 0;

	return (
		<main
			className="welcome-stage d-flex align-items-center justify-content-center"
			data-prism={prismIndex}
			onMouseMove={handleStageMouseMove}
			onMouseLeave={handleStageMouseLeave}
			onClick={handleStageClick}
			style={
				{
					"--mx": cursorPos.x,
					"--my": cursorPos.y,
				} as CSSProperties
			}
		>
			<canvas ref={canvasRef} className="fx-canvas" aria-hidden="true" />
			<div className="cursor-spotlight" aria-hidden="true" />

			<div className="horizon-grid-wrap" aria-hidden="true">
				<div className="horizon-grid" />
			</div>
			<div className="stage-orb stage-orb-1" aria-hidden="true" />
			<div className="stage-orb stage-orb-2" aria-hidden="true" />
			<div className="stage-orb stage-orb-3" aria-hidden="true" />
			<div className="radar-sweep" aria-hidden="true" />

			{/* 3D Turbine / Radar Orbital Rings */}
			<div className="gyro-rings" aria-hidden="true">
				<div className="orbit-ring orbit-ring-1">
					<i className="bi bi-crosshair2 orbit-sat" style={{ color: "var(--glow-2)" }} />
				</div>
				<div className="orbit-ring orbit-ring-2">
					<i className="bi bi-lightning-charge-fill orbit-sat" style={{ color: "var(--glow-3)" }} />
				</div>
				<div className="orbit-ring orbit-ring-3">
					<i className="bi bi-gear-wide-connected orbit-sat" style={{ color: "var(--glow-4)" }} />
				</div>
			</div>

			{/* Masculine Power / Tech Icons */}
			<i className="bi bi-shield-shaded ambient-icon ambient-icon-1" aria-hidden="true" />
			<i className="bi bi-cpu-fill ambient-icon ambient-icon-2" aria-hidden="true" />
			<i className="bi bi-speedometer2 ambient-icon ambient-icon-3" aria-hidden="true" />
			<i className="bi bi-trophy-fill ambient-icon ambient-icon-4" aria-hidden="true" />
			<i className="bi bi-terminal-fill ambient-icon ambient-icon-5" aria-hidden="true" />
			<i className="bi bi-fire ambient-icon ambient-icon-6" aria-hidden="true" />

			{/* Click Shards & Shockwaves */}
			<div className="sparkle-layer" aria-hidden="true">
				{sparkles.map((sp) => (
					<i
						key={sp.id}
						className={`bi ${sp.icon} sparkle-particle`}
						style={
							{
								left: `${sp.x}px`,
								top: `${sp.y}px`,
								color: sp.color,
								"--tx": sp.tx,
								"--ty": sp.ty,
								"--rot": sp.rot,
							} as CSSProperties
						}
					/>
				))}
				{ripples.map((rp) => (
					<div key={rp.id}>
						<span
							className="click-ripple"
							style={{ left: `${rp.x}px`, top: `${rp.y}px` }}
						/>
						<span
							className="click-ripple click-ripple-outer"
							style={{ left: `${rp.x}px`, top: `${rp.y}px` }}
						/>
					</div>
				))}
			</div>

			{/* Centered Tactical HUD Welcome Typography */}
			<div
				className="container text-center hud-frame"
				style={{
					transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${isKicking ? 1.06 : 1})`,
				}}
			>
				<span className="hud-corner hud-tl" aria-hidden="true" />
				<span className="hud-corner hud-tr" aria-hidden="true" />
				<span className="hud-corner hud-bl" aria-hidden="true" />
				<span className="hud-corner hud-br" aria-hidden="true" />

				<h1 className="m-0 d-flex flex-column align-items-center">
					<span className="welcome-prefix">
						<i className="bi bi-shield-shaded" style={{ color: "var(--glow-2)" }} aria-hidden="true" />
						<span className="prefix-shimmer">ยินดีต้อนรับสู่</span>
						<i className="bi bi-gear-wide-connected prefix-icon-gear" style={{ color: "var(--glow-3)" }} aria-hidden="true" />
					</span>

					<span className="brand-title d-flex flex-wrap justify-content-center gap-3 md:gap-4">
						{BRAND_WORDS.map((word) => (
							<span key={word} className="brand-word">
								{word.split("").map((ch) => {
									const idx = charCounter++;
									return (
										<span
											key={`${word}-${idx}`}
											className="brand-char"
											style={{ "--i": idx } as CSSProperties}
										>
											{ch}
										</span>
									);
								})}
							</span>
						))}
					</span>

					<span className="brand-reflection" aria-hidden="true">
						Anuchit Page
					</span>
				</h1>

				<div className="laser-bar" aria-hidden="true">
					<span className="laser-bolt" />
				</div>
			</div>
		</main>
	);
}

export default App;
