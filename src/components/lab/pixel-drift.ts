export const forms = ['ring', 'square', 'heart', 'flower', 'moon', 'star'] as const;
export type Form = (typeof forms)[number];
type Point = { x: number; y: number };
const tau = Math.PI * 2;
const size = 120;
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function depth(form: Form, x: number, y: number) {
	const radius = Math.hypot(x, y);
	const a = Math.atan2(x, -y);
	switch (form) {
		case 'ring': {
			return 16 - Math.abs(radius - 32);
		}
		case 'square': {
			const u = Math.abs(x) - 25,
				v = Math.abs(y) - 25;
			return 16 - Math.hypot(Math.max(0, u), Math.max(0, v)) - Math.min(0, Math.max(u, v));
		}
		case 'heart': {
			const u = Math.abs(x),
				v = y + 9;
			return v > u - 21 ? (56.355 - u - v) * 0.707 : 25 - Math.hypot(u - 21, v);
		}
		case 'flower': {
			const phase = a - (Math.round((a * 6) / tau) * tau) / 6;
			return 20 - Math.hypot(radius * Math.sin(phase), radius * Math.cos(phase) - 28);
		}
		case 'moon': {
			return Math.min(45 - Math.hypot(x - 3, y + 2), Math.hypot(x - 22, y + 18) - 36);
		}
		case 'star': {
			const angle = Math.abs(a - (Math.round((a * 5) / tau) * tau) / 5);
			return 52 - radius * (Math.cos(angle) + 1.92 * Math.sin(angle));
		}
	}
}

// A single density budget keeps every pixel paired, including on interrupted moves.
export function printForm(form: Form, seed = 12_345, count = 2280) {
	const cells = [];
	for (let row = 0; row < size; row++) {
		for (let col = 0; col < size; col++) {
			const x = col - size / 2 + 0.5,
				y = row - size / 2 + 0.5;
			const z = depth(form, x, y);
			if (z < 0) continue;
			const noise = Math.sin(x * 12.9898 + y * 78.233 + seed * 0.17) * 43_758.5453;
			const grain = noise - Math.floor(noise);
			const slope = depth(form, x + 1, y + 1) - depth(form, x - 1, y - 1);
			const light = 0.31 * Math.tanh(slope * 0.5) * (1 - Math.min(z / 28, 0.95)) - 0.0015 * (x + y);
			const threshold = bayer[(row % 4) * 4 + (col % 4)] / 16;
			const score = light - threshold + grain * 0.13 + (z < 1.15 ? 0.52 : 0);
			const angle = (Math.atan2(x, -y) + tau) % tau;
			cells.push({ x, y, score, order: Math.floor(angle * 42) * 100 + Math.hypot(x, y) });
		}
	}
	return cells
		.toSorted((a, b) => b.score - a.score)
		.slice(0, count)
		.toSorted((a, b) => a.order - b.order);
}

export function createDrift(seed = 12_345, count = 2280) {
	const cache = new Map<Form, ReturnType<typeof printForm>>();
	function get(form: Form) {
		let cells = cache.get(form);
		if (!cells) {
			cells = printForm(form, seed, count);
			cache.set(form, cells);
		}
		return cells;
	}
	const dots = get('ring').map(({ x, y }, i) => ({
		x,
		y,
		fromX: x,
		fromY: y,
		dx: 0,
		dy: 0,
		vx: 0,
		vy: 0,
		delay: (0.38 * i) / count + 0.065 * (0.5 + 0.5 * Math.sin(i * 873.54 + seed)),
		curl: Math.sin(i * 56.31 + seed) * 0.22,
	}));
	let target = get('ring');
	let start = -Infinity,
		last = 0;
	function move(form: Form, now: number) {
		target = get(form);
		start = now;
		for (const p of dots) {
			p.fromX = p.x;
			p.fromY = p.y;
		}
	}
	function draw(
		ctx: CanvasRenderingContext2D,
		now: number,
		pointer: Point | undefined,
		isInstant = false,
		duration = 1240,
		bend = 0.37,
		reach = 14,
	) {
		const elapsed = isInstant ? 1 : (now - start) / duration;
		const dt = Math.min(0.032, Math.max(0, (now - last) / 1000));
		last = now;
		const scale = ctx.canvas.width / size;
		const edge = Math.max(1, Math.round(scale * 0.84));
		const friction = Math.exp(-dt * 17);
		let isMoving = elapsed < 1;
		ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		for (const [i, p] of dots.entries()) {
			const end = target[i];
			const u = Math.min(1, Math.max(0, (elapsed - p.delay) / 0.55));
			const ease = u * u * (3 - 2 * u);
			const arch = 4 * ease * (1 - ease) * (bend + p.curl);
			const ax = end.x - p.fromX,
				ay = end.y - p.fromY;
			p.x = p.fromX + ax * ease - ay * arch;
			p.y = p.fromY + ay * ease + ax * arch;
			let tx = 0,
				ty = 0;
			if (pointer && !isInstant) {
				const dx = p.x - pointer.x,
					dy = p.y - pointer.y;
				const r = Math.hypot(dx, dy);
				if (r < reach) {
					const push = ((reach - r) * (0.86 - (0.27 * r) / reach)) / Math.max(r, 0.001);
					tx = dx * push;
					ty = dy * push;
				}
			}
			p.vx = (p.vx + (tx - p.dx) * dt * 430) * friction;
			p.vy = (p.vy + (ty - p.dy) * dt * 430) * friction;
			p.dx += dt * p.vx;
			p.dy += dt * p.vy;
			if (
				!isInstant &&
				Math.abs(p.dx - tx) + Math.abs(p.dy - ty) + Math.abs(p.vx) + Math.abs(p.vy) > 0.018
			)
				isMoving = true;
			else {
				p.dx = tx;
				p.dy = ty;
				p.vx = p.vy = 0;
			}
			ctx.fillRect(
				Math.round((60 + p.x + p.dx) * scale - edge / 2),
				Math.round((60 + p.y + p.dy) * scale - edge / 2),
				edge,
				edge,
			);
		}
		return isMoving;
	}
	return { move, draw };
}
