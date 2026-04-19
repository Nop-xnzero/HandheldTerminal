<template>
  <div class="control-view-fullscreen">
    <div class="video-layer">
      <video ref="videoElement" autoplay playsinline muted class="fullscreen-video"></video>
      <div class="video-placeholder" v-if="!hasRemoteStream">
        <p class="placeholder-title" v-if="controlStatus === 'connected'">控制链路已连接，可开始控制</p>
        <p class="placeholder-title" v-else>正在连接控制链路...</p>
        <p class="sub-text" v-if="controlStatus === 'connected'">点击右上角“建立WebRTC”按钮打开图传</p>
        <p class="sub-text" v-else>设备: {{ activeDeviceId || 'unknown-device' }} | 控制WS: {{ controlStatus }}</p>
      </div>
    </div>

    <div class="hud-top">
      <div class="hud-group left">
        <button class="back-btn" @click="goBack">返回</button>
        <div class="device-info">
          <span class="device-name">{{ activeDeviceId || 'unknown-device' }}</span>
          <span class="device-sub">{{ telemetry.mode || 'unknown' }}</span>
        </div>
        <div class="t-item battery" :class="{ low: Number(telemetry.battery || 0) < 20 }">
          <span class="label">电量</span>
          <span class="value">{{ telemetry.battery || 0 }}%</span>
        </div>
      </div>
      <div class="hud-group right">
        <button class="hud-btn" @click="openChannelSelector">修改图传通道</button>
        <button class="hud-btn" @click="toggleWebRTC" :disabled="webrtcStarting">
          {{ webrtcStarting ? '处理中...' : (webrtcConnected ? '关闭图传' : '建立WebRTC') }}
        </button>
        <button class="hud-btn" @click="sendFuncA">功能A</button>
        <button class="hud-btn" @click="sendFuncB">功能B</button>
      </div>
    </div>

    <div class="hud-bottom">
      <div class="telemetry-panel">
        <button
          v-for="item in axisSpeedItems"
          :key="item.key"
          class="t-item control-speed-card"
          :class="{ active: selectedSpeedAxis === item.key }"
          @click="selectSpeedAxis(item.key)"
        >
          <span class="value">{{ formatSpeedRaw(controlAxisSpeed[item.key]) }}</span>
          <span class="label">{{ item.label }}</span>
        </button>
      </div>
    </div>

    <transition name="control-toast-fade">
      <div v-if="commandToast.visible" class="control-command-toast" role="status" aria-live="polite">
        <div class="toast-dot"></div>
        <div class="toast-content">
          <div class="toast-title">控制指令</div>
          <div class="toast-label">{{ commandToast.label }}</div>
        </div>
      </div>
    </transition>

    <transition name="channel-modal-fade">
  <div v-if="channelSelectorVisible" class="channel-modal-mask" @click.self="closeChannelSelector">
    <div class="channel-modal" role="dialog" aria-modal="true" aria-label="修改图传通道">
      <div class="channel-modal-header">
        <h3>修改图传通道</h3>
        <button class="channel-close" type="button" @click="closeChannelSelector" aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="channel-select-wrap">
        <div class="select-icon-wrapper">
          <select v-model="channelDraftId" class="channel-select" aria-label="图传通道选择">
            <option v-for="channelId in channelSelectOptions" :key="channelId" :value="channelId">
               {{ channelId }}
            </option>
          </select>
        </div>
      </div>

      <div class="channel-actions">
        <button class="btn-cancel" type="button" @click="closeChannelSelector">取消</button>
        <button class="btn-primary" type="button" @click="applyChannelChange" :disabled="!canApplyChannel || webrtcStarting">
          <span v-if="webrtcStarting" class="loading-dot"></span>
          <span>{{ webrtcStarting ? '处理中' : '应用通道' }}</span>
        </button>
      </div>
    </div>
  </div>
</transition>

  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useUranStore, CONTROL_KEY } from '../stores/uran';
import { UranWebRTC } from '../services/WebRTCService';

const route = useRoute();
const router = useRouter();
const uranStore = useUranStore();
const { telemetry, controlStatus, session, controlAxisSpeed, selectedSpeedAxis } = storeToRefs(uranStore);

const axisSpeedItems = [
  { key: 'linearVelX', label: 'X 前后' },
  { key: 'linearVelY', label: 'Y 横移' },
  { key: 'linearVelZ', label: 'Z 升降' },
  { key: 'angularVelZ', label: 'AZ 转向' },
];

const selectedAxisLabel = computed(() => {
  const found = axisSpeedItems.find((item) => item.key === selectedSpeedAxis.value);
  return found?.label || '未选择';
});

const telemetryMsgType = computed(() => {
  return String(telemetry.value?.msgType || telemetry.value?.msg_type || 'unknown');
});

const telemetryDeviceId = computed(() => {
  return String(
    telemetry.value?.deviceId
    || telemetry.value?.device_id
    || activeDeviceId.value
    || 'unknown-device',
  );
});

const telemetryOnlineText = computed(() => {
  const raw = telemetry.value?.online;
  if (typeof raw === 'boolean') {
    return raw ? '在线' : '离线';
  }
  if (raw === undefined || raw === null || raw === '') {
    return '--';
  }
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === '1' || normalized === 'true' || normalized === 'online') {
    return '在线';
  }
  if (normalized === '0' || normalized === 'false' || normalized === 'offline') {
    return '离线';
  }
  return String(raw);
});

const telemetryPositionText = computed(() => {
  const position = telemetry.value?.position;
  if (!position || typeof position !== 'object') {
    return '--';
  }

  const lat = Number(position.lat);
  const lon = Number(position.lon);
  const alt = Number(position.alt);
  const safeLat = Number.isFinite(lat) ? lat.toFixed(6) : '--';
  const safeLon = Number.isFinite(lon) ? lon.toFixed(6) : '--';
  const safeAlt = Number.isFinite(alt) ? alt.toFixed(2) : '--';
  return `${safeLat}, ${safeLon}, ${safeAlt}`;
});

const telemetryTimeText = computed(() => {
  const rawTimestamp = Number(telemetry.value?.timestamp);
  if (!Number.isFinite(rawTimestamp) || rawTimestamp <= 0) {
    return '--';
  }

  const timestampMs = rawTimestamp < 1e11 ? rawTimestamp * 1000 : rawTimestamp;
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) {
    return '--';
  }

  return date.toLocaleString('zh-CN', {
    hour12: false,
  });
});

const telemetryProtocolText = computed(() => {
  const raw = telemetry.value?.primaryUplinkProtocol || telemetry.value?.primary_uplink_protocol;
  if (!raw) {
    return '--';
  }
  return String(raw).toUpperCase();
});

const requestedDeviceId = String(route.query.deviceId || '').trim();
const activeDeviceId = ref(requestedDeviceId);
const selectedChannelId = ref(String(route.query.channelId || '').trim());
const channelSelectorVisible = ref(false);
const channelDraftId = ref('');
const videoElement = ref(null);
const hasRemoteStream = ref(false);
const webrtcStarting = ref(false);
const webrtcConnected = ref(false);
const buttonSettingsVisible = ref(false);
const commandToast = ref({ visible: false, label: '' });
const actionLabelById = ref(new Map());
let commandToastTimer = null;
let webrtc = null;
let removeUartButtonActionListener = null;

const activeDeviceRecord = computed(() => {
  const deviceId = String(activeDeviceId.value || '').trim();
  if (!deviceId) {
    return null;
  }

  return (uranStore.devices || []).find((item) => String(item?.id || '').trim() === deviceId) || null;
});

const availableChannelIds = computed(() => {
  const list = activeDeviceRecord.value?.channelIds;
  if (!Array.isArray(list)) {
    return [];
  }
  return list
    .map((channelId) => String(channelId || '').trim())
    .filter(Boolean);
});

const channelSelectOptions = computed(() => {
  const merged = [
    resolveDefaultChannelId(),
    ...availableChannelIds.value,
    String(selectedChannelId.value || '').trim(),
  ]
    .map((channelId) => String(channelId || '').trim())
    .filter(Boolean);

  return [...new Set(merged)];
});

const normalizedChannelDraft = computed(() => String(channelDraftId.value || '').trim());

const canApplyChannel = computed(() => {
  if (!normalizedChannelDraft.value) {
    return false;
  }
  return normalizedChannelDraft.value !== String(selectedChannelId.value || '').trim();
});

const CONTROL_LABEL = {
  [CONTROL_KEY.FORWARD]: '前进',
  [CONTROL_KEY.BACKWARD]: '后退',
  [CONTROL_KEY.TURN_LEFT]: '左转',
  [CONTROL_KEY.TURN_RIGHT]: '右转',
  [CONTROL_KEY.UP]: '上升',
  [CONTROL_KEY.DOWN]: '下降',
};

const showControlToast = (label) => {
  if (!label) return;
  if (commandToastTimer) {
    clearTimeout(commandToastTimer);
    commandToastTimer = null;
  }
  commandToast.value = {
    visible: true,
    label,
  };
  commandToastTimer = setTimeout(() => {
    commandToast.value = {
      visible: false,
      label: '',
    };
    commandToastTimer = null;
  }, 900);
};

const getControlLabel = (keyId) => CONTROL_LABEL[keyId] || '控制动作';

const setActionLabels = (actions) => {
  if (!Array.isArray(actions)) {
    return;
  }
  const next = new Map();
  actions.forEach((item) => {
    const actionId = String(item?.id || '').trim();
    const actionLabel = String(item?.label || '').trim();
    if (!actionId || !actionLabel) {
      return;
    }
    next.set(actionId, actionLabel);
  });
  if (next.size > 0) {
    actionLabelById.value = next;
  }
};

const syncActionLabels = async () => {
  if (!window.uranApi) {
    return;
  }

  const tasks = [];
  if (window.uranApi.getButtonPresets) {
    tasks.push(window.uranApi.getButtonPresets());
  }
  if (window.uranApi.getButtonMapping) {
    tasks.push(window.uranApi.getButtonMapping());
  }
  if (tasks.length === 0) {
    return;
  }

  const results = await Promise.allSettled(tasks);
  results.forEach((result) => {
    if (result.status !== 'fulfilled') {
      return;
    }
    const payload = result.value;
    setActionLabels(payload?.availableActions);
  });
};

const getActionToastLabel = (actionId) => {
  const id = String(actionId || '').trim();
  if (!id || id === 'NONE') {
    return '';
  }
  return actionLabelById.value.get(id) || id;
};

const onUartButtonAction = (event) => {
  const eventType = String(event?.eventType || '').toLowerCase();
  if (eventType !== 'press') {
    return;
  }

  const actionId = String(event?.action || '').trim();
  if (actionId === 'APP_CONTROL_WEBRTC_TOGGLE') {
    void toggleWebRTC();
  }

  const label = getActionToastLabel(actionId);
  if (!label) {
    return;
  }
  showControlToast(label);
};

const resolveControlDeviceId = async () => {
  if (!uranStore.devices.length) {
    await uranStore.refreshDevices();
  }

  const existingIds = new Set((uranStore.devices || []).map((item) => String(item?.id || '')));
  if (requestedDeviceId) {
    if (!existingIds.has(requestedDeviceId)) {
      console.warn('[ControlView] Requested deviceId not in current list, fallback to last controlled device', {
        requestedDeviceId,
      });
    } else {
      return requestedDeviceId;
    }
  }

  const lastControlled = String(uranStore.lastControlDeviceId || '').trim();
  if (lastControlled && existingIds.has(lastControlled)) {
    return lastControlled;
  }

  return '';
};

const updateRemoteStreamState = () => {
  const stream = videoElement.value?.srcObject;
  const hasLiveVideo = Boolean(stream?.getVideoTracks?.().some((track) => track.readyState === 'live'));
  const hasAnyTrack = Boolean(stream?.getTracks?.().length);
  hasRemoteStream.value = hasLiveVideo || hasAnyTrack;
  if (hasRemoteStream.value) {
    webrtcConnected.value = true;
  }
};

const onVideoLoadedMetadata = () => {
  updateRemoteStreamState();
};

const onVideoPlaying = () => {
  hasRemoteStream.value = true;
  webrtcConnected.value = true;
};

const detachVideoEvents = () => {
  if (!videoElement.value) return;
  videoElement.value.removeEventListener('loadedmetadata', onVideoLoadedMetadata);
  videoElement.value.removeEventListener('playing', onVideoPlaying);
};

// 键盘到协议 keyId 的映射。
const keyMap = {
  KeyW: CONTROL_KEY.FORWARD,
  KeyS: CONTROL_KEY.BACKWARD,
  KeyA: CONTROL_KEY.TURN_LEFT,
  KeyD: CONTROL_KEY.TURN_RIGHT,
  KeyQ: CONTROL_KEY.UP,
  KeyE: CONTROL_KEY.DOWN,
};

// 记录已按下键，防止浏览器 keydown 连发导致重复 press。
const pressedKeyboard = new Set();

const goBack = () => {
  router.push('/devices');
};

const pressKey = (keyId) => {
  try {
    // 运动键按下后进入持续控制状态，由通信层按周期发送V2全轴帧。
    uranStore.pressMovement(keyId);
    showControlToast(`${getControlLabel(keyId)}: 按下`);
  } catch (error) {
    console.error('[ControlView] press key failed', error);
  }
};

const releaseKey = (keyId) => {
  try {
    // 释放对应运动键，通信层会将对应轴值恢复到当前输入态。
    uranStore.releaseMovement(keyId);
    showControlToast(`${getControlLabel(keyId)}: 释放`);
  } catch (error) {
    console.error('[ControlView] release key failed', error);
  }
};

const sendFuncA = () => {
  uranStore.sendFunctionA();
  showControlToast('功能A');
};
const sendFuncB = () => {
  uranStore.sendFunctionB();
  showControlToast('功能B');
};
const openButtonSettings = () => {
  window.dispatchEvent(new CustomEvent('uran-open-button-settings'));
};
const formatSpeedRaw = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0';
  return String(Math.max(0, Math.min(32767, Math.round(n))));
};

const selectSpeedAxis = (axis) => {
  uranStore.setSelectedSpeedAxis(axis);
};

const resolveDefaultChannelId = () => {
  const type = String(activeDeviceRecord.value?.type || '').toLowerCase();
  if (type.includes('dog') || type.includes('cyberdog')) {
    return 'cyberdog_main';
  }
  return 'infra1';
};

const resolveInitialChannelId = () => {
  const fromRoute = String(route.query.channelId || '').trim();
  const options = channelSelectOptions.value;

  if (fromRoute) {
    if (options.includes(fromRoute)) {
      return fromRoute;
    }
  }

  return resolveDefaultChannelId();
};

const syncRouteChannelQuery = async (channelId) => {
  const normalized = String(channelId || '').trim();
  const current = String(route.query.channelId || '').trim();
  if (normalized === current) {
    return;
  }

  const nextQuery = {
    ...route.query,
    ...(normalized ? { channelId: normalized } : {}),
  };
  if (!normalized) {
    delete nextQuery.channelId;
  }

  await router.replace({ path: route.path, query: nextQuery });
};

const openChannelSelector = () => {
  channelDraftId.value = String(selectedChannelId.value || '').trim() || resolveDefaultChannelId();
  channelSelectorVisible.value = true;
};

const closeChannelSelector = () => {
  channelSelectorVisible.value = false;
};

const applyChannelChange = async () => {
  const nextChannel = normalizedChannelDraft.value;
  if (!nextChannel) {
    return;
  }

  selectedChannelId.value = nextChannel;
  await syncRouteChannelQuery(nextChannel);
  closeChannelSelector();
  showControlToast(`图传通道: ${nextChannel}`);

  if (webrtcConnected.value || webrtc) {
    await startWebRTC();
  }
};

const stopWebRTC = () => {
  detachVideoEvents();
  if (videoElement.value) {
    videoElement.value.srcObject = null;
  }
  webrtc?.stop();
  webrtc = null;
  hasRemoteStream.value = false;
  webrtcConnected.value = false;
};

const startWebRTC = async () => {
  if (webrtcStarting.value || !session.value?.terminalId || !activeDeviceId.value) return;

  webrtcStarting.value = true;
  hasRemoteStream.value = false;
  webrtcConnected.value = Boolean(webrtc);
  try {
    // 重建前先停旧实例，避免重复监听信令。
    stopWebRTC();
    webrtc = new UranWebRTC(
      {
        apiBaseUrl: uranStore.apiBaseUrl,
        tenantId: session.value.tenantId,
        token: session.value.token,
      },
      activeDeviceId.value,
      {
        channelId: String(selectedChannelId.value || '').trim() || resolveDefaultChannelId(),
        //机器狗cyberdog_main
        
        /*无人机
          color
          depth
          infra1
          infra2
          aligned_depth */
        waitIceGatheringBeforeOffer: true,
        iceGatheringTimeoutMs: 5000,
      },
    );

    const remoteStream = webrtc.getStream();
    remoteStream.onaddtrack = () => {
      updateRemoteStreamState();
    };
    remoteStream.onremovetrack = () => {
      updateRemoteStreamState();
    };

    await webrtc.startAsOfferer();
    webrtcConnected.value = true;

    if (videoElement.value) {
      // 远端媒体流绑定到 video 元素进行播放。
      videoElement.value.srcObject = remoteStream;
      videoElement.value.addEventListener('loadedmetadata', onVideoLoadedMetadata);
      videoElement.value.addEventListener('playing', onVideoPlaying);
      try {
        await videoElement.value.play();
      } catch (error) {
        console.warn('[ControlView] video play() rejected:', error);
      }
      updateRemoteStreamState();
    }
  } catch (error) {
    console.error('[ControlView] Start WebRTC failed:', error);
    webrtcConnected.value = false;
  } finally {
    webrtcStarting.value = false;
  }
};

const toggleWebRTC = async () => {
  if (webrtcStarting.value) return;
  if (webrtcConnected.value || webrtc) {
    stopWebRTC();
    return;
  }
  await startWebRTC();
};

const onButtonSettingsVisibility = (event) => {
  const visible = Boolean(event?.detail?.visible);
  buttonSettingsVisible.value = visible;
  if (!visible) {
    return;
  }

  // 弹窗打开时立即释放所有正在按下的运动键，避免后台继续发控制。
  pressedKeyboard.forEach((code) => {
    const keyId = keyMap[code];
    if (keyId) {
      releaseKey(keyId);
    }
  });
  pressedKeyboard.clear();
};

const onKeyDown = (event) => {
  if (buttonSettingsVisible.value) {
    return;
  }

  if (event.code === 'Escape' || event.code === 'BrowserBack') {
    goBack();
    return;
  }

  const keyId = keyMap[event.code];
  if (!keyId) return;
  // 已按下则不重复发送 press。
  if (pressedKeyboard.has(event.code)) return;

  pressedKeyboard.add(event.code);
  pressKey(keyId);
};

const onKeyUp = (event) => {
  if (buttonSettingsVisible.value) {
    return;
  }

  const keyId = keyMap[event.code];
  if (!keyId) return;

  pressedKeyboard.delete(event.code);
  releaseKey(keyId);
};

onMounted(async () => {
  // 控制页进入时若全局通信未就绪，先补做初始化。
  if (!uranStore.initialized) {
    await uranStore.initialize();
  }

  await syncActionLabels();

  // 设备选择策略：
  // 1) 路由带 deviceId 且存在于列表，使用该设备。
  // 2) 路由未带/无效时，自动选择第一个可用设备（优先 online）。
  const resolvedDeviceId = await resolveControlDeviceId();
  if (!resolvedDeviceId) {
    window.dispatchEvent(new CustomEvent('uran-control-entry-blocked'));
    await router.replace('/devices');
    return;
  }
  activeDeviceId.value = resolvedDeviceId;
  await uranStore.connectDevice(resolvedDeviceId);

  const initialChannelId = resolveInitialChannelId();
  selectedChannelId.value = initialChannelId;
  channelDraftId.value = initialChannelId;
  await syncRouteChannelQuery(initialChannelId);

  // 绑定键盘输入。
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('uran-button-settings-visibility', onButtonSettingsVisibility);
  if (window.uranApi?.onUartButtonAction) {
    removeUartButtonActionListener = window.uranApi.onUartButtonAction(onUartButtonAction);
  }
});

onUnmounted(() => {
  // 页面离开时对仍处于按下状态的键补发 release。
  pressedKeyboard.forEach((code) => {
    const keyId = keyMap[code];
    if (keyId) {
      releaseKey(keyId);
    }
  });

  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('uran-button-settings-visibility', onButtonSettingsVisibility);
  if (typeof removeUartButtonActionListener === 'function') {
    removeUartButtonActionListener();
    removeUartButtonActionListener = null;
  }
  if (commandToastTimer) {
    clearTimeout(commandToastTimer);
    commandToastTimer = null;
  }
  stopWebRTC();

  // 主动断开控制 WS，避免后台保留无效控制会话。
  uranStore.disconnectDevice();
});
</script>

<style scoped>
.control-view-fullscreen {
  position: absolute;
  inset: 0;
  background: #000;
  overflow: hidden;
  color: white;
  z-index: 5000;
}

.video-layer {
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
}

.fullscreen-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.video-placeholder {
  position: absolute;
  text-align: center;
  color: rgba(255, 255, 255, 0.9);
  background: rgba(0, 0, 0, 0.42);
  border: 1px solid rgba(126, 211, 255, 0.35);
  border-radius: 12px;
  padding: 14px 16px;
  min-width: 300px;
}

.placeholder-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}

.sub-text {
  margin: 8px 0 0;
  color: #b7c9d8;
  font-size: 0.9em;
}

.placeholder-btn {
  margin-top: 12px;
  border: 1px solid rgba(126, 211, 255, 0.75);
  border-radius: 7px;
  background: rgba(24, 71, 104, 0.78);
  color: #e9f6ff;
  padding: 7px 12px;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.placeholder-btn:hover {
  background: rgba(34, 93, 132, 0.85);
  border-color: rgba(160, 229, 255, 0.95);
}

.placeholder-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.hud-top {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 52px;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.9), transparent);
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 12px;
  box-sizing: border-box;
}

.hud-group {
  display: flex;
  gap: 6px;
  align-items: center;
}

.back-btn,
.hud-btn,
.control-speed-card {
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.45);
  color: white;
  padding: 6px 9px;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}

.back-btn:hover,
.hud-btn:hover,
.control-speed-card:hover {
  border-color: rgba(126, 211, 255, 0.8);
  background: rgba(36, 74, 102, 0.72);
}

.back-btn:focus,
.back-btn:focus-visible,
.hud-btn:focus,
.hud-btn:focus-visible,
.control-speed-card:focus,
.control-speed-card:focus-visible,
.back-btn.uart-focus-active,
.back-btn.uart-focus-target,
.hud-btn.uart-focus-active,
.hud-btn.uart-focus-target,
.control-speed-card.uart-focus-active,
.control-speed-card.uart-focus-target {
  outline: none;
  border-color: var(--focus-border-strong, #56b7ff);
  background: var(--focus-bg, linear-gradient(180deg, rgba(229, 245, 255, 0.98) 0%, rgba(196, 227, 249, 0.98) 100%));
  box-shadow: var(--focus-shadow, 0 0 0 2px rgba(86, 183, 255, 0.62), 0 0 0 5px rgba(59, 130, 246, 0.2), 0 10px 20px rgba(15, 49, 80, 0.3));
  color: var(--focus-text, #17314a);
  transform: translateY(-1px);
}

.back-btn:active,
.hud-btn:active,
.control-speed-card:active {
  border-color: #9be1ff;
  background: linear-gradient(180deg, rgba(73, 146, 197, 0.96) 0%, rgba(49, 109, 153, 0.96) 100%);
  transform: translateY(1px);
}

.hud-btn:disabled,
.control-speed-card:disabled,
.back-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.device-info {
  display: flex;
  flex-direction: column;
}

.device-name {
  font-size: 0.95em;
  font-weight: bold;
}

.device-sub {
  color: #c5d7e3;
  font-size: 0.75em;
}

.hud-bottom {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  min-height: 120px;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.9), transparent);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: stretch;
  padding: 10px 14px;
  box-sizing: border-box;
  gap: 8px;
}

.telemetry-panel {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.t-item {
  display: flex;
  flex-direction: column;
}

.control-speed-card {
  min-width: 96px;
  text-align: left;
}

.telemetry-readonly-card {
  min-width: 132px;
  max-width: 260px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 7px;
  background: rgba(0, 0, 0, 0.34);
  padding: 8px 10px;
}

.telemetry-position-card {
  max-width: 320px;
}

.control-speed-card.active {
  border-color: rgba(126, 211, 255, 0.95);
  background: linear-gradient(180deg, rgba(42, 95, 133, 0.92) 0%, rgba(27, 64, 95, 0.92) 100%);
  box-shadow: 0 0 0 2px rgba(126, 211, 255, 0.36);
}

.t-item .value {
  font-size: 1.35em;
  font-weight: bold;
  font-family: monospace;
  line-height: 1;
}

.t-item .label {
  font-size: 0.8em;
  color: #bdc3c7;
}

.t-item.battery .value {
  color: #2ecc71;
}

.t-item.battery.low .value {
  color: #e74c3c;
}

.control-speed-card .value {
  color: #9ddcff;
}

.telemetry-readonly-card .value {
  color: #d9eeff;
  font-size: 1.05em;
  line-height: 1.25;
  word-break: break-word;
}

.telemetry-readonly-card .label {
  color: #9fc3dc;
}

.speed-hint {
  color: #d4e6f2;
  font-size: 0.82em;
}

.control-command-toast {
  position: absolute;
  right: 14px;
  bottom: 14px;
  z-index: 5200;
  min-width: 210px;
  max-width: min(360px, calc(100vw - 28px));
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(126, 211, 255, 0.55);
  background: linear-gradient(180deg, rgba(9, 26, 41, 0.95) 0%, rgba(7, 21, 34, 0.95) 100%);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.35), 0 0 0 2px rgba(126, 211, 255, 0.2);
}

.toast-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 6px;
  background: #7ed3ff;
  box-shadow: 0 0 8px rgba(126, 211, 255, 0.75);
  flex: 0 0 8px;
}

.toast-content {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.toast-title {
  font-size: 11px;
  color: #9ed9ff;
  letter-spacing: 0.4px;
}

.toast-label {
  font-size: 13px;
  color: #f0f8ff;
  line-height: 1.3;
  word-break: break-word;
}

.control-toast-fade-enter-active,
.control-toast-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.control-toast-fade-enter-from,
.control-toast-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

.channel-modal-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 5, 10, 0.65);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 5300;
  padding: 16px;
  box-sizing: border-box;
}

.channel-modal {
  width: 100%;
  max-width: 400px;
  background: rgba(12, 28, 40, 0.92);
  backdrop-filter: blur(8px);
  border-radius: 20px;
  border: 1px solid rgba(90, 170, 230, 0.25);
  box-shadow: 0 20px 35px -8px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(0, 160, 255, 0.1) inset;
  padding: 22px 24px 24px;
  color: #e3f0fa;
  transition: all 0.2s ease;
}

.channel-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.channel-modal-header h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: #ffffff;
  text-shadow: 0 1px 2px rgba(0,0,0,0.2);
}

.channel-close {
  background: transparent;
  border: none;
  width: 32px;
  height: 32px;
  border-radius: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9fbcd6;
  cursor: pointer;
  transition: all 0.2s;
  padding: 0;
}

.channel-close:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
}

.channel-close svg {
  display: block;
}
.channel-select-wrap {
  margin-bottom: 28px;
}

.select-icon-wrapper {
  display: flex;
  align-items: center;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 14px;
  border: 1px solid rgba(110, 180, 240, 0.2);
  padding: 4px 8px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.select-icon-wrapper:focus-within {
  border-color: #4da3e0;
  box-shadow: 0 0 0 3px rgba(77, 163, 224, 0.2);
  background: rgba(0, 0, 0, 0.3);
}

.channel-select {
  flex: 1;
  background: transparent;
  border: none;
  padding: 12px 6px;
  font-size: 1rem;
  font-weight: 500;
  color: #f0f7ff;
  outline: none;
  cursor: pointer;
  width: 100%;
}

.channel-select option {
  background: #142b3c;
  color: #e0edf5;
  padding: 8px;
}

.channel-hint-minimal {
  margin: 10px 0 0 12px;
  font-size: 0.75rem;
  color: #7e9eb5;
  letter-spacing: 0.3px;
}

.channel-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.btn-cancel {
  background: transparent;
  border: none;
  padding: 10px 18px;
  border-radius: 40px;
  font-size: 0.95rem;
  font-weight: 500;
  color: #b1cde0;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-cancel:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.05);
}

.btn-primary {
  background: linear-gradient(145deg, #1d5278 0%, #123a56 100%);
  border: 1px solid rgba(80, 170, 240, 0.5);
  padding: 10px 24px;
  border-radius: 40px;
  font-size: 0.95rem;
  font-weight: 600;
  color: #ffffff;
  cursor: pointer;
  box-shadow: 0 6px 12px rgba(0, 20, 40, 0.3);
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 6px;
}

.btn-primary:hover:not(:disabled) {
  background: linear-gradient(145deg, #246696 0%, #184e74 100%);
  border-color: #7ac4ff;
  box-shadow: 0 8px 16px rgba(0, 30, 60, 0.4);
  transform: translateY(-1px);
}

.btn-primary:active:not(:disabled) {
  transform: translateY(1px);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.3);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
  transform: none;
}

.loading-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: #a0d4ff;
  display: inline-block;
  margin-right: 4px;
  animation: pulse 1.2s infinite ease-in-out;
}

@keyframes pulse {
  0%, 100% { opacity: 0.4; transform: scale(0.9); }
  50% { opacity: 1; transform: scale(1.1); }
}

.channel-modal-fade-enter-active,
.channel-modal-fade-leave-active {
  transition: opacity 0.22s ease;
}
.channel-modal-fade-enter-from,
.channel-modal-fade-leave-to {
  opacity: 0;
}
</style>
