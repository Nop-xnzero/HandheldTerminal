<template>
  <div class="planning-page">
    <div class="planning-header task-card" tabindex="0">
      <div class="header-title-wrap">
        <h2>任务规划控制台</h2>
      </div>
      <div class="header-actions">
        <span class="status-chip" :class="statusClass">{{ statusText }}</span>
        <div class="mobile-view-switch filter-item" role="tablist" aria-label="紧凑视图切换">
          <button
            class="switch-btn"
            :class="{ active: panelViewMode === 'map' }"
            @click="setPanelViewMode('map')"
            type="button"
          >
            地图
          </button>
          <button
            class="switch-btn"
            :class="{ active: panelViewMode === 'panel' }"
            @click="setPanelViewMode('panel')"
            type="button"
          >
            面板
          </button>
        </div>
      </div>
    </div>

    <div class="planning-layout" :class="layoutClass">
      <aside class="panel left-panel">
        <div class="left-sheet task-card" tabindex="0">
        <section class="control-group">
          <div class="section-title">服务与场景</div>
          <div class="button-row">
            <button class="btn btn-secondary filter-item" @click="reloadAssets" :disabled="loadingAssets">
              <i class="ri-refresh-line"></i>
              {{ loadingAssets ? '加载中...' : '刷新资产' }}
            </button>
            <button class="btn btn-light filter-item" @click="resetView" :disabled="!assets">重置视图</button>
          </div>
          <div class="field-row">
            <label class="field-label">当前场景</label>
            <select
              v-model="selectedScene"
              class="scene-select filter-item"
              :disabled="loadingAssets || availableScenes.length === 0"
              @change="onSceneChange"
            >
              <option v-for="scene in availableScenes" :key="scene" :value="scene">{{ scene }}</option>
            </select>
          </div>
        </section>

        <section class="control-group">
          <div class="section-title">机器人初始化配置</div>
          <div class="button-row">
            <button class="btn btn-light filter-item" @click="loadRobotConfig" :disabled="loadingRobotConfig || !selectedScene">
              {{ loadingRobotConfig ? '读取中...' : '读取配置' }}
            </button>
            <button class="btn btn-primary filter-item" @click="saveRobotConfig" :disabled="savingRobotConfig || !canSaveRobotConfig">
              {{ savingRobotConfig ? '保存中...' : '保存配置' }}
            </button>
          </div>
          <div class="field-row">
            <label class="field-label">机器狗数量</label>
            <input
              class="scene-select filter-item robot-count-input"
              type="number"
              min="1"
              max="16"
              step="1"
              :value="robotConfigDraft.robotCount"
              @input="onRobotCountInput"
            />
          </div>
          <ol class="list-box robot-config-list">
            <li v-for="slot in robotConfigSlots" :key="slot.slotId">
              <div class="robot-config-row">
                <div class="robot-config-meta">
                  <strong>{{ slot.slotId }}</strong>
                  <span class="muted">{{ slot.hardwareId }}</span>
                </div>
                <select
                  class="scene-select filter-item robot-anchor-select"
                  :value="slot.anchorNavPointId"
                  @change="updateRobotAnchor(slot.index, $event.target.value)"
                >
                  <option value="">未放置</option>
                  <option v-for="nav in navPointOptions" :key="nav.id" :value="nav.id">{{ nav.id }} {{ nav.name }}</option>
                </select>
              </div>
            </li>
          </ol>
        </section>

        <section class="control-group">
          <div class="section-title">语义能力与模板</div>
          <div class="button-row">
            <button class="btn btn-light filter-item" @click="loadSemanticProviderStatus" :disabled="loadingProviderStatus">
              {{ loadingProviderStatus ? '检查中...' : '检查语义服务' }}
            </button>
          </div>
          <div class="kpi-grid compact-grid">
            <div class="kpi-item">语义启用<strong>{{ semanticProviderView.enabledText }}</strong></div>
            <div class="kpi-item">Provider<strong class="small">{{ semanticProviderView.provider }}</strong></div>
            <div class="kpi-item">依赖状态<strong class="small">{{ semanticProviderView.dependency }}</strong></div>
            <div class="kpi-item">GPU 加速<strong>{{ semanticProviderView.cuda }}</strong></div>
          </div>
          <p class="mode-tip" :class="{ 'warn-tip': !semanticProviderView.enabled }">{{ semanticProviderView.tip }}</p>
          <div class="chip-row" v-if="semanticExamples.length > 0">
            <button
              v-for="example in semanticExamples"
              :key="example"
              class="chip-btn filter-item"
              type="button"
              @click="applySemanticExample(example)"
            >
              {{ example }}
            </button>
          </div>
          <div class="chip-row" v-if="availableTemplates.length > 0">
            <span class="chip-title">模板</span>
            <span
              v-for="template in availableTemplates"
              :key="template.id || template.name || template.label"
              class="chip-tag"
            >
              {{ template.name || template.label || template.id || '未命名模板' }}
            </span>
          </div>
        </section>

        <section class="control-group">
          <div class="section-title">语义任务</div>
          <textarea
            v-model="semanticQuery"
            class="text-area"
            placeholder="例如：巡检二号餐厅"
          ></textarea>
          <div class="button-row">
            <button class="btn btn-success filter-item" @click="submitSemanticPlan" :disabled="!canCreatePlan || !semanticQuery.trim() || semanticSubmitting">
              {{ semanticSubmitting ? '提交中...' : '生成语义规划' }}
            </button>
          </div>
        </section>

        <section class="control-group">
          <div class="section-title">规划摘要</div>
          <div class="button-row">
            <button class="btn btn-primary filter-item" @click="executeCurrentPlan" :disabled="!canExecuteCurrentPlan || executingPlan">
              {{ executingPlan ? '执行中...' : '执行并保存计划' }}
            </button>
            <!-- <button class="btn btn-light filter-item" @click="openCurrentPlanViewer" :disabled="!currentPlan?.plan_id">打开调试 Viewer</button> -->
          </div>
          <div class="kpi-grid">
            <div class="kpi-item">已分配<strong>{{ planSummary.assigned }}</strong></div>
            <div class="kpi-item">未分配<strong>{{ planSummary.unassigned }}</strong></div>
            <div class="kpi-item">总路径<strong>{{ planSummary.totalDistance }}</strong></div>
            <div class="kpi-item">计划 ID<strong class="small">{{ planSummary.planId }}</strong></div>
            <div class="kpi-item">计划场景<strong class="small">{{ planSummary.sceneName }}</strong></div>
          </div>
          <p class="mode-tip" :class="{ 'warn-tip': !planPersistence.saved }">{{ planPersistence.tip }}</p>
        </section>

        <section class="control-group">
          <div class="section-title">机器人路线</div>
          <div v-if="robotPlans.length === 0" class="muted">当前还没有规划结果。</div>
          <div v-for="robot in robotPlans" :key="robot.key" class="robot-item">
            <div class="robot-item-head">
              <span class="robot-color-dot" :style="{ backgroundColor: robot.color }"></span>
              <strong>{{ robot.title }}</strong>
            </div>
            <div class="muted">路径长度：{{ robot.distance }}</div>
            <div class="muted">访问顺序：{{ robot.route }}</div>
          </div>
        </section>
        </div>
      </aside>

      <section class="panel map-panel task-card" tabindex="0">
        <div class="canvas-wrap">
          <canvas
            ref="mapCanvasRef"
            class="planning-canvas"
            @mousemove="onCanvasMouseMove"
            @mousedown="onCanvasMouseDown"
            @click="onCanvasClick"
            @wheel.prevent="onCanvasWheel"
            @touchstart="onCanvasTouchStart"
            @touchmove.prevent="onCanvasTouchMove"
            @touchend="onCanvasTouchEnd"
            @touchcancel="onCanvasTouchEnd"
          ></canvas>
        </div>

        <div class="legend-row">
          <span><i class="dot dot-boundary"></i>场景边界</span>
          <span><i class="dot dot-area"></i>建筑/用地</span>
          <span><i class="dot dot-substation"></i>变电站</span>
          <span><i class="dot dot-route"></i>路网</span>
          <span><i class="dot dot-nav"></i>任务点</span>
          <span><i class="dot dot-selected"></i>已选任务点</span>
          <span><i class="dot dot-plan1"></i>slot_01</span>
          <span><i class="dot dot-plan2"></i>slot_02</span>
          <span><i class="dot dot-plan3"></i>slot_03</span>
        </div>

        <div class="map-top-controls">
          <div class="map-toolbar-panel">
            <span class="map-toolbar-title">图层显示</span>
            <div class="map-toolbar">
              <button class="map-layer-toggle" :class="{ active: layerVisibility.areas }" @click="toggleLayer('areas')">区域</button>
              <button class="map-layer-toggle" :class="{ active: layerVisibility.routes }" @click="toggleLayer('routes')">路网</button>
              <button class="map-layer-toggle" :class="{ active: layerVisibility.nav }" @click="toggleLayer('nav')">任务点</button>
              <button class="map-layer-toggle" :class="{ active: layerVisibility.plan }" @click="toggleLayer('plan')">规划线</button>
              <button class="map-layer-toggle" :class="{ active: layerVisibility.anchors }" @click="toggleLayer('anchors')">机器人锚点</button>
            </div>
          </div>

          <section class="map-plan-console" tabindex="0">
            <div class="map-plan-header-row">
              <div class="map-mode-switch" role="tablist" aria-label="地图规划模式">
                <button
                  class="map-mode-btn"
                  :class="{ active: mode === 'manual' }"
                  type="button"
                  @click="setMode('manual')"
                >
                  手选任务点
                </button>
                <button
                  class="map-mode-btn"
                  :class="{ active: mode === 'polygon' }"
                  type="button"
                  @click="setMode('polygon')"
                >
                  框选范围
                </button>
              </div>
              <span class="map-mode-state">
                {{ mode === 'manual' ? `已选任务点 ${selectedNavIds.length}` : `范围顶点 ${polygonVertices.length}` }}
              </span>
            </div>

            <div class="map-plan-workbench">
              <div class="map-plan-actions">
                <button
                  v-if="mode === 'manual'"
                  class="btn btn-success map-plan-btn"
                  @click="submitManualPlan"
                  :disabled="!canCreatePlan || manualSubmitting"
                >
                  {{ manualSubmitting ? '提交中...' : '生成手选规划' }}
                </button>
                <button
                  v-else
                  class="btn btn-success map-plan-btn"
                  @click="submitPolygonPlan"
                  :disabled="!canCreatePlan || polygonVertices.length < 3 || polygonSubmitting"
                >
                  {{ polygonSubmitting ? '提交中...' : '生成范围规划' }}
                </button>

                <button
                  v-if="mode === 'manual'"
                  class="btn btn-light map-plan-btn"
                  @click="clearSelection"
                  :disabled="selectedNavIds.length === 0"
                >
                  清空手选
                </button>
                <button
                  v-else
                  class="btn btn-light map-plan-btn"
                  @click="clearPolygon"
                  :disabled="polygonVertices.length === 0"
                >
                  清空范围
                </button>
              </div>

              <div class="map-point-preview">
                <div class="map-point-preview-title">{{ mode === 'manual' ? '已选任务点明细' : '范围顶点明细' }}</div>
                <ol class="map-inline-list" v-if="mode === 'manual'">
                  <li v-if="selectedNavItems.length === 0" class="muted">尚未选择任务点</li>
                  <li v-for="item in selectedNavItems" :key="item.id">{{ item.id }} {{ item.name }}</li>
                </ol>
                <ol class="map-inline-list" v-else>
                  <li v-if="polygonVertices.length === 0" class="muted">尚未绘制范围顶点</li>
                  <li v-for="(vertex, index) in polygonVertices" :key="`v-${index}`">
                    P{{ index + 1 }}: ({{ vertex.x.toFixed(2) }}, {{ vertex.z.toFixed(2) }})
                  </li>
                </ol>
              </div>
            </div>

            <p class="map-plan-tip" :class="{ 'warn-tip': !canCreatePlan }">
              <template v-if="!canCreatePlan">仍有 {{ robotUnplacedCount }} 台机器人未放置，完成锚点配置后才能生成计划。</template>
            </p>
          </section>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useUranStore } from '../stores/uran';

const DEFAULT_FETCH_TIMEOUT = 15000;
const ENV_PLANNER_BASE = typeof __URAN_PLANNER_HTTP_BASE_URL__ === 'string' ? __URAN_PLANNER_HTTP_BASE_URL__.trim() : '';

const uranStore = useUranStore();
const route = useRoute();

const mapCanvasRef = ref(null);

const plannerApiBase = computed(() => resolvePlannerBase());
const statusText = ref('等待加载');
const statusType = ref('info');

const assets = ref(null);
const currentPlan = ref(null);
const selectedScene = ref('');

const mode = ref('manual');
const panelViewMode = ref('map');
const selectedNavIds = ref([]);
const polygonVertices = ref([]);
const hoveredNavId = ref('');
const semanticQuery = ref('');

const loadingAssets = ref(false);
const manualSubmitting = ref(false);
const polygonSubmitting = ref(false);
const semanticSubmitting = ref(false);
const executingPlan = ref(false);
const loadingProviderStatus = ref(false);
const loadingRobotConfig = ref(false);
const savingRobotConfig = ref(false);

const providerStatus = ref(null);
const robotConfigDraft = ref({
  robotCount: 3,
  robots: [],
});

const layerVisibility = reactive({
  areas: true,
  routes: true,
  nav: true,
  plan: true,
  anchors: true,
  boundary: true,
});

const mapState = reactive({
  bounds: null,
  view: {
    zoom: 1,
    minZoom: 1,
    maxZoom: 8,
    centerX: 0,
    centerZ: 0,
  },
  drag: {
    active: false,
    moved: false,
    justDragged: false,
    startClientX: 0,
    startClientY: 0,
    startCenterX: 0,
    startCenterZ: 0,
  },
  touch: {
    mode: '',
    moved: false,
    startClientX: 0,
    startClientY: 0,
    lastClientX: 0,
    lastClientY: 0,
    startCenterX: 0,
    startCenterZ: 0,
    pinchStartDistance: 0,
    pinchStartZoom: 1,
    pinchAnchorLocal: null,
    suppressClick: false,
  },
});

const statusClass = computed(() => {
  if (statusType.value === 'error') return 'error';
  if (statusType.value === 'success') return 'success';
  return 'info';
});

const layoutClass = computed(() => `view-${panelViewMode.value}`);

const availableScenes = computed(() => {
  const scenes = assets.value?.available_scenes;
  return Array.isArray(scenes) ? scenes : [];
});

const navPointOptions = computed(() => {
  const list = Array.isArray(assets.value?.nav_points) ? assets.value.nav_points : [];
  return [...list].sort((left, right) => String(left.id || '').localeCompare(String(right.id || '')));
});

const availableTemplates = computed(() => {
  return Array.isArray(assets.value?.available_templates) ? assets.value.available_templates : [];
});

const semanticExamples = computed(() => {
  const examples = Array.isArray(assets.value?.semantic_examples) ? assets.value.semantic_examples : [];
  return examples
    .map((item) => (typeof item === 'string' ? item : item?.query || item?.text || item?.label || ''))
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .slice(0, 8);
});

const robotConfigSlots = computed(() => {
  const count = Math.max(1, Math.min(16, Number(robotConfigDraft.value?.robotCount) || 1));
  const robots = Array.isArray(robotConfigDraft.value?.robots) ? robotConfigDraft.value.robots : [];
  return Array.from({ length: count }, (_, index) => {
    const raw = robots[index] || {};
    const slotId = raw.slotId || raw.planning_slot_id || `slot_${String(index + 1).padStart(2, '0')}`;
    const hardwareId = raw.hardwareId || raw.hardware_id || `cyberdog2_${String(index + 1).padStart(2, '0')}`;
    return {
      index,
      slotId,
      hardwareId,
      anchorNavPointId: String(raw.anchorNavPointId || raw.anchor_nav_point_id || '').trim(),
    };
  });
});

const robotUnplacedCount = computed(() => {
  return robotConfigSlots.value.filter((slot) => !slot.anchorNavPointId).length;
});

const canSaveRobotConfig = computed(() => {
  const count = Number(robotConfigDraft.value?.robotCount) || 0;
  return count > 0 && count <= 16 && Boolean(selectedScene.value);
});

const semanticProviderView = computed(() => {
  const source = providerStatus.value || {};
  const enabled = Boolean(source.enabled);
  const provider = String(source.provider || 'unknown');
  const dependency = String(source.dependency_status || 'unknown');
  const cudaAvailable = Boolean(source?.local_transformers?.cuda_available);
  return {
    enabled,
    enabledText: enabled ? '已启用' : '未启用',
    provider,
    dependency,
    cuda: cudaAvailable ? '可用' : '不可用',
    tip: enabled
      ? `语义服务可用，当前 provider: ${provider}`
      : '语义服务未启用，可先进行手选/框选规划',
  };
});

const canCreatePlan = computed(() => {
  if (!assets.value) {
    return false;
  }
  return Boolean(assets.value?.robot_config?.all_robots_placed);
});

const canExecuteCurrentPlan = computed(() => {
  if (!currentPlan.value?.plan_id) {
    return false;
  }
  return !currentPlan.value?.persistence?.saved;
});

const planPersistence = computed(() => {
  const persistence = currentPlan.value?.persistence || {};
  if (!currentPlan.value?.plan_id) {
    return {
      saved: false,
      tip: '当前无计划。先创建预览计划，再执行保存。',
    };
  }
  if (persistence.saved) {
    const savedAt = persistence.saved_at ? `，保存时间 ${persistence.saved_at}` : '';
    const outputDir = persistence.output_dir ? `，输出目录 ${persistence.output_dir}` : '';
    return {
      saved: true,
      tip: `该计划已保存${savedAt}${outputDir}`,
    };
  }
  return {
    saved: false,
    tip: '该计划当前为预览结果（未落盘），请点击“执行并保存计划”。',
  };
});

const selectedNavItems = computed(() => {
  const navList = assets.value?.nav_points || [];
  return [...selectedNavIds.value]
    .sort()
    .map((id) => navList.find((item) => item.id === id))
    .filter(Boolean);
});

const planSummary = computed(() => {
  const summary = currentPlan.value?.summary;
  if (!summary) {
    return {
      assigned: '0',
      unassigned: '0',
      totalDistance: '0 m',
      planId: '-',
      sceneName: String(selectedScene.value || '-'),
    };
  }

  return {
    assigned: String(summary.assigned_count || 0),
    unassigned: String(summary.unassigned_count || 0),
    totalDistance: `${Number(summary.total_distance_m || 0).toFixed(1)} m`,
    planId: String(currentPlan.value?.plan_id || '-'),
    sceneName: String(currentPlan.value?.scene_name || selectedScene.value || '-'),
  };
});

const robotPlans = computed(() => {
  const list = currentPlan.value?.robots || [];
  return list.map((robot, index) => {
    const names = (robot.route_nav_points || []).map((item) => item.name).join(' -> ');
    return {
      key: `${robot.planning_slot_id || 'slot'}-${robot.hardware_id || index}`,
      title: `${robot.planning_slot_id || 'slot'} / ${robot.hardware_id || 'unknown'}`,
      distance: `${Number(robot.total_distance_with_home_m || 0).toFixed(1)} m`,
      route: names || '未分配目标',
      color: robot.color || '#4f6f94',
    };
  });
});

function setStatus(text, type = 'info') {
  statusText.value = text;
  statusType.value = type;
}

async function setPanelViewMode(nextMode) {
  panelViewMode.value = nextMode === 'panel' ? 'panel' : 'map';
  if (panelViewMode.value === 'map') {
    await nextTick();
    resizeCanvas();
    updateCursor();
  }
}

function normalizeBaseUrl(input) {
  const text = String(input || '').trim();
  if (!text) return '';
  const withProtocol = text.includes('://') ? text : `http://${text}`;
  try {
    const parsed = new URL(withProtocol);
    parsed.pathname = '/';
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString().replace(/\/$/, '');
  } catch (_) {
    return '';
  }
}

function firstNonEmptyString(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

function resolvePlannerBaseFromRegistration() {
  const registration = uranStore.registration || {};
  const planner = registration.planner || {};

  const candidate = firstNonEmptyString(
    planner.apiBaseUrl,
  );

  return normalizeBaseUrl(candidate);
}

function resolvePlannerBase() {
  const fromRegistration = resolvePlannerBaseFromRegistration();
  if (fromRegistration) {
    return fromRegistration;
  }

  if (ENV_PLANNER_BASE) {
    return normalizeBaseUrl(ENV_PLANNER_BASE);
  }

  return 'https://www.yuanshen.com/';
}

function buildApiUrl(pathname) {
  return new URL(pathname, `${plannerApiBase.value}/`).toString();
}

function buildPathWithQuery(pathname, query = {}) {
  const search = new URLSearchParams();
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      return;
    }
    search.set(key, String(value));
  });
  const queryText = search.toString();
  return queryText ? `${pathname}?${queryText}` : pathname;
}

function normalizeRobotCount(value, fallback = 3) {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return Math.max(1, Math.min(16, Math.round(fallback)));
  }
  return Math.max(1, Math.min(16, Math.round(n)));
}

function buildDefaultRobotSlot(index, raw = {}) {
  const slotIndex = index + 1;
  return {
    index,
    slotId: String(raw.slotId || raw.planning_slot_id || `slot_${String(slotIndex).padStart(2, '0')}`),
    hardwareId: String(raw.hardwareId || raw.hardware_id || `cyberdog2_${String(slotIndex).padStart(2, '0')}`),
    displayName: String(raw.displayName || raw.display_name || `机器狗 ${slotIndex}`),
    anchorNavPointId: String(
      raw.anchorNavPointId
      || raw.anchor_nav_point_id
      || raw.start_nav_point_id
      || raw.home_nav_point_id
      || '',
    ).trim(),
  };
}

function normalizeRobotConfigDraft(input, fallbackCount = 3) {
  const source = input && typeof input === 'object' ? input : {};
  const list = Array.isArray(source.robots) ? source.robots : [];
  const count = normalizeRobotCount(source.robotCount ?? source.robot_count ?? list.length, fallbackCount);
  const robots = Array.from({ length: count }, (_, index) => buildDefaultRobotSlot(index, list[index] || {}));
  return {
    robotCount: count,
    robots,
  };
}

function setRobotConfigDraftFromSource(source) {
  const fallbackCount = assets.value?.robots?.length || robotConfigDraft.value.robotCount || 3;
  robotConfigDraft.value = normalizeRobotConfigDraft(source, fallbackCount);
}

function onRobotCountInput(event) {
  const value = event?.target?.value;
  const nextCount = normalizeRobotCount(value, robotConfigDraft.value.robotCount);
  const current = Array.isArray(robotConfigDraft.value.robots) ? robotConfigDraft.value.robots : [];
  const nextRobots = Array.from({ length: nextCount }, (_, index) => buildDefaultRobotSlot(index, current[index] || {}));
  robotConfigDraft.value = {
    robotCount: nextCount,
    robots: nextRobots,
  };
}

function updateRobotAnchor(index, anchorNavPointId) {
  const next = robotConfigSlots.value.map((slot) => ({
    index: slot.index,
    slotId: slot.slotId,
    hardwareId: slot.hardwareId,
    anchorNavPointId: slot.index === index ? String(anchorNavPointId || '').trim() : slot.anchorNavPointId,
  }));
  robotConfigDraft.value = {
    robotCount: next.length,
    robots: next,
  };
}

async function fetchJson(pathname, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_FETCH_TIMEOUT);
  try {
    const response = await fetch(buildApiUrl(pathname), {
      ...options,
      signal: controller.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (_) {
      payload = null;
    }

    if (!response.ok) {
      const detail = payload?.detail || payload?.message || `请求失败: ${response.status}`;
      throw new Error(detail);
    }
    return payload;
  } finally {
    clearTimeout(timeout);
  }
}

async function loadSemanticProviderStatus({ silent = false } = {}) {
  loadingProviderStatus.value = true;
  try {
    const payload = await fetchJson('/api/planner/interactive/semantic/provider-status');
    providerStatus.value = payload || null;
    if (!silent) {
      setStatus('语义服务状态已刷新', 'success');
    }
  } catch (error) {
    providerStatus.value = null;
    if (!silent) {
      setStatus(`语义服务检查失败: ${error.message}`, 'error');
    }
  } finally {
    loadingProviderStatus.value = false;
  }
}

async function loadRobotConfig({ silent = false } = {}) {
  if (!selectedScene.value) {
    if (!silent) {
      setStatus('当前场景为空，无法读取机器人配置', 'error');
    }
    return;
  }

  loadingRobotConfig.value = true;
  try {
    const payload = await fetchJson(buildPathWithQuery('/api/planner/interactive/robots/config', {
      scene: selectedScene.value,
    }));
    setRobotConfigDraftFromSource(payload);
    if (assets.value) {
      assets.value = {
        ...assets.value,
        robot_config: payload,
      };
    }
    if (!silent) {
      setStatus(`机器人配置已加载 (${selectedScene.value})`, 'success');
    }
  } catch (error) {
    if (!silent) {
      setStatus(`读取机器人配置失败: ${error.message}`, 'error');
    }
  } finally {
    loadingRobotConfig.value = false;
  }
}

async function saveRobotConfig() {
  if (!canSaveRobotConfig.value) {
    setStatus('请先选择场景并确认机器狗数量', 'error');
    return;
  }

  const robotsPayload = robotConfigSlots.value.map((slot) => ({
    anchor_nav_point_id: slot.anchorNavPointId || null,
  }));

  savingRobotConfig.value = true;
  setStatus('正在保存机器人初始化配置...');
  try {
    await fetchJson('/api/planner/interactive/robots/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scene: selectedScene.value,
        robot_count: robotConfigSlots.value.length,
        robots: robotsPayload,
      }),
    });
    await reloadAssets({ preserveStatus: true });
    await loadRobotConfig({ silent: true });
    setStatus(`机器人配置已保存并刷新 (${selectedScene.value})`, 'success');
  } catch (error) {
    setStatus(`保存机器人配置失败: ${error.message}`, 'error');
  } finally {
    savingRobotConfig.value = false;
  }
}

function applySemanticExample(text) {
  const normalized = String(text || '').trim();
  if (!normalized) {
    return;
  }
  semanticQuery.value = normalized;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getCanvasRect() {
  return mapCanvasRef.value?.getBoundingClientRect();
}

function getCanvasContext() {
  return mapCanvasRef.value?.getContext('2d');
}

function currentScale() {
  if (!mapState.bounds) return 1;
  const rect = getCanvasRect();
  if (!rect) return 1;
  const spanX = mapState.bounds.maxX - mapState.bounds.minX || 1;
  const spanZ = mapState.bounds.maxZ - mapState.bounds.minZ || 1;
  return Math.min(rect.width / spanX, rect.height / spanZ) * 0.92 * mapState.view.zoom;
}

function localToCanvas(x, z) {
  const rect = getCanvasRect();
  const scale = currentScale();
  if (!rect) return { x: 0, y: 0 };
  return {
    x: rect.width / 2 + (x - mapState.view.centerX) * scale,
    y: rect.height / 2 - (z - mapState.view.centerZ) * scale,
  };
}

function canvasToLocal(px, py) {
  const rect = getCanvasRect();
  const scale = currentScale();
  if (!rect || !scale) return { x: 0, z: 0 };
  return {
    x: ((px - rect.width / 2) / scale) + mapState.view.centerX,
    z: ((rect.height / 2 - py) / scale) + mapState.view.centerZ,
  };
}

function nearestNavAtCanvasPoint(px, py, thresholdPx = 14) {
  const navPoints = assets.value?.nav_points || [];
  let best = null;
  navPoints.forEach((nav) => {
    const point = localToCanvas(nav.local_x, nav.local_z);
    const dx = point.x - px;
    const dy = point.y - py;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= thresholdPx && (!best || dist < best.dist)) {
      best = { nav, dist };
    }
  });
  return best?.nav || null;
}

function computeBounds() {
  if (!assets.value) {
    return;
  }
  const padding = 25;
  const boundary = assets.value.world_boundary;
  if (boundary) {
    mapState.bounds = {
      minX: boundary.min_x - padding,
      maxX: boundary.max_x + padding,
      minZ: boundary.min_z - padding,
      maxZ: boundary.max_z + padding,
    };
  } else {
    const xs = [];
    const zs = [];
    (assets.value.nav_points || []).forEach((nav) => {
      xs.push(nav.local_x);
      zs.push(nav.local_z);
    });
    (assets.value.route_segments || []).forEach((segment) => {
      (segment.points || []).forEach((point) => {
        xs.push(point.x);
        zs.push(point.z);
      });
    });
    mapState.bounds = {
      minX: Math.min(...xs) - padding,
      maxX: Math.max(...xs) + padding,
      minZ: Math.min(...zs) - padding,
      maxZ: Math.max(...zs) + padding,
    };
  }

  mapState.view.zoom = 1;
  mapState.view.minZoom = 1;
  mapState.view.maxZoom = 8;
  mapState.view.centerX = (mapState.bounds.minX + mapState.bounds.maxX) / 2;
  mapState.view.centerZ = (mapState.bounds.minZ + mapState.bounds.maxZ) / 2;
}

function resizeCanvas() {
  const canvas = mapCanvasRef.value;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = rect.width * ratio;
  canvas.height = rect.height * ratio;
  const ctx = getCanvasContext();
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  draw();
}

function drawAreaPath(ctx, points) {
  points.forEach((point, index) => {
    const mapped = localToCanvas(point.x, point.z);
    if (index === 0) {
      ctx.moveTo(mapped.x, mapped.y);
    } else {
      ctx.lineTo(mapped.x, mapped.y);
    }
  });
  ctx.closePath();
}

function getAreaStyle(area) {
  switch (area.style_key) {
    case 'building':
      return { fill: 'rgba(224, 214, 201, 0.95)', stroke: 'rgba(150, 130, 103, 0.9)', lineWidth: 1.1 };
    case 'power:substation':
      return { fill: 'rgba(220, 192, 114, 0.22)', stroke: 'rgba(174, 125, 38, 0.86)', lineWidth: 1.2 };
    case 'landuse:forest':
    case 'landuse:orchard':
      return { fill: 'rgba(113, 154, 102, 0.34)', stroke: 'rgba(84, 123, 72, 0.62)', lineWidth: 0.8 };
    case 'landuse:meadow':
    case 'landuse:grass':
    case 'natural:grassland':
    case 'leisure:park':
      return { fill: 'rgba(155, 191, 120, 0.28)', stroke: 'rgba(110, 145, 82, 0.48)', lineWidth: 0.8 };
    default:
      return { fill: 'rgba(190, 208, 169, 0.2)', stroke: 'rgba(120, 143, 99, 0.4)', lineWidth: 0.7 };
  }
}

function drawAreas(ctx) {
  if (!layerVisibility.areas) return;
  (assets.value?.map_areas || []).forEach((area) => {
    const style = getAreaStyle(area);
    ctx.save();
    ctx.beginPath();
    drawAreaPath(ctx, area.outer || []);
    (area.holes || []).forEach((hole) => drawAreaPath(ctx, hole));
    ctx.fillStyle = style.fill;
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = style.lineWidth;
    ctx.fill('evenodd');
    ctx.stroke();
    ctx.restore();
  });
}

function drawBoundary(ctx) {
  if (!layerVisibility.boundary) return;
  const boundary = assets.value?.world_boundary;
  if (!boundary) return;
  const points = [
    localToCanvas(boundary.min_x, boundary.min_z),
    localToCanvas(boundary.max_x, boundary.min_z),
    localToCanvas(boundary.max_x, boundary.max_z),
    localToCanvas(boundary.min_x, boundary.max_z),
  ];
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 98, 70, 0.92)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) {
      ctx.moveTo(point.x, point.y);
    } else {
      ctx.lineTo(point.x, point.y);
    }
  });
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function routeStyle(segment) {
  if (segment.road_type === 'secondary') {
    return { stroke: 'rgba(210, 174, 121, 0.85)', lineWidth: 2.2 };
  }
  if (segment.road_type === 'residential') {
    return { stroke: 'rgba(186, 178, 164, 0.82)', lineWidth: 1.5 };
  }
  return { stroke: 'rgba(122, 112, 94, 0.42)', lineWidth: 1.0 };
}

function drawRoutes(ctx) {
  if (!layerVisibility.routes) return;
  (assets.value?.route_segments || []).forEach((segment) => {
    const points = segment.points || [];
    if (points.length < 2) return;
    const a = localToCanvas(points[0].x, points[0].z);
    const b = localToCanvas(points[1].x, points[1].z);
    const style = routeStyle(segment);
    ctx.save();
    ctx.lineWidth = style.lineWidth;
    ctx.strokeStyle = style.stroke;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  });
}

function drawPlan(ctx) {
  if (!layerVisibility.plan) return;
  const robots = currentPlan.value?.robots || [];
  robots.forEach((robot) => {
    const line = robot.display_route_local_m || [];
    if (!line.length) return;
    ctx.save();
    ctx.strokeStyle = robot.color || '#445f89';
    ctx.lineWidth = 3;
    ctx.beginPath();
    line.forEach((point, index) => {
      const mapped = localToCanvas(point.x, point.z);
      if (index === 0) {
        ctx.moveTo(mapped.x, mapped.y);
      } else {
        ctx.lineTo(mapped.x, mapped.y);
      }
    });
    ctx.stroke();
    ctx.restore();
  });
}

function drawPolygon(ctx) {
  if (!polygonVertices.value.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(201, 95, 53, 0.95)';
  ctx.fillStyle = 'rgba(201, 95, 53, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  polygonVertices.value.forEach((vertex, index) => {
    const mapped = localToCanvas(vertex.x, vertex.z);
    if (index === 0) {
      ctx.moveTo(mapped.x, mapped.y);
    } else {
      ctx.lineTo(mapped.x, mapped.y);
    }
  });
  if (polygonVertices.value.length >= 3) {
    const first = localToCanvas(polygonVertices.value[0].x, polygonVertices.value[0].z);
    ctx.lineTo(first.x, first.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.stroke();

  polygonVertices.value.forEach((vertex) => {
    const mapped = localToCanvas(vertex.x, vertex.z);
    ctx.beginPath();
    ctx.arc(mapped.x, mapped.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#c95f35';
    ctx.fill();
  });
  ctx.restore();
}

function drawNavPoints(ctx) {
  if (!layerVisibility.nav) return;
  (assets.value?.nav_points || []).forEach((nav) => {
    const mapped = localToCanvas(nav.local_x, nav.local_z);
    const selected = selectedNavIds.value.includes(nav.id);

    ctx.beginPath();
    ctx.arc(mapped.x, mapped.y, selected ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = selected ? '#c95f35' : '#2e3745';
    ctx.fill();

    if (hoveredNavId.value === nav.id) {
      ctx.beginPath();
      ctx.arc(mapped.x, mapped.y, 11, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(201, 95, 53, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });
}

function drawRobotAnchors(ctx) {
  if (!layerVisibility.anchors) return;
  (assets.value?.robots || []).forEach((robot) => {
    const start = robot.start_pose?.resolved_local_position_m;
    const home = robot.home_pose?.resolved_local_position_m;
    if (!start || !home) return;

    const startPoint = localToCanvas(start.x, start.z);
    const homePoint = localToCanvas(home.x, home.z);
    const color = robot.planning_slot_id === 'slot_01'
      ? '#d94841'
      : robot.planning_slot_id === 'slot_02'
        ? '#2674f2'
        : '#1a936f';

    ctx.fillStyle = color;
    ctx.fillRect(startPoint.x - 4, startPoint.y - 4, 8, 8);
    ctx.beginPath();
    ctx.arc(homePoint.x, homePoint.y, 6, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
}

function draw() {
  if (!assets.value || !mapState.bounds) return;
  const ctx = getCanvasContext();
  const rect = getCanvasRect();
  if (!ctx || !rect) return;
  ctx.clearRect(0, 0, rect.width, rect.height);
  drawAreas(ctx);
  drawBoundary(ctx);
  drawRoutes(ctx);
  drawPlan(ctx);
  drawPolygon(ctx);
  drawNavPoints(ctx);
  drawRobotAnchors(ctx);
}

function updateCursor() {
  if (!mapCanvasRef.value) return;
  mapCanvasRef.value.style.cursor = mapState.drag.active ? 'grabbing' : 'grab';
}

function applyZoomAtCanvasPoint(px, py, targetZoom) {
  if (!assets.value || !mapState.bounds) {
    return false;
  }
  const nextZoom = clamp(targetZoom, mapState.view.minZoom, mapState.view.maxZoom);
  if (Math.abs(nextZoom - mapState.view.zoom) < 0.000001) {
    return false;
  }

  const localBefore = canvasToLocal(px, py);
  mapState.view.zoom = nextZoom;
  const localAfter = canvasToLocal(px, py);
  mapState.view.centerX += localBefore.x - localAfter.x;
  mapState.view.centerZ += localBefore.z - localAfter.z;
  return true;
}

function handleCanvasTap(clientX, clientY) {
  if (!assets.value) {
    return;
  }
  const rect = getCanvasRect();
  if (!rect) return;

  const px = clientX - rect.left;
  const py = clientY - rect.top;

  if (mode.value === 'manual') {
    const nav = nearestNavAtCanvasPoint(px, py);
    if (!nav) return;
    const exists = selectedNavIds.value.includes(nav.id);
    selectedNavIds.value = exists
      ? selectedNavIds.value.filter((id) => id !== nav.id)
      : [...selectedNavIds.value, nav.id];
    draw();
    return;
  }

  const local = canvasToLocal(px, py);
  polygonVertices.value = [...polygonVertices.value, { x: local.x, z: local.z }];
  draw();
}

function setMode(nextMode) {
  mode.value = nextMode;
  draw();
}

function clearSelection() {
  selectedNavIds.value = [];
  draw();
}

function clearPolygon() {
  polygonVertices.value = [];
  draw();
}

function resetView() {
  if (!assets.value) return;
  computeBounds();
  draw();
}

function toggleLayer(key) {
  layerVisibility[key] = !layerVisibility[key];
  draw();
}

function onCanvasMouseMove(event) {
  if (!assets.value || mapState.drag.active) {
    return;
  }
  const rect = getCanvasRect();
  if (!rect) return;
  const nav = nearestNavAtCanvasPoint(event.clientX - rect.left, event.clientY - rect.top);
  hoveredNavId.value = nav?.id || '';
  draw();
}

function onCanvasMouseDown(event) {
  if (!assets.value || event.button !== 0) {
    return;
  }
  mapState.drag.active = true;
  mapState.drag.moved = false;
  mapState.drag.startClientX = event.clientX;
  mapState.drag.startClientY = event.clientY;
  mapState.drag.startCenterX = mapState.view.centerX;
  mapState.drag.startCenterZ = mapState.view.centerZ;
  updateCursor();
}

function onCanvasClick(event) {
  if (!assets.value) {
    return;
  }

  if (mapState.touch.suppressClick) {
    mapState.touch.suppressClick = false;
    return;
  }

  if (mapState.drag.justDragged) {
    mapState.drag.justDragged = false;
    return;
  }

  handleCanvasTap(event.clientX, event.clientY);
}

function onCanvasWheel(event) {
  if (!assets.value || !mapState.bounds) {
    return;
  }
  const rect = getCanvasRect();
  if (!rect) return;

  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
  const zoomChanged = applyZoomAtCanvasPoint(px, py, mapState.view.zoom * factor);
  if (zoomChanged) {
    draw();
  }
}

function touchDistance(touchA, touchB) {
  const dx = touchA.clientX - touchB.clientX;
  const dy = touchA.clientY - touchB.clientY;
  return Math.sqrt((dx * dx) + (dy * dy));
}

function touchMidpoint(touchA, touchB) {
  return {
    clientX: (touchA.clientX + touchB.clientX) / 2,
    clientY: (touchA.clientY + touchB.clientY) / 2,
  };
}

function beginSingleTouch(touch) {
  mapState.touch.mode = 'single';
  mapState.touch.moved = false;
  mapState.touch.startClientX = touch.clientX;
  mapState.touch.startClientY = touch.clientY;
  mapState.touch.lastClientX = touch.clientX;
  mapState.touch.lastClientY = touch.clientY;
  mapState.touch.startCenterX = mapState.view.centerX;
  mapState.touch.startCenterZ = mapState.view.centerZ;
}

function beginPinchTouch(touchA, touchB) {
  const rect = getCanvasRect();
  if (!rect) {
    return;
  }

  const midpoint = touchMidpoint(touchA, touchB);
  const px = midpoint.clientX - rect.left;
  const py = midpoint.clientY - rect.top;

  mapState.touch.mode = 'pinch';
  mapState.touch.moved = false;
  mapState.touch.lastClientX = midpoint.clientX;
  mapState.touch.lastClientY = midpoint.clientY;
  mapState.touch.pinchStartDistance = Math.max(1, touchDistance(touchA, touchB));
  mapState.touch.pinchStartZoom = mapState.view.zoom;
  mapState.touch.pinchAnchorLocal = canvasToLocal(px, py);
}

function onCanvasTouchStart(event) {
  if (!assets.value || !mapState.bounds) {
    return;
  }

  if (event.touches.length >= 2) {
    beginPinchTouch(event.touches[0], event.touches[1]);
    return;
  }

  if (event.touches.length === 1) {
    beginSingleTouch(event.touches[0]);
  }
}

function onCanvasTouchMove(event) {
  if (!assets.value || !mapState.bounds) {
    return;
  }

  if (event.touches.length >= 2) {
    const touchA = event.touches[0];
    const touchB = event.touches[1];
    if (mapState.touch.mode !== 'pinch') {
      beginPinchTouch(touchA, touchB);
    }

    const rect = getCanvasRect();
    if (!rect) return;

    const midpoint = touchMidpoint(touchA, touchB);
    const px = midpoint.clientX - rect.left;
    const py = midpoint.clientY - rect.top;
    const distance = Math.max(1, touchDistance(touchA, touchB));
    const zoomRatio = distance / Math.max(1, mapState.touch.pinchStartDistance);
    const nextZoom = clamp(
      mapState.touch.pinchStartZoom * zoomRatio,
      mapState.view.minZoom,
      mapState.view.maxZoom,
    );

    mapState.view.zoom = nextZoom;
    const anchor = mapState.touch.pinchAnchorLocal || canvasToLocal(px, py);
    const localAfter = canvasToLocal(px, py);
    mapState.view.centerX += anchor.x - localAfter.x;
    mapState.view.centerZ += anchor.z - localAfter.z;

    if (Math.abs(distance - mapState.touch.pinchStartDistance) > 2) {
      mapState.touch.moved = true;
    }
    if (Math.abs(midpoint.clientX - mapState.touch.lastClientX) > 2 || Math.abs(midpoint.clientY - mapState.touch.lastClientY) > 2) {
      mapState.touch.moved = true;
    }
    mapState.touch.lastClientX = midpoint.clientX;
    mapState.touch.lastClientY = midpoint.clientY;
    draw();
    return;
  }

  if (event.touches.length === 1) {
    const touch = event.touches[0];
    if (mapState.touch.mode !== 'single') {
      beginSingleTouch(touch);
      return;
    }

    const scale = currentScale();
    const dx = touch.clientX - mapState.touch.startClientX;
    const dy = touch.clientY - mapState.touch.startClientY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      mapState.touch.moved = true;
    }
    mapState.view.centerX = mapState.touch.startCenterX - dx / scale;
    mapState.view.centerZ = mapState.touch.startCenterZ + dy / scale;
    mapState.touch.lastClientX = touch.clientX;
    mapState.touch.lastClientY = touch.clientY;
    draw();
  }
}

function onCanvasTouchEnd(event) {
  const previousMode = mapState.touch.mode;
  const wasMoved = mapState.touch.moved;
  const tapX = mapState.touch.lastClientX;
  const tapY = mapState.touch.lastClientY;

  if (event.touches.length >= 2) {
    beginPinchTouch(event.touches[0], event.touches[1]);
    mapState.touch.suppressClick = true;
    return;
  }

  if (event.touches.length === 1) {
    beginSingleTouch(event.touches[0]);
    mapState.touch.suppressClick = true;
    return;
  }

  mapState.touch.mode = '';
  mapState.touch.pinchAnchorLocal = null;
  mapState.touch.pinchStartDistance = 0;
  mapState.touch.pinchStartZoom = mapState.view.zoom;
  mapState.touch.suppressClick = true;

  if (previousMode === 'single' && !wasMoved) {
    handleCanvasTap(tapX, tapY);
  }
}

function onWindowMouseMove(event) {
  if (!mapState.drag.active || !assets.value || !mapState.bounds) {
    return;
  }
  const scale = currentScale();
  const dx = event.clientX - mapState.drag.startClientX;
  const dy = event.clientY - mapState.drag.startClientY;
  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
    mapState.drag.moved = true;
  }
  mapState.view.centerX = mapState.drag.startCenterX - dx / scale;
  mapState.view.centerZ = mapState.drag.startCenterZ + dy / scale;
  draw();
}

function onWindowMouseUp() {
  if (!mapState.drag.active) {
    return;
  }
  mapState.drag.active = false;
  mapState.drag.justDragged = mapState.drag.moved;
  updateCursor();
}

async function reloadAssets({ preserveStatus = false } = {}) {
  loadingAssets.value = true;
  if (!preserveStatus) {
    setStatus('正在加载规划资产...');
  }
  try {
    const scene = String(selectedScene.value || '').trim();
    const health = await fetchJson('/health');
    const assetsPayload = await fetchJson(buildPathWithQuery('/api/planner/interactive/assets', { scene }));
    assets.value = assetsPayload;
    selectedScene.value = String(assetsPayload?.current_scene || assetsPayload?.scene_name || scene || '').trim();
    setRobotConfigDraftFromSource(assetsPayload?.robot_config || {
      robot_count: assetsPayload?.robots?.length,
      robots: assetsPayload?.robots,
    });
    computeBounds();
    selectedNavIds.value = [];
    polygonVertices.value = [];
    hoveredNavId.value = '';
    draw();
    await loadSemanticProviderStatus({ silent: true });
    if (!preserveStatus) {
      setStatus(`资产加载完成 (${health.status || 'ok'})，场景: ${selectedScene.value || '-'}`, 'success');
    }
  } catch (error) {
    if (!preserveStatus) {
      setStatus(`资产加载失败: ${error.message}`, 'error');
    }
  } finally {
    loadingAssets.value = false;
  }
}

async function onSceneChange() {
  currentPlan.value = null;
  selectedNavIds.value = [];
  polygonVertices.value = [];
  hoveredNavId.value = '';
  await reloadAssets();
  await loadRobotConfig({ silent: true });
}

async function loadPlan(planId) {
  if (!planId) return;
  try {
    const payload = await fetchJson(`/api/planner/interactive/plans/${encodeURIComponent(planId)}`);
    const planScene = String(payload?.scene_name || '').trim();
    if (planScene && planScene !== selectedScene.value) {
      selectedScene.value = planScene;
      await reloadAssets();
    }
    currentPlan.value = payload;
    draw();
    setStatus(`已加载历史计划: ${planId}`, 'success');
  } catch (error) {
    setStatus(`加载计划失败: ${error.message}`, 'error');
  }
}

async function submitPlan(pathname, body, successText) {
  const payload = await fetchJson(pathname, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  currentPlan.value = payload;
  draw();
  setStatus(`${successText}，计划 ID: ${payload.plan_id}`, 'success');
}

async function submitManualPlan() {
  if (!canCreatePlan.value) {
    setStatus('仍有机器人未放置，请先完成机器人初始化配置', 'error');
    return;
  }
  if (!selectedNavIds.value.length) {
    setStatus('请至少选择一个任务点', 'error');
    return;
  }
  manualSubmitting.value = true;
  setStatus('正在生成手选任务规划...');
  try {
    await submitPlan('/api/planner/interactive/plans/manual', {
      nav_point_ids: [...selectedNavIds.value],
      mission_label: 'frontend_manual_plan',
      notes: 'manual selection from handheld terminal',
      scene: selectedScene.value,
    }, '手选任务规划完成');
  } catch (error) {
    setStatus(`手选规划失败: ${error.message}`, 'error');
  } finally {
    manualSubmitting.value = false;
  }
}

async function submitPolygonPlan() {
  if (!canCreatePlan.value) {
    setStatus('仍有机器人未放置，请先完成机器人初始化配置', 'error');
    return;
  }
  if (polygonVertices.value.length < 3) {
    setStatus('至少需要 3 个顶点才能提交范围规划', 'error');
    return;
  }
  polygonSubmitting.value = true;
  setStatus('正在生成范围任务规划...');
  try {
    await submitPlan('/api/planner/interactive/plans/polygon', {
      coordinate_mode: 'local',
      mission_label: 'frontend_polygon_plan',
      scene: selectedScene.value,
      vertices: polygonVertices.value.map((vertex) => ({
        x: Number(vertex.x),
        z: Number(vertex.z),
      })),
    }, '范围任务规划完成');
  } catch (error) {
    setStatus(`范围规划失败: ${error.message}`, 'error');
  } finally {
    polygonSubmitting.value = false;
  }
}

async function submitSemanticPlan() {
  if (!canCreatePlan.value) {
    setStatus('仍有机器人未放置，请先完成机器人初始化配置', 'error');
    return;
  }
  const query = semanticQuery.value.trim();
  if (!query) {
    setStatus('请先输入语义任务文本', 'error');
    return;
  }
  semanticSubmitting.value = true;
  setStatus('正在生成语义任务规划...');
  try {
    await submitPlan('/api/planner/interactive/plans/semantic', {
      query,
      use_llm: true,
      scene: selectedScene.value,
    }, '语义任务规划完成');
  } catch (error) {
    setStatus(`语义规划失败: ${error.message}`, 'error');
  } finally {
    semanticSubmitting.value = false;
  }
}

async function executeCurrentPlan() {
  const planId = String(currentPlan.value?.plan_id || '').trim();
  if (!planId) {
    setStatus('当前没有可执行的计划', 'error');
    return;
  }
  if (currentPlan.value?.persistence?.saved) {
    setStatus('该计划已保存，无需重复执行', 'info');
    return;
  }

  executingPlan.value = true;
  setStatus('正在执行并保存当前计划...');
  try {
    const payload = await fetchJson(`/api/planner/interactive/plans/${encodeURIComponent(planId)}/execute`, {
      method: 'POST',
    });
    currentPlan.value = payload;
    draw();
    setStatus(`计划执行完成并已保存: ${planId}`, 'success');
  } catch (error) {
    setStatus(`执行计划失败: ${error.message}`, 'error');
  } finally {
    executingPlan.value = false;
  }
}

function openCurrentPlanViewer() {
  const planId = String(currentPlan.value?.plan_id || '').trim();
  if (!planId) {
    return;
  }
  const url = buildApiUrl(`/api/planner/interactive/plans/${encodeURIComponent(planId)}/viewer`);
  window.open(url, '_blank', 'noopener');
}

onMounted(async () => {
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('mousemove', onWindowMouseMove);
  window.addEventListener('mouseup', onWindowMouseUp);

  await reloadAssets();
  await loadRobotConfig({ silent: true });
  resizeCanvas();
  updateCursor();

  const initialPlanId = String(route.query.plan_id || route.query.planId || '');
  if (initialPlanId) {
    await loadPlan(initialPlanId);
  }
});

onUnmounted(() => {
  window.removeEventListener('resize', resizeCanvas);
  window.removeEventListener('mousemove', onWindowMouseMove);
  window.removeEventListener('mouseup', onWindowMouseUp);
});
</script>

<style scoped>
.planning-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: clamp(8px, 1.2vw, 14px);
  box-sizing: border-box;
  overflow: hidden;
  background:
    radial-gradient(1200px 520px at 8% -10%, rgba(49, 114, 181, 0.2), transparent 55%),
    radial-gradient(1000px 460px at 100% 108%, rgba(44, 93, 158, 0.16), transparent 58%),
    linear-gradient(180deg, #edf3fb 0%, #e3ebf6 100%);
}

.planning-layout {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

.planning-layout.view-map .left-panel {
  display: none;
}

.planning-layout.view-panel .map-panel {
  display: none;
}

.panel {
  min-height: 0;
  overflow: hidden;
}

.left-panel {
  overflow-y: auto;
  padding-right: 2px;
}

.left-panel,
.map-panel,
.map-inline-list,
.list-box {
  scrollbar-width: auto;
  scrollbar-color: rgba(84, 123, 168, 0.62) rgba(220, 231, 244, 0.88);
}

.left-panel::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.left-panel::-webkit-scrollbar-track {
  border-radius: 999px;
  background: rgba(220, 231, 244, 0.88);
}

.left-panel::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(84, 123, 168, 0.62);
}

.task-card {
  border: 1px solid rgba(171, 192, 217, 0.78);
  border-radius: 14px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(243, 248, 255, 0.96) 100%);
  box-shadow:
    0 8px 20px rgba(42, 74, 112, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.86);
}

.planning-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
}

.header-title-wrap h2 {
  margin: 0;
  color: #243549;
  font-size: clamp(16px, 1.55vw, 22px);
  letter-spacing: 0.2px;
}

.header-title-wrap p {
  margin: 3px 0 0;
  color: #5b6d82;
  font-size: clamp(11px, 1vw, 12px);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 6px 10px;
  font-size: 12px;
  font-weight: 700;
  border: 1px solid transparent;
  white-space: nowrap;
}

.status-chip.info {
  background: rgba(46, 116, 190, 0.12);
  color: #295f99;
  border-color: rgba(46, 116, 190, 0.28);
}

.status-chip.success {
  background: rgba(38, 145, 90, 0.14);
  color: #1f6e44;
  border-color: rgba(38, 145, 90, 0.32);
}

.status-chip.error {
  background: rgba(189, 63, 63, 0.14);
  color: #8f2e2e;
  border-color: rgba(189, 63, 63, 0.36);
}

.mobile-view-switch {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  border: 1px solid #b7cae2;
  background: #f6faff;
  padding: 2px;
  gap: 2px;
}

.switch-btn {
  border: 0;
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 700;
  color: #4d6580;
  background: transparent;
  cursor: pointer;
}

.switch-btn.active {
  color: #fff;
  background: linear-gradient(180deg, #3b97e8 0%, #2a79c4 100%);
  box-shadow: 0 5px 10px rgba(42, 121, 196, 0.35);
}

.left-sheet {
  padding: 10px;
}

.control-group {
  padding: 0 0 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid rgba(188, 206, 226, 0.78);
}

.control-group:last-child {
  margin-bottom: 0;
  padding-bottom: 2px;
  border-bottom: 0;
}

.section-title {
  font-size: 14px;
  font-weight: 700;
  color: #24405f;
  margin-bottom: 8px;
  letter-spacing: 0.2px;
}

.text-area {
  width: 100%;
  min-height: 74px;
  resize: vertical;
  border: 1px solid #c2d1e3;
  border-radius: 10px;
  padding: 8px 9px;
  font-size: 12px;
  color: #23374f;
  background: #fff;
  box-sizing: border-box;
}

.button-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.btn {
  border: 1px solid #bfd2e7;
  border-radius: 10px;
  padding: 7px 11px;
  font-size: 12px;
  font-weight: 700;
  color: #2a405a;
  background: linear-gradient(180deg, #fff 0%, #f1f6fd 100%);
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}

.btn:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #89a7cc;
  box-shadow: 0 6px 14px rgba(64, 99, 140, 0.18);
}

.btn:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}

.btn-primary {
  border-color: #2b88d8;
  color: #fff;
  background: linear-gradient(180deg, #3a99ec 0%, #2d80cb 100%);
}

.btn-secondary {
  border-color: #6194ca;
  color: #1c4f84;
  background: linear-gradient(180deg, #eff6ff 0%, #dbe9fb 100%);
}

.btn-light {
  border-color: #c4d4e8;
  color: #35506d;
  background: linear-gradient(180deg, #fff 0%, #f4f8fd 100%);
}

.btn-success {
  border-color: #2a8f63;
  color: #fff;
  background: linear-gradient(180deg, #31a572 0%, #278459 100%);
}

.mode-tip {
  margin: 0;
  color: #5f7388;
  font-size: 12px;
  line-height: 1.35;
}

.warn-tip {
  color: #8f2e2e;
}

.field-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.field-label {
  min-width: 64px;
  font-size: 12px;
  color: #35506d;
  font-weight: 700;
}

.scene-select {
  flex: 1;
  border: 1px solid #c2d1e3;
  border-radius: 10px;
  padding: 6px 9px;
  font-size: 12px;
  color: #23374f;
  background: #fff;
}

.list-box {
  margin: 0;
  padding-left: 18px;
  max-height: 124px;
  overflow-y: auto;
  color: #2f445d;
  font-size: 12px;
}

.list-box li {
  margin-bottom: 4px;
}

.list-box::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.list-box::-webkit-scrollbar-track {
  border-radius: 999px;
  background: rgba(220, 231, 244, 0.88);
}

.list-box::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(84, 123, 168, 0.62);
}

.muted {
  color: #657b92;
  font-size: 12px;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.compact-grid {
  margin-bottom: 8px;
}

.kpi-item {
  border: 1px solid #cfdbeb;
  border-radius: 10px;
  padding: 8px;
  background: rgba(255, 255, 255, 0.85);
  color: #48617d;
  font-size: 12px;
}

.kpi-item strong {
  display: block;
  margin-top: 2px;
  color: #1f3650;
  font-size: 15px;
}

.kpi-item .small {
  font-size: 12px;
  line-height: 1.25;
  word-break: break-all;
}

.robot-count-input {
  max-width: 120px;
}

.robot-config-list {
  max-height: 220px;
}

.robot-config-row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.robot-config-meta {
  min-width: 118px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.robot-anchor-select {
  min-width: 150px;
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.chip-title {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  font-weight: 700;
  color: #5a6d83;
}

.chip-tag,
.chip-btn {
  border: 1px solid #c4d4e8;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 11px;
  color: #35506d;
  background: linear-gradient(180deg, #fff 0%, #f4f8fd 100%);
}

.chip-btn {
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}

.chip-btn:hover {
  transform: translateY(-1px);
  border-color: #89a7cc;
  box-shadow: 0 4px 10px rgba(64, 99, 140, 0.16);
}

.robot-item {
  border: 1px solid rgba(196, 211, 229, 0.9);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.95) 0%, rgba(245, 250, 255, 0.94) 100%);
  border-radius: 12px;
  padding: 9px 10px;
  margin-bottom: 8px;
  box-shadow:
    0 6px 14px rgba(53, 84, 119, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
}

.robot-item:last-child {
  margin-bottom: 0;
}

.robot-item-head {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 4px;
}

.robot-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  flex: 0 0 auto;
  box-shadow:
    0 0 0 2px rgba(255, 255, 255, 0.94),
    0 0 0 1px rgba(121, 144, 170, 0.34);
}

.robot-item strong {
  color: #2f4560;
  font-size: 12px;
}

.robot-item .muted {
  line-height: 1.35;
  word-break: break-word;
}

.map-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 9px;
  overflow-y: auto;
}

.map-panel::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.map-panel::-webkit-scrollbar-track {
  border-radius: 999px;
  background: rgba(220, 231, 244, 0.88);
}

.map-panel::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(84, 123, 168, 0.62);
}

.map-top-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.map-toolbar-panel {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid rgba(187, 205, 226, 0.9);
  border-radius: 10px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(242, 248, 255, 0.95) 100%);
}

.map-toolbar-title {
  font-size: 11px;
  font-weight: 700;
  color: #456280;
  white-space: nowrap;
}

.map-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  flex: 1;
}

.map-plan-console {
  padding: 10px;
  border: 1px solid rgba(187, 205, 226, 0.9);
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(242, 248, 255, 0.95) 100%);
}

.map-plan-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.map-mode-switch {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  border: 1px solid #b7cae2;
  background: #f6faff;
  padding: 3px;
  gap: 3px;
}

.map-mode-btn {
  border: 0;
  border-radius: 999px;
  padding: 6px 11px;
  font-size: 12px;
  font-weight: 700;
  color: #4d6580;
  background: transparent;
  cursor: pointer;
}

.map-mode-btn.active {
  color: #fff;
  background: linear-gradient(180deg, #3b97e8 0%, #2a79c4 100%);
  box-shadow: 0 5px 10px rgba(42, 121, 196, 0.35);
}

.map-mode-state {
  font-size: 12px;
  font-weight: 700;
  color: #365474;
  white-space: nowrap;
}

.map-plan-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  min-height: 126px;
  padding: 8px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.map-plan-workbench {
  display: grid;
  grid-template-columns: minmax(220px, 260px) minmax(0, 1fr);
  gap: 12px;
  align-items: stretch;
  margin-bottom: 8px;
}

.map-plan-btn {
  width: min(100%, 184px);
  min-width: 148px;
}

.map-point-preview {
  min-height: 126px;
  min-width: 0;
  border: 1px solid rgba(198, 214, 233, 0.86);
  border-radius: 10px;
  padding: 7px 10px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.88) 0%, rgba(244, 249, 255, 0.92) 100%);
  display: flex;
  flex-direction: column;
}

.map-point-preview-title {
  margin-bottom: 5px;
  font-size: 11px;
  font-weight: 700;
  color: #3c5674;
}

.map-plan-tip {
  margin: 0;
  font-size: 12px;
  color: #5f7388;
  line-height: 1.35;
}

.map-inline-list {
  margin: 0;
  padding-left: 16px;
  flex: 1;
  min-height: 104px;
  max-height: 170px;
  overflow-y: auto;
  color: #2f445d;
  font-size: 12px;
  column-count: 2;
  column-gap: 8px;
  column-fill: auto;
}

.map-inline-list li {
  margin-bottom: 3px;
  break-inside: avoid;
}

.map-inline-list .muted {
  break-inside: avoid;
}

.map-inline-list::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.map-inline-list::-webkit-scrollbar-track {
  border-radius: 999px;
  background: rgba(220, 231, 244, 0.88);
}

.map-inline-list::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(84, 123, 168, 0.62);
}

.map-layer-toggle {
  border: 1px solid #c5d4e7;
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 12px;
  color: #395372;
  background: #f7fbff;
  cursor: pointer;
}

.map-layer-toggle.active {
  border-color: #2d89d8;
  color: #fff;
  background: linear-gradient(180deg, #3d97e4 0%, #2d81ca 100%);
}

.canvas-wrap {
  position: relative;
  flex: 0 0 auto;
  width: 100%;
  min-height: 390px;
  aspect-ratio: 16 / 9;
}

.planning-canvas {
  width: 100%;
  height: 100%;
  touch-action: none;
  border-radius: 12px;
  border: 1px solid #c8d6e8;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.92), rgba(244, 249, 255, 0.95)),
    repeating-linear-gradient(0deg, rgba(38, 105, 173, 0.05), rgba(38, 105, 173, 0.05) 1px, transparent 1px, transparent 36px),
    repeating-linear-gradient(90deg, rgba(38, 105, 173, 0.05), rgba(38, 105, 173, 0.05) 1px, transparent 1px, transparent 36px);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.85);
}

.legend-row {
  margin-top: 9px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  color: #60768d;
  font-size: 12px;
}

.legend-row span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  display: inline-block;
}

.dot-boundary { background: #7f6a4b; }
.dot-area { background: #c7b8a3; }
.dot-substation { background: #b9812f; }
.dot-route { background: #9f8e78; }
.dot-nav { background: #2e3745; }
.dot-selected { background: #c95f35; }
.dot-plan1 { background: #d94841; }
.dot-plan2 { background: #2674f2; }
.dot-plan3 { background: #1a936f; }

.btn:focus,
.btn:focus-visible,
.switch-btn:focus,
.switch-btn:focus-visible,
.map-layer-toggle:focus,
.map-layer-toggle:focus-visible,
.map-mode-btn:focus,
.map-mode-btn:focus-visible,
.btn.uart-focus-active,
.btn.uart-focus-target,
.switch-btn.uart-focus-active,
.switch-btn.uart-focus-target,
.map-layer-toggle.uart-focus-active,
.map-layer-toggle.uart-focus-target,
.map-mode-btn.uart-focus-active,
.map-mode-btn.uart-focus-target {
  outline: none;
  border-color: var(--focus-border, #7ed3ff);
  background: var(--focus-bg, linear-gradient(180deg, rgba(229, 245, 255, 0.98) 0%, rgba(196, 227, 249, 0.98) 100%));
  box-shadow: var(--focus-shadow, 0 0 0 2px rgba(126, 211, 255, 0.42), 0 10px 18px rgba(38, 77, 118, 0.22));
}

.task-card:focus,
.task-card:focus-visible,
.task-card.uart-focus-active,
.task-card.uart-focus-target {
  outline: none;
  border-color: rgba(171, 192, 217, 0.78);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(243, 248, 255, 0.96) 100%);
  box-shadow: 0 8px 20px rgba(42, 74, 112, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.86);
}

@media (max-width: 1360px) {
  .planning-page {
    gap: 8px;
  }

  .left-sheet {
    padding: 9px;
  }

  .control-group {
    padding-bottom: 10px;
    margin-bottom: 10px;
  }

  .btn {
    padding: 6px 9px;
  }

  .kpi-item strong {
    font-size: 14px;
  }

  .legend-row {
    gap: 8px;
    font-size: 11px;
  }
}

@media (max-width: 1160px) {
  .left-panel {
    padding-right: 0;
  }

  .map-panel {
    padding: 8px;
  }

  .map-toolbar-panel {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .map-plan-header-row {
    align-items: flex-start;
    flex-direction: column;
  }

  .map-plan-workbench {
    grid-template-columns: minmax(136px, 170px) minmax(0, 1fr);
    gap: 8px;
    align-items: start;
  }

  .map-plan-actions {
    min-height: auto;
    padding: 0;
    align-items: stretch;
    justify-content: flex-start;
  }

  .map-plan-btn {
    width: 100%;
    min-width: 0;
  }

  .map-inline-list {
    height: auto;
    max-height: 112px;
    column-count: 1;
  }

  .map-mode-state {
    white-space: normal;
  }

  .canvas-wrap {
    min-height: 330px;
  }

  .legend-row {
    margin-top: 7px;
  }
}

@media (max-width: 720px) {
  .planning-page {
    padding: 7px;
    gap: 7px;
  }

  .planning-header {
    padding: 10px;
    align-items: flex-start;
    flex-direction: column;
  }

  .header-actions {
    width: 100%;
    justify-content: space-between;
  }

  .button-row {
    gap: 6px;
  }

  .btn,
  .map-layer-toggle,
  .map-mode-btn {
    font-size: 11px;
  }

  .map-mode-btn {
    padding: 6px 9px;
  }

  .map-plan-workbench {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .map-plan-actions {
    align-items: stretch;
    justify-content: flex-start;
  }

  .canvas-wrap {
    min-height: 280px;
  }
}
</style>
