<template>
  <div class="app-container">
    <Loading v-if="showStartupLoading" @finished="handleStartupLoadingFinished" />
    <template v-else>
    <!-- 顶部状态栏-->
    <div class="system-status-bar">
      <div class="left-status">
        <span class="app-title">OIVS Terminal</span>
        <span class="mode-badge">{{ connectionMode }}</span>
      </div>
      <div class="right-status">
        <span class="status-indicator">
        </span>
        <span v-if="lastError" class="error-chip" :title="lastError">通信异常</span>
        <span class="time">{{ currentTime }}</span>
      </div>
    </div>

    <div class="main-layout" :class="{ 'full-screen': $route.meta.hideNav }">
      <!-- 侧边导航栏 -->
      <nav class="side-nav" v-if="!$route.meta.hideNav">
        <router-link to="/" class="nav-item" active-class="active" title="概览">
          <i class="ri-dashboard-line icon"></i>
          <span class="label">概览</span>
        </router-link>
        <router-link to="/devices" class="nav-item" active-class="active" title="设备列表">
          <i class="ri-cpu-line icon"></i>
          <span class="label">设备</span>
        </router-link>
        <button class="nav-item nav-link-btn" :class="{ active: isControlActive }" @click="openControlEntry" title="控制">
          <i class="ri-settings-2-line icon"></i>
          <span class="label">控制</span>
        </button>
        <router-link to="/planning" class="nav-item" active-class="active" title="规划">
          <i class="ri-task-line icon"></i>
          <span class="label">规划</span>
        </router-link>
        <router-link to="/binding" class="nav-item" active-class="active" title="激活绑定">
          <i class="ri-shield-keyhole-line icon"></i>
          <span class="label">绑定</span>
        </router-link>
        
        <div class="nav-spacer"></div>

        <button class="nav-item nav-setting" @click="openButtonSettings" title="按键设置">
          <i class="ri-gamepad-line icon"></i>
          <span class="label">按键</span>
        </button>
      </nav>

      <!-- 主内容区 -->
      <main class="content">
        <router-view />
      </main>
    </div>

    <div v-if="showButtonSettings" class="mapping-modal-mask">
      <div class="mapping-modal" :class="{ 'learn-mode': uartMappingLearnMode }">
        <div class="mapping-header">
          <div>
            <h3>按键和手柄设置</h3>
            <p>按下实体按键后，将触发下面配置的动作。</p>
          </div>
          <button class="close-btn" @click="closeButtonSettings">关闭</button>
        </div>

        <div class="mapping-toolbar">
          <div class="toolbar-group">
            <button class="toolbar-btn" :class="{ 'is-active': uartMappingLearnMode }" @click="toggleMappingLearnMode">
              {{ uartMappingLearnMode ? '按键点亮模式: 开' : '按键点亮模式: 关' }}
            </button>
            <button class="toolbar-btn" :disabled="resettingAllDefaults" @click="resetAllButtonSettings">
              {{ resettingAllDefaults ? '恢复中...' : '全部恢复默认' }}
            </button>
          </div>
          <div class="toolbar-group">
            <button class="toolbar-btn" @click="refreshMapping">刷新</button>
            <button class="toolbar-btn toolbar-btn-save" :disabled="savingSettings" @click="saveAllSettings">
              {{ savingSettings ? '保存中...' : '保存设置' }}
            </button>
            <span v-if="settingsSaveState === 'success'" class="toolbar-save-state is-success">已保存</span>
            <span v-else-if="settingsSaveState === 'error'" class="toolbar-save-state is-error">保存失败</span>
          </div>
        </div>

        <div class="mapping-scroll-body">
          <section class="settings-panel" :class="{ 'is-learn-mode': uartMappingLearnMode }">
            <div class="settings-heading-row">
              <div class="settings-heading">按键映射</div>
              <button class="toolbar-btn toolbar-btn-sm" :disabled="resettingAllDefaults || resettingMappingDefaults" @click="resetMapping">
                {{ resettingMappingDefaults ? '恢复中...' : '恢复本区默认' }}
              </button>
            </div>
            <div class="mapping-grid">
              <div
                class="mapping-row"
                :class="getRowClass(keyName)"
                v-for="keyName in mappingKeys"
                :key="keyName"
                tabindex="0"
                :data-map-key="keyName"
                @click="onMappingRowClick(keyName)"
              >
                <span class="key-name" :class="getKeyNameClass(keyName)">{{ keyName }}</span>
                <select
                  class="action-select"
                  :value="buttonMapping[keyName] || 'NONE'"
                  :disabled="uartMappingLearnMode"
                  @focus="onMappingRowFocus(keyName)"
                  @change="updateButtonMapping(keyName, $event.target.value)"
                >
                  <option v-for="action in availableActions" :key="action.id" :value="action.id">
                    {{ action.label }}
                  </option>
                </select>
              </div>
            </div>

            <div class="joystick-panel">
              <div class="settings-heading-row">
                <div class="settings-heading">手柄设置</div>
                <button class="toolbar-btn toolbar-btn-sm" :disabled="resettingAllDefaults || resettingJoystickDefaults" @click="resetJoystickDefaults">
                  {{ resettingJoystickDefaults ? '恢复中...' : '恢复本区默认' }}
                </button>
              </div>
              <div class="joystick-panel-desc">可通过按键映射选择“控制-手柄归中”，或点击下面按钮立即把手柄状态重置为 0。</div>
              <div class="joystick-panel-actions">
                <button class="toolbar-btn" :disabled="!canOperate" @click="manualResetSticks">手柄复位 (归中到 0)</button>
              </div>

              <div class="curve-controls">
                <label class="curve-field">
                  <span>中心死区</span>
                  <input
                    class="curve-range"
                    type="range"
                    min="0"
                    max="0.3"
                    step="0.01"
                    :value="uartStickSettings.centerDeadzone"
                    @input="updateStickCenterDeadzone($event.target.value)"
                  >
                  <strong>{{ formatDeadzonePercent(uartStickSettings.centerDeadzone) }}</strong>
                </label>
              </div>

              <div class="axis-mapping-card">
                <div class="section-card-header">
                  <div class="curve-preview-title">遥感轴映射</div>
                  <button class="toolbar-btn toolbar-btn-sm" :disabled="resettingAllDefaults || resettingJoystickDefaults" @click="resetStickSettings">恢复轴映射默认</button>
                </div>
                <div class="axis-mapping-grid">
                  <div class="axis-mapping-row" v-for="item in stickSourceAxisItems" :key="item.key">
                    <span class="axis-source-label">{{ item.label }}</span>
                    <select
                      class="action-select axis-target-select"
                      :value="getStickAxisTarget(item.key)"
                      @change="updateStickAxisTarget(item.key, $event.target.value)"
                    >
                      <option v-for="target in stickTargetAxisOptions" :key="target.value" :value="target.value">
                        {{ target.label }}
                      </option>
                    </select>
                    <label class="axis-invert-toggle">
                      <input
                        type="checkbox"
                        :checked="isStickAxisInverted(item.key)"
                        @change="updateStickAxisInvert(item.key, $event.target.checked)"
                      >
                      反向
                    </label>
                  </div>
                </div>
              </div>

              <div class="curve-card-header">
                <div class="section-card-header">
                  <div>
                    <div class="curve-title">遥感自定义曲线</div>
                    <div class="curve-meta">当前模式: {{ curveModeLabel }}</div>
                  </div>
                  <button class="toolbar-btn toolbar-btn-sm" :disabled="resettingAllDefaults || resettingJoystickDefaults" @click="resetStickCurve">恢复曲线默认</button>
                </div>
              </div>

              <div class="curve-controls">
                <label class="curve-field">
                  <span>曲线模式</span>
                  <select class="action-select" :value="uartStickCurve.mode" @change="updateStickCurveMode($event.target.value)">
                    <option v-for="mode in curveModes" :key="mode.value" :value="mode.value">{{ mode.label }}</option>
                  </select>
                </label>

                <label class="curve-field">
                  <span>指数</span>
                  <input
                    class="curve-range"
                    type="range"
                    min="0.2"
                    max="4"
                    step="0.1"
                    :value="uartStickCurve.exponent"
                    @input="updateStickCurveNumber('exponent', $event.target.value)"
                  >
                  <strong>{{ formatCurveNumber(uartStickCurve.exponent) }}</strong>
                </label>
              </div>

              <div class="curve-preview">
                <div class="curve-preview-title">曲线预览 (X: 输入, Y: 输出)</div>
                <svg class="curve-canvas" :viewBox="curveChart.viewBox" preserveAspectRatio="none">
                  <line :x1="curveChart.pad" :y1="curveChart.midY" :x2="curveChart.maxX" :y2="curveChart.midY" class="curve-axis" />
                  <line :x1="curveChart.midX" :y1="curveChart.pad" :x2="curveChart.midX" :y2="curveChart.maxY" class="curve-axis" />
                  <path :d="curveChart.referencePath" class="curve-reference" />
                  <path :d="curveChart.path" class="curve-line" />
                </svg>
                <div class="curve-legend">
                  <span>输入 -1</span>
                  <span>0</span>
                  <span>输入 1</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>

    <transition name="vk-slide">
      <div v-if="virtualKeyboardVisible" class="vk-shell" @click.self="toggleVirtualKeyboard">
        <div class="vk-panel" role="dialog" aria-label="虚拟键盘">

          <div class="vk-body">
            <div class="vk-row" v-for="(row, rowIndex) in virtualKeyboardRows" :key="`vk-row-${rowIndex}`">
              <button
                v-for="key in row"
                :key="key.id"
                class="vk-key"
                :class="key.className"
                @mousedown.prevent
                @click="handleVirtualKeyboardKey(key)"
              >
                {{ key.label }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <transition name="control-tip-fade">
      <div v-if="controlEntryTip.visible" class="control-entry-tip" role="status" aria-live="polite">
        <div class="tip-icon">!</div>
        <div class="tip-body">
          <div class="tip-title">请选择控制设备</div>
          <div class="tip-text">请先在设备页选中设备，再进入控制界面。</div>
        </div>
        <button class="tip-close" @click="hideControlEntryTip" aria-label="关闭提示">x</button>
      </div>
    </transition>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { useUranStore } from './stores/uran';
import Loading from './views/Loading.vue';


const connectionMode = ref('Cloud');
const currentTime = ref('');
let timer = null;
const showStartupLoading = ref(true);
const router = useRouter();
const route = useRoute();
let controlEntryTipTimer = null;
let fullscreenSwitching = false;
let restartingApp = false;
const APP_ACTION_COOLDOWN_MS = Object.freeze({
  APP_FULLSCREEN_TOGGLE: 450,
  APP_RESTART: 1500,
});
const lastAppActionAt = new Map();

const handleStartupLoadingFinished = () => {
  showStartupLoading.value = false;
};

const signalStartupReady = () => {
  if (window.__URAN_STARTUP_READY__ === true) {
    return;
  }
  window.__URAN_STARTUP_READY__ = true;
  window.dispatchEvent(new Event('uran-startup-ready'));
};

const uranStore = useUranStore();
// 从 Pinia Store 响应式获取连接状态
const {
  lastError,
  lastUartButtonAction,
  canOperate,
  uartMappingLearnMode,
  uartStickCurve,
  uartStickSettings,
} = storeToRefs(uranStore);
const isControlActive = computed(() => route.path === '/control');
const controlEntryTip = ref({ visible: false });
const virtualKeyboardVisible = ref(false);
let virtualKeyboardTargetEl = null;

watch(
  () => uranStore.initialized,
  (ready) => {
    if (ready) {
      signalStartupReady();
    }
  },
  { immediate: true },
);

const virtualKeyboardRows = [
  [
    { id: 'vk-1', label: '1', text: '1' },
    { id: 'vk-2', label: '2', text: '2' },
    { id: 'vk-3', label: '3', text: '3' },
    { id: 'vk-4', label: '4', text: '4' },
    { id: 'vk-5', label: '5', text: '5' },
    { id: 'vk-6', label: '6', text: '6' },
    { id: 'vk-7', label: '7', text: '7' },
    { id: 'vk-8', label: '8', text: '8' },
    { id: 'vk-9', label: '9', text: '9' },
    { id: 'vk-0', label: '0', text: '0' },
    { id: 'vk-backspace', label: '退格', action: 'backspace', className: 'is-wide' },
  ],
  [
    { id: 'vk-q', label: 'Q', text: 'q' },
    { id: 'vk-w', label: 'W', text: 'w' },
    { id: 'vk-e', label: 'E', text: 'e' },
    { id: 'vk-r', label: 'R', text: 'r' },
    { id: 'vk-t', label: 'T', text: 't' },
    { id: 'vk-y', label: 'Y', text: 'y' },
    { id: 'vk-u', label: 'U', text: 'u' },
    { id: 'vk-i', label: 'I', text: 'i' },
    { id: 'vk-o', label: 'O', text: 'o' },
    { id: 'vk-p', label: 'P', text: 'p' },
  ],
  [
    { id: 'vk-a', label: 'A', text: 'a' },
    { id: 'vk-s', label: 'S', text: 's' },
    { id: 'vk-d', label: 'D', text: 'd' },
    { id: 'vk-f', label: 'F', text: 'f' },
    { id: 'vk-g', label: 'G', text: 'g' },
    { id: 'vk-h', label: 'H', text: 'h' },
    { id: 'vk-j', label: 'J', text: 'j' },
    { id: 'vk-k', label: 'K', text: 'k' },
    { id: 'vk-l', label: 'L', text: 'l' },
    { id: 'vk-enter', label: '回车', text: '\n', className: 'is-wide' },
  ],
  [
    { id: 'vk-z', label: 'Z', text: 'z' },
    { id: 'vk-x', label: 'X', text: 'x' },
    { id: 'vk-c', label: 'C', text: 'c' },
    { id: 'vk-v', label: 'V', text: 'v' },
    { id: 'vk-b', label: 'B', text: 'b' },
    { id: 'vk-n', label: 'N', text: 'n' },
    { id: 'vk-m', label: 'M', text: 'm' },
    { id: 'vk-space', label: '空格', text: ' ', className: 'is-space' },
  ],
];

const stickSourceAxisItems = [
  { key: 'leftX', label: '左摇杆 X' },
  { key: 'leftY', label: '左摇杆 Y' },
  { key: 'rightX', label: '右摇杆 X' },
  { key: 'rightY', label: '右摇杆 Y' },
];

const stickTargetAxisOptions = [
  { value: 'none', label: '禁用' },
  { value: 'linearVelX', label: '前后 (linearVelX)' },
  { value: 'linearVelY', label: '横移 (linearVelY)' },
  { value: 'linearVelZ', label: '升降 (linearVelZ)' },
  { value: 'angularVelZ', label: '转向 (angularVelZ)' },
];

const UART_FOCUSABLE_SELECTOR = [
  '.mapping-modal button',
  '.mapping-modal select',
  '.mapping-modal input',
  '.mapping-modal .mapping-row',
  '.vk-panel button',
  '.side-nav .nav-item',
  '.content button',
  '.content select',
  '.content input',
  '.content textarea',
  '.content a',
  '.content .device-item',
  '.content .filter-item',
  '.content .map-layer-toggle',
  '.content [tabindex="0"]',
].join(', ');

const UART_HIGHLIGHT_CONTAINER_SELECTOR = '.device-item, .task-card, .card, .mapping-row, .filter-item, .nav-item, .map-layer-toggle, .vk-key';
let uartHighlightedEl = null;
let uartFocusTargetEl = null;

const isEditableElement = (el) => {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement) {
    return !el.disabled && !el.readOnly;
  }
  if (el instanceof HTMLInputElement) {
    if (el.disabled || el.readOnly) return false;
    const type = String(el.type || 'text').toLowerCase();
    const nonTextTypes = new Set(['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit']);
    return !nonTextTypes.has(type);
  }
  return el.isContentEditable;
};

const rememberVirtualKeyboardTarget = (el) => {
  if (isEditableElement(el)) {
    virtualKeyboardTargetEl = el;
  }
};

const onFocusIn = (event) => {
  const target = event?.target;
  rememberVirtualKeyboardTarget(target);
  if (uartMappingLearnMode.value) return;
  markUartHighlight(target);
};

const showButtonSettings = ref(false);
const buttonMapping = ref({});
const mappingKeys = ref([]);
const availableActions = ref([]);
const selectedMappingKey = ref('');
const resettingAllDefaults = ref(false);
const resettingMappingDefaults = ref(false);
const resettingJoystickDefaults = ref(false);
const savingSettings = ref(false);
const settingsSaveState = ref('idle');
let settingsSaveStateTimer = null;
const curveModes = [
  { value: 'linear', label: '线性' },
  { value: 'expo', label: '指数' },
  { value: 's_curve', label: 'S 曲线' },
];

const curveModeLabel = computed(() => {
  const mode = curveModes.find((item) => item.value === uartStickCurve.value.mode);
  return mode?.label || '指数';
});

const curveChart = computed(() => {
  const width = 560;
  const height = 260;
  const pad = 20;
  const maxX = width - pad;
  const maxY = height - pad;
  const spanX = maxX - pad;
  const spanY = maxY - pad;
  const midX = pad + spanX / 2;
  const midY = pad + spanY / 2;

  const toX = (input) => pad + ((input + 1) / 2) * spanX;
  const toY = (output) => maxY - ((output + 1) / 2) * spanY;

  const sampleCount = 96;
  const points = [];
  for (let i = 0; i <= sampleCount; i += 1) {
    const input = -1 + (2 * i) / sampleCount;
    const output = uranStore.previewUartStickCurve(input);
    points.push(`${toX(input).toFixed(2)},${toY(output).toFixed(2)}`);
  }

  const path = `M ${points.join(' L ')}`;
  const referencePath = `M ${toX(-1).toFixed(2)},${toY(-1).toFixed(2)} L ${toX(1).toFixed(2)},${toY(1).toFixed(2)}`;

  return {
    viewBox: `0 0 ${width} ${height}`,
    pad,
    midX,
    midY,
    maxX,
    maxY,
    path,
    referencePath,
  };
});

const formatCurveNumber = (value) => Number(value || 0).toFixed(2);
const formatDeadzonePercent = (value) => `${(Number(value || 0) * 100).toFixed(0)}%`;

const updateStickCurveMode = (mode) => {
  uranStore.setUartStickCurveConfig({ mode: String(mode || 'expo') });
};

const updateStickCurveNumber = (field, value) => {
  uranStore.setUartStickCurveConfig({ [field]: Number(value) });
};

const resetStickCurve = () => {
  uranStore.resetUartStickCurveConfig();
};

const updateStickCenterDeadzone = (value) => {
  uranStore.setUartStickCenterDeadzone(Number(value));
};

const getStickAxisTarget = (sourceAxis) => {
  return uartStickSettings.value?.axisMapping?.[sourceAxis]?.targetAxis || 'none';
};

const isStickAxisInverted = (sourceAxis) => {
  return Boolean(uartStickSettings.value?.axisMapping?.[sourceAxis]?.invert);
};

const updateStickAxisTarget = (sourceAxis, targetAxis) => {
  uranStore.setUartStickAxisMapping(sourceAxis, { targetAxis: String(targetAxis || 'none') });
};

const updateStickAxisInvert = (sourceAxis, checked) => {
  uranStore.setUartStickAxisMapping(sourceAxis, { invert: Boolean(checked) });
};

const resetStickSettings = () => {
  uranStore.resetUartStickSettings();
};

const resetJoystickDefaults = () => {
  if (resettingJoystickDefaults.value) {
    return;
  }

  resettingJoystickDefaults.value = true;
  try {
    resetStickSettings();
    resetStickCurve();
    manualResetSticks();
  } finally {
    resettingJoystickDefaults.value = false;
  }
};

const applyMappingPayload = (payload) => {
  if (!payload) return;
  if (Array.isArray(payload.keys)) {
    mappingKeys.value = payload.keys;
  }
  if (Array.isArray(payload.availableActions)) {
    availableActions.value = payload.availableActions;
  }
  if (payload.mapping && typeof payload.mapping === 'object') {
    buttonMapping.value = { ...payload.mapping };
  }
};

const loadPresets = async () => {
  if (!window.uranApi?.getButtonPresets) return;
  const result = await window.uranApi.getButtonPresets();
  if (!result?.success) return;
  if (Array.isArray(result.availableActions) && result.availableActions.length > 0) {
    availableActions.value = result.availableActions;
  }
  if (Array.isArray(result.keys) && result.keys.length > 0) {
    mappingKeys.value = result.keys;
  }
};

const emitButtonSettingsVisibility = (visible) => {
  window.dispatchEvent(new CustomEvent('uran-button-settings-visibility', {
    detail: { visible: Boolean(visible) },
  }));
};

const refreshMapping = async () => {
  if (!window.uranApi?.getButtonMapping) return;
  const result = await window.uranApi.getButtonMapping();
  if (!result?.success) return;
  applyMappingPayload(result);
};

const updateButtonMapping = async (keyName, actionId) => {
  if (!window.uranApi?.setButtonMapping) return;
  selectedMappingKey.value = keyName;
  const result = await window.uranApi.setButtonMapping({
    key: keyName,
    action: actionId,
  });
  if (!result?.success) return;
  buttonMapping.value = { ...result.mapping };
};

const setSettingsSaveState = (state) => {
  settingsSaveState.value = state;
  if (settingsSaveStateTimer) {
    clearTimeout(settingsSaveStateTimer);
    settingsSaveStateTimer = null;
  }

  if (state === 'idle') {
    return;
  }

  settingsSaveStateTimer = setTimeout(() => {
    settingsSaveState.value = 'idle';
    settingsSaveStateTimer = null;
  }, 2200);
};

const toCloneableButtonMappingPayload = () => {
  const source = buttonMapping.value && typeof buttonMapping.value === 'object'
    ? buttonMapping.value
    : {};
  const payload = {};

  const keys = Array.isArray(mappingKeys.value) && mappingKeys.value.length > 0
    ? mappingKeys.value
    : Object.keys(source);

  keys.forEach((keyName) => {
    const normalizedKey = String(keyName || '').trim();
    if (!normalizedKey) {
      return;
    }
    payload[normalizedKey] = String(source[normalizedKey] || 'NONE');
  });

  return payload;
};

const saveAllSettings = async () => {
  if (savingSettings.value) {
    return;
  }

  savingSettings.value = true;
  setSettingsSaveState('idle');
  try {
    if (window.uranApi?.saveButtonMapping) {
      const savePayload = toCloneableButtonMappingPayload();
      const saveMappingResult = await window.uranApi.saveButtonMapping(savePayload);
      if (!saveMappingResult?.success) {
        throw new Error(saveMappingResult?.message || '保存按键映射失败');
      }
      if (saveMappingResult.mapping && typeof saveMappingResult.mapping === 'object') {
        buttonMapping.value = { ...saveMappingResult.mapping };
      }
    }

    const persistResult = uranStore.persistUartControlSettings();
    if (!persistResult?.success) {
      throw new Error(persistResult?.message || '保存手柄设置失败');
    }

    setSettingsSaveState('success');
  } catch (error) {
    console.error('[App] save all settings failed:', error);
    setSettingsSaveState('error');
  } finally {
    savingSettings.value = false;
  }
};

const resetMapping = async () => {
  if (!window.uranApi?.resetButtonMapping) return;
  if (resettingMappingDefaults.value) return;

  resettingMappingDefaults.value = true;
  try {
    const result = await window.uranApi.resetButtonMapping();
    if (!result?.success) return;
    buttonMapping.value = { ...result.mapping };
  } finally {
    resettingMappingDefaults.value = false;
  }
};

const resetAllButtonSettings = async () => {
  if (resettingAllDefaults.value) {
    return;
  }

  resettingAllDefaults.value = true;
  try {
    uranStore.setUartMappingLearnMode(false);
    await resetMapping();
    resetJoystickDefaults();
    await Promise.allSettled([loadPresets(), refreshMapping()]);

    if (!selectedMappingKey.value && mappingKeys.value.length > 0) {
      selectedMappingKey.value = mappingKeys.value[0];
    }
  } finally {
    resettingAllDefaults.value = false;
  }
};

const openButtonSettings = async () => {
  if (showButtonSettings.value) {
    return;
  }
  setSettingsSaveState('idle');
  showButtonSettings.value = true;
  emitButtonSettingsVisibility(true);
  try {
    await Promise.allSettled([loadPresets(), refreshMapping()]);
  } catch (_) {
    // 弹窗已打开，加载失败不阻断用户继续操作。
  }
  if (!selectedMappingKey.value && mappingKeys.value.length > 0) {
    selectedMappingKey.value = mappingKeys.value[0];
  }
};

const hideControlEntryTip = () => {
  controlEntryTip.value = { visible: false };
  if (controlEntryTipTimer) {
    clearTimeout(controlEntryTipTimer);
    controlEntryTipTimer = null;
  }
};

const showControlEntryTip = () => {
  hideControlEntryTip();
  controlEntryTip.value = { visible: true };
  controlEntryTipTimer = setTimeout(() => {
    controlEntryTip.value = { visible: false };
    controlEntryTipTimer = null;
  }, 2800);
};

const openControlEntry = async () => {
  const lastDeviceId = String(uranStore.lastControlDeviceId || '').trim();
  if (!lastDeviceId) {
    showControlEntryTip();
    return;
  }

  await router.push({
    name: 'Control',
    query: { deviceId: lastDeviceId },
  });
};

const closeButtonSettings = () => {
  showButtonSettings.value = false;
  emitButtonSettingsVisibility(false);
  uranStore.setUartMappingLearnMode(false);
  selectedMappingKey.value = '';
  clearUartHighlight();
};

const onRequestOpenButtonSettings = () => {
  openButtonSettings();
};

const onControlEntryBlocked = () => {
  showControlEntryTip();
};

const toggleMappingLearnMode = () => {
  const enabled = !uartMappingLearnMode.value;
  uranStore.setUartMappingLearnMode(enabled);
  if (enabled) {
    selectedMappingKey.value = '';
    clearUartHighlight();
  }
};

const isElementVisible = (el) => {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  return el.offsetParent !== null || style.position === 'fixed';
};

const clearUartHighlight = () => {
  if (uartFocusTargetEl) {
    uartFocusTargetEl.classList.remove('uart-focus-target');
    uartFocusTargetEl = null;
  }
  if (uartHighlightedEl) {
    uartHighlightedEl.classList.remove('uart-focus-active');
    uartHighlightedEl = null;
  }
};

const markUartHighlight = (el) => {
  clearUartHighlight();
  if (!el || typeof el.closest !== 'function') return;
  if (el.classList?.add) {
    el.classList.add('uart-focus-target');
    uartFocusTargetEl = el;
  }
  const container = el.closest(UART_HIGHLIGHT_CONTAINER_SELECTOR) || el;
  container.classList.add('uart-focus-active');
  uartHighlightedEl = container;
};

const getFocusableElements = () => {
  const root = showButtonSettings.value
    ? document.querySelector('.mapping-modal')
    : document;
  const list = Array.from(root.querySelectorAll(UART_FOCUSABLE_SELECTOR));
  return list.filter((el) => {
    if (el.disabled) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return isElementVisible(el);
  });
};

const getElementCenter = (el) => {
  const rect = el.getBoundingClientRect();
  return {
    rect,
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
};

const inSideNav = (el) => Boolean(el?.closest?.('.side-nav'));
const inContent = (el) => Boolean(el?.closest?.('.content'));

const hasVerticalOverlap = (aRect, bRect) => {
  const overlap = Math.min(aRect.bottom, bRect.bottom) - Math.max(aRect.top, bRect.top);
  return overlap > 0;
};

const hasHorizontalOverlap = (aRect, bRect) => {
  const overlap = Math.min(aRect.right, bRect.right) - Math.max(aRect.left, bRect.left);
  return overlap > 0;
};

const pickTopLeft = (elements) => {
  if (!elements.length) return null;
  const sorted = [...elements].sort((a, b) => {
    const aRect = a.getBoundingClientRect();
    const bRect = b.getBoundingClientRect();
    if (Math.abs(aRect.top - bRect.top) > 4) {
      return aRect.top - bRect.top;
    }
    return aRect.left - bRect.left;
  });
  return sorted[0] || null;
};

const applyFocusTarget = (target) => {
  if (!target) return;
  if (typeof target.focus === 'function') {
    target.focus({ preventScroll: false });
  }
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const keyName = target?.dataset?.mapKey;
  if (keyName) {
    selectedMappingKey.value = keyName;
  }
  markUartHighlight(target);
};

const moveAppFocusLinear = (direction) => {
  const focusables = getFocusableElements();
  if (focusables.length === 0) return;

  const active = document.activeElement;
  const currentIndex = focusables.findIndex((el) => el === active);
  const nextIndex = currentIndex === -1
    ? (direction > 0 ? 0 : focusables.length - 1)
    : (currentIndex + direction + focusables.length) % focusables.length;

  applyFocusTarget(focusables[nextIndex]);
};

const findDirectionalTarget = (active, focusables, direction) => {
  if (!active) return null;
  const { rect: activeRect, x: currentX, y: currentY } = getElementCenter(active);

  // 侧边栏规则：
  // 1) 上下移动时只在侧边栏内部切换。
  // 2) 右移时优先跳到主区第一行第一个可操作元素。
  if (inSideNav(active)) {
    if (direction === 'up' || direction === 'down') {
      const sideNavCandidates = focusables.filter((el) => el !== active && inSideNav(el));
      if (sideNavCandidates.length === 0) return null;
      const signed = direction === 'up' ? -1 : 1;
      let best = null;
      let bestScore = Number.POSITIVE_INFINITY;
      sideNavCandidates.forEach((candidate) => {
        const { y } = getElementCenter(candidate);
        const delta = y - currentY;
        if ((signed < 0 && delta >= -2) || (signed > 0 && delta <= 2)) return;
        const score = Math.abs(delta);
        if (score < bestScore) {
          bestScore = score;
          best = candidate;
        }
      });
      return best;
    }

    if (direction === 'right') {
      const contentCandidates = focusables.filter((el) => inContent(el));
      if (contentCandidates.length > 0) {
        return pickTopLeft(contentCandidates);
      }
    }
  }

  // 主区规则：左移优先回侧边栏并保持同一行。
  if (inContent(active) && direction === 'left') {
    const sideNavCandidates = focusables.filter((el) => inSideNav(el));
    if (sideNavCandidates.length > 0) {
      let best = null;
      let bestScore = Number.POSITIVE_INFINITY;
      sideNavCandidates.forEach((candidate) => {
        const { y } = getElementCenter(candidate);
        const score = Math.abs(y - currentY);
        if (score < bestScore) {
          bestScore = score;
          best = candidate;
        }
      });
      if (best) return best;
    }
  }

  let best = null;
  let bestScore = Number.POSITIVE_INFINITY;

  focusables.forEach((candidate) => {
    if (!candidate || candidate === active) return;
    const { rect, x: targetX, y: targetY } = getElementCenter(candidate);
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const dx = targetX - currentX;
    const dy = targetY - currentY;

    let inDirection = false;
    let primary = 0;
    let secondary = 0;
    let sameLineBonus = 0;

    if (direction === 'left') {
      inDirection = dx < -4;
      primary = Math.abs(dx);
      secondary = Math.abs(dy);
      if (hasVerticalOverlap(activeRect, rect)) {
        sameLineBonus = -300;
      }
    } else if (direction === 'right') {
      inDirection = dx > 4;
      primary = Math.abs(dx);
      secondary = Math.abs(dy);
      if (hasVerticalOverlap(activeRect, rect)) {
        sameLineBonus = -300;
      }
    } else if (direction === 'up') {
      inDirection = dy < -4;
      primary = Math.abs(dy);
      secondary = Math.abs(dx);
      if (hasHorizontalOverlap(activeRect, rect)) {
        sameLineBonus = -300;
      }
    } else if (direction === 'down') {
      inDirection = dy > 4;
      primary = Math.abs(dy);
      secondary = Math.abs(dx);
      if (hasHorizontalOverlap(activeRect, rect)) {
        sameLineBonus = -300;
      }
    }

    if (!inDirection) return;

    const euclidean = Math.hypot(dx, dy);
    const score = primary * 1000 + secondary * 3 + euclidean + sameLineBonus;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  });

  return best;
};

const moveAppFocusByDirection = (direction) => {
  const focusables = getFocusableElements();
  if (focusables.length === 0) return;

  const active = document.activeElement;
  const target = findDirectionalTarget(active, focusables, direction);
  if (target) {
    applyFocusTarget(target);
    return;
  }

  if (direction === 'left' || direction === 'up') {
    moveAppFocusLinear(-1);
    return;
  }
  moveAppFocusLinear(1);
};

const activateFocused = () => {
  const active = document.activeElement;
  if (!active) return;

  if (active.classList.contains('mapping-row')) {
    const keyName = active.dataset.mapKey;
    if (keyName) {
      selectMappingKey(keyName);
      const selectEl = active.querySelector('select');
      if (selectEl) {
        selectEl.focus();
        markUartHighlight(selectEl);
      }
    }
    return;
  }

  if (typeof active.click === 'function') {
    active.click();
    markUartHighlight(active);
  }
};

const selectMappingKey = (keyName) => {
  if (uartMappingLearnMode.value) return;
  selectedMappingKey.value = keyName;
};

const onMappingRowClick = (keyName) => {
  if (uartMappingLearnMode.value) return;
  selectMappingKey(keyName);
};

const onMappingRowFocus = (keyName) => {
  if (uartMappingLearnMode.value) return;
  selectMappingKey(keyName);
};

const getRowClass = (keyName) => {
  return {
    'is-selected': !uartMappingLearnMode.value && selectedMappingKey.value === keyName,
    'is-recent-trigger': uartMappingLearnMode.value && lastUartButtonAction.value?.button === keyName,
  };
};

const getKeyNameClass = (keyName) => {
  return {
    'is-selected': !uartMappingLearnMode.value && selectedMappingKey.value === keyName,
  };
};

const scrollMappingKeyIntoView = async (keyName) => {
  if (!keyName || !showButtonSettings.value) return;
  await nextTick();

  const target = document.querySelector(`.mapping-row[data-map-key="${keyName}"]`);
  if (!target) return;

  target.scrollIntoView({
    behavior: 'smooth',
    block: 'center',
    inline: 'nearest',
  });

  if (typeof target.focus === 'function') {
    target.focus({ preventScroll: true });
  }
  if (!uartMappingLearnMode.value) {
    markUartHighlight(target);
  }
};

const manualResetSticks = () => {
  try {
    uranStore.resetAllSticks();
  } catch (error) {
    console.warn('[App] reset sticks skipped:', error?.message || error);
  }
};

const getVirtualKeyboardTarget = () => {
  const active = document.activeElement;
  if (isEditableElement(active)) {
    rememberVirtualKeyboardTarget(active);
    return active;
  }

  if (virtualKeyboardTargetEl && document.contains(virtualKeyboardTargetEl) && isEditableElement(virtualKeyboardTargetEl)) {
    return virtualKeyboardTargetEl;
  }

  return null;
};

const emitNativeInput = (el) => {
  el.dispatchEvent(new Event('input', { bubbles: true }));
};

const insertTextInInput = (el, text) => {
  const start = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
  const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
  el.setRangeText(text, start, end, 'end');
  emitNativeInput(el);
};

const backspaceInInput = (el) => {
  const start = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
  const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
  if (start !== end) {
    el.setRangeText('', start, end, 'end');
    emitNativeInput(el);
    return;
  }
  if (start > 0) {
    el.setRangeText('', start - 1, end, 'end');
    emitNativeInput(el);
  }
};

const insertTextInContentEditable = (el, text) => {
  el.focus({ preventScroll: true });
  document.execCommand('insertText', false, text);
};

const backspaceInContentEditable = (el) => {
  el.focus({ preventScroll: true });
  document.execCommand('delete', false);
};

const toggleVirtualKeyboard = () => {
  virtualKeyboardVisible.value = !virtualKeyboardVisible.value;
  if (virtualKeyboardVisible.value) {
    rememberVirtualKeyboardTarget(document.activeElement);
  }
};

const handleVirtualKeyboardKey = (key) => {
  if (!key) return;

  if (key.action === 'hide') {
    toggleVirtualKeyboard();
    return;
  }

  const target = getVirtualKeyboardTarget();
  if (!target) {
    return;
  }

  if (typeof target.focus === 'function') {
    target.focus({ preventScroll: true });
  }

  if (key.action === 'backspace') {
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      backspaceInInput(target);
      return;
    }
    backspaceInContentEditable(target);
    return;
  }

  const text = typeof key.text === 'string' ? key.text : '';
  if (!text) return;

  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    insertTextInInput(target, text);
    return;
  }

  insertTextInContentEditable(target, text);
};

const toggleFullscreen = async () => {
  if (fullscreenSwitching) {
    return;
  }

  fullscreenSwitching = true;
  try {
    if (window.uranApi?.toggleAppFullscreen) {
      const result = await window.uranApi.toggleAppFullscreen();
      if (result?.success) {
        return;
      }
    }

  if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      return;
    }
    await document.exitFullscreen();
  } catch (error) {
    console.warn('[App] toggle fullscreen failed:', error?.message || error);
  } finally {
    fullscreenSwitching = false;
  }
};

const shouldIgnoreActionByCooldown = (action) => {
  const cooldownMs = APP_ACTION_COOLDOWN_MS[action];
  if (!cooldownMs) {
    return false;
  }

  const now = Date.now();
  const lastAt = Number(lastAppActionAt.get(action) || 0);
  if (now - lastAt < cooldownMs) {
    return true;
  }

  lastAppActionAt.set(action, now);
  return false;
};

const handleUartAppAction = async (event) => {
  const detail = event?.detail || {};
  if (detail.eventType !== 'press') {
    return;
  }

  const action = String(detail.action || '');
  if (!action) {
    return;
  }

  if (shouldIgnoreActionByCooldown(action)) {
    return;
  }

  switch (action) {
    case 'APP_NAV_DASHBOARD':
      await router.push('/');
      break;
    case 'APP_NAV_DEVICES':
      await router.push('/devices');
      break;
    case 'APP_NAV_PLANNING':
      await router.push('/planning');
      break;
    case 'APP_NAV_BINDING':
      await router.push('/binding');
      break;
    case 'APP_GO_BACK':
      if (showButtonSettings.value) {
        closeButtonSettings();
      } else {
        router.back();
      }
      break;
    case 'APP_FULLSCREEN_TOGGLE':
      await toggleFullscreen();
      break;
    case 'APP_OPEN_BUTTON_SETTINGS':
      await openButtonSettings();
      break;
    case 'APP_TOGGLE_VIRTUAL_KEYBOARD':
      toggleVirtualKeyboard();
      break;
    case 'APP_RESTART':
      if (restartingApp) {
        return;
      }

      restartingApp = true;
      try {
        if (!window.uranApi?.restartApp) {
          restartingApp = false;
          console.warn('[App] restart API unavailable');
          return;
        }

        const result = await window.uranApi.restartApp();
        if (!result?.success) {
          restartingApp = false;
          console.warn('[App] restart request failed:', result?.message || 'unknown error');
        }
      } catch (error) {
        restartingApp = false;
        console.warn('[App] restart request error:', error?.message || error);
      }
      break;
    case 'APP_FOCUS_PREV':
      moveAppFocusByDirection('up');
      break;
    case 'APP_FOCUS_NEXT':
      moveAppFocusByDirection('down');
      break;
    case 'APP_FOCUS_LEFT':
      moveAppFocusByDirection('left');
      break;
    case 'APP_FOCUS_RIGHT':
      moveAppFocusByDirection('right');
      break;
    case 'APP_FOCUS_UP':
      moveAppFocusByDirection('up');
      break;
    case 'APP_FOCUS_DOWN':
      moveAppFocusByDirection('down');
      break;
    case 'APP_ACTIVATE_FOCUS':
      activateFocused();
      break;
    default:
      break;
  }
};

/**
 * 更新顶部栏时间显示
 */
const updateTime = () => {
  const now = new Date();
  currentTime.value = now.getHours().toString().padStart(2, '0') + ':' + 
                     now.getMinutes().toString().padStart(2, '0');
};

watch(lastUartButtonAction, (event) => {
  if (!showButtonSettings.value || !uartMappingLearnMode.value) {
    return;
  }
  const button = String(event?.button || '');
  if (button && mappingKeys.value.includes(button)) {
    selectedMappingKey.value = button;
    scrollMappingKeyIntoView(button);
  }
});

onMounted(() => {
  window.__URAN_STARTUP_READY__ = false;
  updateTime();
  timer = setInterval(updateTime, 1000);

  uranStore.initializeUartInput().catch((error) => {
    console.error('[App] UART input bootstrap failed:', error);
  });

  // 重要：在应用挂载时启动通信全流程初始化
  // 流程：Register -> MQTT Connect -> Management WS Connect
  uranStore.initialize()
    .then(() => {
      signalStartupReady();
    })
    .catch((error) => {
      console.error('[App] Uran initialization failed:', error);
    })
    .finally(() => {
      signalStartupReady();
    });

  window.addEventListener('uran-uart-app-action', handleUartAppAction);
  window.addEventListener('uran-open-button-settings', onRequestOpenButtonSettings);
  window.addEventListener('uran-control-entry-blocked', onControlEntryBlocked);
  document.addEventListener('focusin', onFocusIn);
  emitButtonSettingsVisibility(false);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
  window.removeEventListener('uran-uart-app-action', handleUartAppAction);
  window.removeEventListener('uran-open-button-settings', onRequestOpenButtonSettings);
  window.removeEventListener('uran-control-entry-blocked', onControlEntryBlocked);
  document.removeEventListener('focusin', onFocusIn);
  emitButtonSettingsVisibility(false);
  hideControlEntryTip();
  if (settingsSaveStateTimer) {
    clearTimeout(settingsSaveStateTimer);
    settingsSaveStateTimer = null;
  }
  clearUartHighlight();
  virtualKeyboardVisible.value = false;
  virtualKeyboardTargetEl = null;
});
</script>

<style>
body, html { margin: 0; padding: 0; height: 100%; width: 100%; font-family: "Microsoft YaHei", sans-serif; font-size: 14px; background: #1a1a1a; color: #ecf0f1; user-select: none; overflow: hidden; }
#app { height: 100%; width: 100%; }

:root {
  --focus-border: #7ed3ff;
  --focus-bg: linear-gradient(180deg, rgba(222, 241, 255, 0.96) 0%, rgba(202, 229, 252, 0.96) 100%);
  --focus-shadow: 0 0 0 2px rgba(126, 211, 255, 0.4), 0 8px 14px rgba(22, 56, 84, 0.35);
}

.app-container { display: flex; flex-direction: column; height: 100%; width: 100%; }

.system-status-bar {
  height: 28px;
  background: #222;
  color: #bdc3c7;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 12px;
  font-size: 12px;
  box-shadow: 0 1px 2px rgba(0,0,0,0.3);
  z-index: 2000;
  flex-shrink: 0;
  border-bottom: 1px solid #333;
}
.left-status, .right-status { display: flex; gap: 10px; align-items: center; }
.app-title { font-weight: bold; color: #ecf0f1; }
.mode-badge { background: #3498db; color: white; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; }
.status-indicator .connected { color: #2ecc71; }
.status-indicator .disconnected { color: #e74c3c; }
.status-indicator .connecting { color: #f1c40f; }
.error-chip {
  padding: 2px 6px;
  border-radius: 3px;
  background: #8e2a2a;
  color: #ffd1d1;
  font-size: 11px;
}

.main-layout {
  display: flex;
  flex-grow: 1;
  overflow: hidden;
  position: relative;
}
.main-layout.full-screen nav { display: none; }

.side-nav {
  width: 60px;
  background: #2c3e50;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 10px;
  padding-bottom: 10px;
  box-shadow: 2px 0 5px rgba(0,0,0,0.2);
  z-index: 1000;
  flex-shrink: 0;
}

.nav-item {
  text-decoration: none;
  color: #95a5a6;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 9px 0;
  width: 100%;
  margin-bottom: 6px;
  transition: all 0.2s;
  cursor: pointer;
  position: relative;
}
.nav-item:hover { background: rgba(255,255,255,0.05); color: #bdc3c7; }
.nav-item.active { color: #fff; background: #34495e; }
.nav-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background: #3498db;
}

.nav-item .icon { font-size: 20px; margin-bottom: 1px; }
.nav-item i { font-size: 20px; margin-bottom: 1px; }
.nav-item .label { font-size: 9px; transform: scale(0.9); }
.nav-item.disabled { opacity: 0.3; pointer-events: none; }

.nav-spacer { flex-grow: 1; }

.nav-setting {
  border: 0;
  background: transparent;
  font: inherit;
}

.nav-link-btn {
  border: 0;
  background: transparent;
  font: inherit;
}

.content { 
  flex-grow: 1; 
  position: relative; 
  background: #ecf0f1;
  color: #333; 
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.mapping-modal-mask {
  position: fixed;
  inset: 0;
  background:
    radial-gradient(1200px 500px at 15% 10%, rgba(73, 128, 194, 0.28), transparent 55%),
    radial-gradient(1000px 460px at 85% 90%, rgba(49, 97, 163, 0.24), transparent 58%),
    rgba(4, 10, 18, 0.62);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9000;
}

.mapping-modal {
  width: min(860px, 92vw);
  max-height: 86vh;
  border-radius: 16px;
  background:
    linear-gradient(180deg, #f8fbff 0%, #eef4fc 100%);
  color: #253141;
  box-shadow:
    0 30px 70px rgba(3, 12, 26, 0.4),
    inset 0 1px 0 rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(164, 186, 215, 0.45);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.mapping-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 18px;
  background: linear-gradient(90deg, #ffffff 0%, #f4f8ff 100%);
  border-bottom: 1px solid #d7e2f0;
}

.mapping-header h3 {
  margin: 0;
  font-size: 17px;
  letter-spacing: 0.2px;
}

.mapping-header p {
  margin: 5px 0 0;
  font-size: 12px;
  color: #607185;
}

.close-btn,
.toolbar-btn {
  border: 1px solid #bccbe0;
  background: linear-gradient(180deg, #ffffff 0%, #f2f7ff 100%);
  color: #223244;
  border-radius: 8px;
  padding: 6px 11px;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}

.close-btn:hover,
.toolbar-btn:hover {
  border-color: #8aa6cb;
  box-shadow: 0 6px 14px rgba(80, 113, 156, 0.18);
  transform: translateY(-1px);
}

.mapping-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 11px 18px;
  background: linear-gradient(90deg, rgba(225, 238, 255, 0.95) 0%, rgba(239, 246, 255, 0.95) 100%);
  border-bottom: 1px solid #d7e2f0;
}

.toolbar-group {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.preset-chip {
  display: inline-flex;
  align-items: center;
  border: 1px solid #c8d3df;
  border-radius: 999px;
  padding: 3px 9px;
  font-size: 12px;
  color: #304153;
  background: #ffffff;
}

.mapping-scroll-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 12px 16px 16px;
  background:
    linear-gradient(180deg, rgba(244, 249, 255, 0.58) 0%, rgba(239, 246, 255, 0.4) 100%);
}

.settings-panel {
  border: 1px solid #cad9eb;
  border-radius: 14px;
  background: linear-gradient(180deg, #ffffff 0%, #f6faff 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 14px;
}

.settings-heading {
  font-size: 14px;
  font-weight: 700;
  color: #20354a;
  margin-bottom: 10px;
}

.settings-heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.settings-heading-row .settings-heading {
  margin-bottom: 0;
}

.toolbar-btn-sm {
  padding: 5px 9px;
  font-size: 12px;
  border-radius: 7px;
}

.mapping-grid {
  padding: 0;
  margin-bottom: 14px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 15px;
}

.mapping-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 12px;
  border: 1px solid #cfdae8;
  border-radius: 12px;
  background: linear-gradient(180deg, #ffffff 0%, #f9fcff 100%);
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s, transform 0.18s ease;
  position: relative;
}

.mapping-row::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 12px;
  background: linear-gradient(120deg, rgba(126, 211, 255, 0.08) 0%, transparent 42%);
  pointer-events: none;
}

.mapping-row:hover {
  border-color: #9ab3d2;
  box-shadow: 0 8px 16px rgba(80, 113, 156, 0.15);
  transform: translateY(-1px);
}

.mapping-row.is-selected {
  border-color: #4ea5e9;
  box-shadow:
    0 0 0 2px rgba(78, 165, 233, 0.26),
    0 8px 18px rgba(42, 94, 141, 0.18);
  background: linear-gradient(180deg, rgba(236, 247, 255, 0.98) 0%, rgba(221, 239, 255, 0.98) 100%);
}

.mapping-row.is-selected .key-name {
  border-color: rgba(78, 165, 233, 0.55);
  background: rgba(221, 238, 255, 0.9);
}

.mapping-row.is-recent-trigger {
  border-color: #2a9e63;
  box-shadow:
    0 0 0 2px rgba(31, 157, 85, 0.24),
    0 10px 18px rgba(30, 122, 76, 0.24);
  background: linear-gradient(180deg, #f2fff8 0%, #e8fcef 100%);
}

.mapping-row.is-recent-trigger::after {
  background: linear-gradient(120deg, rgba(31, 157, 85, 0.14) 0%, transparent 50%);
}

.key-name {
  font-family: Consolas, 'Courier New', monospace;
  color: #2d3d4e;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 4px 7px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.key-name.is-selected {
  border-color: #7ed3ff;
  background: rgba(214, 235, 253, 0.9);
}

.action-select {
  min-width: 170px;
  border: 1px solid #c3d2e6;
  border-radius: 10px;
  background: linear-gradient(180deg, #ffffff 0%, #f7fbff 100%);
  color: #27384b;
  padding: 6px 9px;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.03), 0 1px 0 rgba(255, 255, 255, 0.9);
}

.action-select:disabled {
  opacity: 0.65;
  cursor: not-allowed;
  background: linear-gradient(180deg, #f2f6fb 0%, #eaf0f8 100%);
}

.joystick-panel {
  border-top: 1px solid #d7e2f0;
  background: linear-gradient(180deg, #fcfeff 0%, #f3f8ff 100%);
  padding-top: 12px;
}

.joystick-panel-desc {
  margin: 10px 0;
  font-size: 12px;
  color: #66788a;
}

.joystick-panel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.curve-card-header {
  display: flex;
  margin-bottom: 12px;
}

.section-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
}

.curve-title {
  font-size: 13px;
  font-weight: 700;
  color: #21344a;
}

.curve-meta {
  font-size: 11px;
  color: #5b6d83;
}

.curve-controls {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
}

.axis-mapping-card {
  margin-top: 10px;
  border: 1px solid #d3dfed;
  border-radius: 10px;
  padding: 10px;
  background: linear-gradient(180deg, #fbfdff 0%, #f4f9ff 100%);
}

.axis-mapping-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.axis-mapping-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) 72px;
  align-items: center;
  gap: 8px;
}

.axis-source-label {
  font-size: 12px;
  color: #30465d;
  font-weight: 600;
}

.axis-target-select {
  min-width: 0;
}

.axis-invert-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #344a60;
}

.curve-field {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #32475d;
}

.curve-field span {
  width: 62px;
  flex-shrink: 0;
}

.curve-field strong {
  width: 44px;
  text-align: right;
  color: #1f3246;
  font-size: 12px;
}

.curve-range {
  flex: 1;
}

.curve-preview {
  margin-top: 14px;
  border-top: 1px dashed #c7d8eb;
  padding-top: 12px;
}

.curve-preview-title {
  font-size: 12px;
  color: #51657c;
  margin-bottom: 8px;
}

.curve-canvas {
  width: 100%;
  height: 220px;
  border: 1px solid #c7d8eb;
  border-radius: 10px;
  background:
    linear-gradient(180deg, rgba(250, 252, 255, 0.96) 0%, rgba(240, 247, 255, 0.96) 100%);
}

.curve-axis {
  stroke: #9cb4cc;
  stroke-width: 1.1;
}

.curve-reference {
  fill: none;
  stroke: #8ca0b8;
  stroke-width: 1;
  stroke-dasharray: 6 4;
}

.curve-line {
  fill: none;
  stroke: #1f9d55;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.curve-legend {
  margin-top: 8px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #5d7289;
}

.toolbar-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.toolbar-btn.is-active {
  border-color: #2d83d1;
  color: #0f4f85;
  background: linear-gradient(180deg, #e6f3ff 0%, #d2e8ff 100%);
  box-shadow: 0 6px 14px rgba(45, 131, 209, 0.23);
}

.toolbar-btn-save {
  border-color: #88b6e7;
  background: linear-gradient(180deg, #eef6ff 0%, #dcecff 100%);
  color: #164b7a;
}

.toolbar-save-state {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid transparent;
}

.toolbar-save-state.is-success {
  color: #0f7a45;
  background: #e9f9f1;
  border-color: #a5e4c3;
}

.toolbar-save-state.is-error {
  color: #9a2f2f;
  background: #fff1f1;
  border-color: #f0b8b8;
}

.mapping-modal.learn-mode .mapping-row {
  cursor: default;
}

.mapping-modal.learn-mode .mapping-row:hover {
  border-color: #cfdae8;
  box-shadow: none;
  transform: none;
}

.mapping-modal.learn-mode .mapping-row.is-selected {
  border-color: #cfdae8;
  box-shadow: none;
  background: linear-gradient(180deg, #ffffff 0%, #f9fcff 100%);
}

.mapping-modal.learn-mode .key-name.is-selected {
  border-color: transparent;
  background: transparent;
}

.mapping-modal.learn-mode .uart-focus-active:not(.is-recent-trigger),
.mapping-modal.learn-mode .uart-focus-target:not(.is-recent-trigger),
.mapping-modal.learn-mode .uart-focus-active:not(.is-recent-trigger):focus,
.mapping-modal.learn-mode .uart-focus-target:not(.is-recent-trigger):focus {
  border-color: inherit;
  background: inherit;
  box-shadow: none;
}

.uart-focus-active,
.uart-focus-active:focus,
.uart-focus-active:focus-visible {
  outline: none;
  border-color: var(--focus-border);
  background: var(--focus-bg);
  color: #193049;
  box-shadow: var(--focus-shadow);
}

.uart-focus-target,
.uart-focus-target:focus,
.uart-focus-target:focus-visible {
  outline: none;
  border-color: var(--focus-border);
  background: var(--focus-bg);
  color: #193049;
  box-shadow: var(--focus-shadow);
}

.control-entry-tip {
  position: fixed;
  right: 18px;
  top: 42px;
  z-index: 9200;
  min-width: 280px;
  max-width: min(420px, calc(100vw - 36px));
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(126, 211, 255, 0.55);
  background: linear-gradient(180deg, rgba(236, 246, 255, 0.98) 0%, rgba(214, 234, 252, 0.98) 100%);
  box-shadow: 0 16px 30px rgba(18, 54, 86, 0.28), 0 0 0 2px rgba(126, 211, 255, 0.22);
  color: #1d3448;
}

.tip-icon {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #3b82f6 0%, #2563eb 100%);
  color: #f7fbff;
  font-weight: 800;
  font-size: 13px;
  flex: 0 0 24px;
}

.tip-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.tip-title {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.2;
}

.tip-text {
  font-size: 12px;
  color: #34526b;
  line-height: 1.35;
}

.tip-close {
  border: 0;
  background: transparent;
  color: #3f627f;
  cursor: pointer;
  padding: 0;
  margin-left: auto;
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  border-radius: 6px;
}

.tip-close:hover {
  background: rgba(63, 98, 127, 0.12);
}

.control-tip-fade-enter-active,
.control-tip-fade-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.control-tip-fade-enter-from,
.control-tip-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.vk-shell {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 8800;
  padding: 0 20px 24px;
  display: flex;
  justify-content: center;
  pointer-events: auto;
}

.vk-panel {
  width: min(980px, calc(100vw - 40px));
  border-radius: 28px;
  background: linear-gradient(145deg, rgba(100, 150, 220, 0.25) 0%, rgba(80, 120, 200, 0.2) 100%);
  backdrop-filter: blur(20px);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(80, 140, 230, 0.4);
  padding: 16px 16px 14px;
  transition: all 0.2s ease;
}

.vk-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  padding: 0 6px;
}

.vk-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.5px;
  background: linear-gradient(135deg, #e0e8ff, #b0c8ff);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.vk-subtitle {
  margin-top: 2px;
  font-size: 10px;
  color: rgba(160, 190, 240, 0.7);
  letter-spacing: 0.3px;
}

.vk-close {
  border: 1px solid rgba(100, 150, 220, 0.5);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.05));
  color: #d0e4ff;
  border-radius: 12px;
  padding: 6px 12px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.vk-close:hover {
  background: linear-gradient(135deg, rgba(100, 150, 220, 0.3), rgba(80, 120, 200, 0.2));
  border-color: rgba(100, 150, 220, 0.8);
  transform: scale(0.98);
}

.vk-body {
  display: grid;
  gap: 10px;
}

.vk-row {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(11, minmax(0, 1fr));
}

.vk-row:nth-child(2) {
  grid-template-columns: repeat(10, minmax(0, 1fr));
}

.vk-row:nth-child(3) {
  grid-template-columns: repeat(10, minmax(0, 1fr));
}

.vk-row:nth-child(4) {
  grid-template-columns: repeat(9, minmax(0, 1fr));
}

.vk-key {
  border: none;
  border-radius: 14px;
  min-height: 48px;
  background: linear-gradient(145deg, rgba(100, 150, 220, 0.35), rgba(80, 130, 210, 0.3));
  color: #eaf4ff;
  cursor: pointer;
  font-weight: 500;
  font-size: 15px;
  letter-spacing: 0.5px;
  transition: all 0.12s ease;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(4px);
}

.vk-key:hover {
  background: linear-gradient(145deg, rgba(120, 170, 240, 0.55), rgba(100, 150, 230, 0.5));
  transform: translateY(-2px);
  box-shadow: 0 6px 12px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.15);
  color: white;
}

.vk-key:active {
  transform: translateY(1px);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.vk-key.is-wide {
  min-width: 0;
  background: linear-gradient(145deg, rgba(90, 130, 200, 0.4), rgba(70, 110, 180, 0.35));
}

.vk-key.is-space {
  grid-column: span 2;
  background: linear-gradient(145deg, rgba(100, 150, 220, 0.45), rgba(80, 130, 200, 0.4));
  min-width: 120px;
}

.vk-key.is-accent {
  background: linear-gradient(145deg, rgba(80, 120, 180, 0.9), rgba(60, 100, 160, 0.95));
  border: 1px solid rgba(100, 150, 220, 0.6);
  color: white;
}

.vk-key.is-accent:hover {
  background: linear-gradient(145deg, rgba(100, 150, 220, 0.95), rgba(80, 130, 200, 0.95));
  border-color: rgba(120, 170, 240, 0.8);
}

.vk-tip {
  margin-top: 12px;
  font-size: 10px;
  color: rgba(160, 190, 240, 0.6);
  text-align: center;
  letter-spacing: 0.3px;
}

.vk-slide-enter-active,
.vk-slide-leave-active {
  transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.2, 0.9, 0.4, 1.1);
}

.vk-slide-enter-from,
.vk-slide-leave-to {
  opacity: 0;
  transform: translateY(30px);
}

/* 响应式调整 */
@media (max-width: 980px) {
  .vk-shell {
    padding: 0 12px 16px;
  }
  
  .vk-panel {
    width: calc(100vw - 24px);
    border-radius: 20px;
    padding: 12px 12px 10px;
  }
  
  .vk-row,
  .vk-row:nth-child(2),
  .vk-row:nth-child(3),
  .vk-row:nth-child(4) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
  }
  
  .vk-key {
    min-height: 42px;
    font-size: 13px;
    border-radius: 12px;
  }
  
  .vk-key.is-space {
    grid-column: span 5;
  }
}
</style>
