<template>
	<div class="startup-loading-screen" role="status" aria-live="polite">
		<div class="startup-loading-content">
			<img class="startup-logo" :src="logoSrc" alt="芯烛天巡" draggable="false" />

			<div class="startup-progress-wrap">
				<div class="startup-progress-track">
					<div class="startup-progress-fill" :style="{ width: `${safeProgress}%` }"></div>
				</div>
				<div class="startup-progress-text">正在启动 {{ safeProgress }}%</div>
			</div>
		</div>
	</div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import logoSrc from '../../assets/logo.png';

const emit = defineEmits(['finished']);

const MIN_LOADING_DURATION_MS = 3000;
const MAX_LOADING_DURATION_MS = 4000;
const HOLD_PROGRESS = 80;
const TO_HOLD_RATIO = 0.72;
const HOLD_RATIO = 0.10;
const HOLD_MIN_MS = 220;
const RELEASE_DURATION_MS = 520;
const progress = ref(0);
const startupReady = ref(false);
let rafId = 0;
let finishedEmitted = false;
let phase = 'to80';
let phaseStartAt = 0;

const randomDuration = (min, max) => {
	const safeMin = Math.min(min, max);
	const safeMax = Math.max(min, max);
	return Math.floor(safeMin + Math.random() * (safeMax - safeMin + 1));
};

const TOTAL_DURATION_MS = randomDuration(MIN_LOADING_DURATION_MS, MAX_LOADING_DURATION_MS);
const TO_HOLD_DURATION_MS = Math.round(TOTAL_DURATION_MS * TO_HOLD_RATIO);
const HOLD_DURATION_MS = Math.max(HOLD_MIN_MS, Math.round(TOTAL_DURATION_MS * HOLD_RATIO));
const FINAL_DURATION_MS = Math.max(360, TOTAL_DURATION_MS - TO_HOLD_DURATION_MS - HOLD_DURATION_MS);

const easeOutQuad = (t) => 1 - ((1 - t) * (1 - t));
const easeInOutCubic = (t) => (t < 0.5
	? (4 * t * t * t)
	: (1 - ((-2 * t + 2) ** 3) / 2));

const maybeFinish = () => {
	if (finishedEmitted || progress.value < 100) {
		return;
	}
	finishedEmitted = true;
	emit('finished');
};

const onStartupReady = () => {
	startupReady.value = true;
};

const startProgress = () => {
	const startAt = performance.now();
	phase = 'to80';
	phaseStartAt = startAt;

	const tick = (now) => {
		if (phase === 'to80') {
			const ratio = Math.min((now - phaseStartAt) / TO_HOLD_DURATION_MS, 1);
			progress.value = Math.round(easeOutQuad(ratio) * HOLD_PROGRESS);
			if (ratio >= 1) {
				progress.value = HOLD_PROGRESS;
				phase = 'hold';
				phaseStartAt = now;
			}
		} else if (phase === 'hold') {
			progress.value = HOLD_PROGRESS;
			const heldEnough = (now - phaseStartAt) >= HOLD_DURATION_MS;
			if (heldEnough) {
				if (startupReady.value) {
					phase = 'to100';
					phaseStartAt = now;
				} else {
					phase = 'wait-ready';
					phaseStartAt = now;
				}
			}
		} else if (phase === 'wait-ready') {
			progress.value = HOLD_PROGRESS;
			if (startupReady.value) {
				phase = 'to100-late';
				phaseStartAt = now;
			}
		} else if (phase === 'to100') {
			const ratio = Math.min((now - phaseStartAt) / FINAL_DURATION_MS, 1);
			progress.value = Math.round(HOLD_PROGRESS + easeInOutCubic(ratio) * (100 - HOLD_PROGRESS));
			if (ratio >= 1) {
				progress.value = 100;
				phase = 'done';
				rafId = 0;
				maybeFinish();
				return;
			}
		} else if (phase === 'to100-late') {
			const ratio = Math.min((now - phaseStartAt) / RELEASE_DURATION_MS, 1);
			progress.value = Math.round(HOLD_PROGRESS + easeInOutCubic(ratio) * (100 - HOLD_PROGRESS));
			if (ratio >= 1) {
				progress.value = 100;
				phase = 'done';
				rafId = 0;
				maybeFinish();
				return;
			}
		}

		if (phase !== 'done') {
			rafId = window.requestAnimationFrame(tick);
		} else {
			rafId = 0;
		}
	};

	rafId = window.requestAnimationFrame(tick);
};

const safeProgress = computed(() => {
	const value = Number(progress.value);
	if (!Number.isFinite(value)) {
		return 0;
	}
	return Math.max(0, Math.min(100, Math.round(value)));
});

onMounted(() => {
	window.addEventListener('uran-startup-ready', onStartupReady);
	if (window.__URAN_STARTUP_READY__ === true) {
		startupReady.value = true;
	}
	startProgress();
});

onUnmounted(() => {
	window.removeEventListener('uran-startup-ready', onStartupReady);
	if (rafId) {
		window.cancelAnimationFrame(rafId);
		rafId = 0;
	}
});
</script>

<style scoped>
.startup-loading-screen {
	position: fixed;
	inset: 0;
	z-index: 99999;
	display: flex;
	align-items: center;
	justify-content: center;
	background: #ffffff;
}

.startup-loading-content {
	width: min(980px, 92vw);
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 30px;
}

.startup-logo {
	width: min(860px, 86vw);
	max-height: 58vh;
	object-fit: contain;
	user-select: none;
}

.startup-progress-wrap {
	width: min(620px, 82vw);
}

.startup-progress-track {
	width: 100%;
	height: 16px;
	border-radius: 999px;
	background: #e6edf4;
	overflow: hidden;
	box-shadow: inset 0 1px 2px rgba(31, 52, 84, 0.18);
}

.startup-progress-fill {
	height: 100%;
	width: 0;
	border-radius: 999px;
	background: linear-gradient(90deg, #4f8ed2 0%, #7b65e3 100%);
	transition: width 0.08s linear;
}

.startup-progress-text {
	margin-top: 10px;
	text-align: center;
	color: #506882;
	font-size: 14px;
	font-weight: 600;
}

@media (max-width: 720px) {
	.startup-loading-content {
		gap: 22px;
	}

	.startup-logo {
		width: min(700px, 90vw);
	}

	.startup-progress-track {
		height: 14px;
	}

	.startup-progress-text {
		font-size: 13px;
	}
}
</style>
