<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { type Lang, useTranslations } from '../../i18n';
	import { createDrift, type Form, forms } from './pixel-drift';

	let { locale, autoplay = false }: { locale: Lang; autoplay?: boolean } = $props();
	const t = $derived(useTranslations(locale));
	const icons: Record<Form, string> = {
		ring: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
		square: 'M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4Z',
		heart: 'M12 21 3.5 12.5C-2 6.5 6 0 12 6c6-6 14 1 8.5 6.5Z',
		flower:
			'M8.6 6a3.4 3.4 0 0 1 6.8 0A3.5 3.5 0 0 1 19 12a3.5 3.5 0 0 1-3.6 6 3.4 3.4 0 0 1-6.8 0A3.5 3.5 0 0 1 5 12a3.5 3.5 0 0 1 3.6-6ZM14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
		moon: 'M21 14A9.5 9.5 0 1 1 10 3a8 8 0 0 0 11 11Z',
		star: 'M12 2l3 6.5 7 .9-5.1 4.9 1.3 7-6.2-3.4-6.2 3.4 1.3-7L2 9.4l7-.9Z',
	};
	let canvas: HTMLCanvasElement;
	let active = $state<Form>('ring');
	let engine: ReturnType<typeof createDrift>;
	let pointer: { x: number; y: number } | undefined;
	let frame = 0;
	let schedule = () => {};
	function choose(form: Form) {
		if (form === active || !engine) return;
		engine.move(form, performance.now());
		active = form;
		schedule();
	}
	function aim(event: PointerEvent) {
		if (autoplay || prefersReducedMotion.current) return;
		const bounds = canvas.getBoundingClientRect();
		pointer = {
			x: ((event.clientX - bounds.left) * 120) / bounds.width - 60,
			y: ((event.clientY - bounds.top) * 120) / bounds.height - 60,
		};
		schedule();
	}
	function leave() {
		pointer = undefined;
		schedule();
	}
	onMount(() => {
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		engine = createDrift();
		const events = new AbortController();
		const { signal } = events;
		if (!autoplay) {
			canvas.addEventListener('pointermove', aim, { signal });
			canvas.addEventListener('pointerdown', aim, { signal });
			canvas.addEventListener('pointerleave', leave, { signal });
			canvas.addEventListener('pointercancel', leave, { signal });
			canvas.addEventListener(
				'pointerup',
				(event) => {
					if (event.pointerType !== 'mouse') leave();
				},
				{ signal },
			);
		}
		const paint = (now: number) => {
			frame = 0;
			if (engine.draw(ctx, now, pointer, prefersReducedMotion.current)) schedule();
		};
		schedule = () => {
			if (!frame) frame = requestAnimationFrame(paint);
		};
		const refresh = () => {
			const side = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio, 2));
			canvas.width = canvas.height = side;
			ctx.fillStyle = getComputedStyle(canvas).color;
			schedule();
		};
		const resize = new ResizeObserver(refresh);
		resize.observe(canvas);
		const theme = new MutationObserver(refresh);
		theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		refresh();
		const timer = autoplay
			? setInterval(() => choose(forms[(forms.indexOf(active) + 1) % forms.length]), 2200)
			: undefined;
		return () => {
			events.abort();
			resize.disconnect();
			theme.disconnect();
			clearInterval(timer);
			cancelAnimationFrame(frame);
		};
	});
</script>

<div class="drift" class:autoplay>
	<canvas bind:this={canvas} width="480" height="480" aria-label={t(`lab.drift.${active}`)}
	></canvas>
	{#if !autoplay}
		<div
			role="group"
			aria-label={t('lab.drift.shapes')}
			class="shapes"
			style:--index={forms.indexOf(active)}
		>
			{#each forms as form (form)}
				<button
					type="button"
					aria-label={t(`lab.drift.${form}`)}
					title={t(`lab.drift.${form}`)}
					aria-pressed={form === active}
					onclick={() => choose(form)}
				>
					<svg
						aria-hidden="true"
						width="20"
						height="20"
						viewBox="0 0 24 24"
						stroke="currentColor"
						fill="none"
						stroke-width="1.75"
						stroke-linejoin="round"><path d={icons[form]} /></svg
					>
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.shapes {
		--unit: clamp(36px, 11vw, 44px);
		display: flex;
		position: relative;
		isolation: isolate;
		background: var(--surface, #302e2e);
		border-radius: 16px;
		padding: 4px;
	}
	.shapes::before {
		content: '';
		position: absolute;
		left: 4px;
		top: 4px;
		width: var(--unit);
		height: var(--unit);
		border-radius: 12px;
		background: color-mix(in srgb, var(--fg) 10%, transparent);
		transform: translateX(calc(100% * var(--index)));
		transition: transform 245ms cubic-bezier(0.2, 0.8, 0.25, 1);
		z-index: -1;
	}
	button {
		display: grid;
		place-items: center;
		width: var(--unit);
		height: var(--unit);
		color: var(--muted);
		border-radius: 12px;
		transition: color 160ms;
		touch-action: manipulation;
	}
	button:hover,
	button[aria-pressed='true'] {
		color: var(--fg);
	}
	button:focus-visible {
		outline: 2px solid currentColor;
		outline-offset: -2px;
	}
	@media (prefers-reduced-motion: reduce) {
		button,
		.shapes::before {
			transition: none;
		}
	}

	.drift {
		display: grid;
		justify-items: center;
		gap: 1.5rem;
		--demo-label: var(--muted);
	}
	canvas {
		width: min(100%, 24rem, 48svh);
		height: auto;
		aspect-ratio: 1;
		touch-action: none;
		user-select: none;
		color: var(--fg);
	}
	.autoplay {
		width: 100%;
		gap: 0;
	}
	.autoplay canvas {
		width: 88%;
	}
</style>
