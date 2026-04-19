const BUTTON_KEYS = [
  'bottomright3', 'bottomright2', 'bottomright1', 'middleright2', 'right', 'enter', 'left',
  'topleft1', 'topright1', 'down', 'middleright1', 'up', 'middleleft1', 'middleleft2',
  'bottomleft3', 'bottomleft2', 'bottomleft1', 'middletop1', 'middletop2', 'topright2', 'middleleft3',
];

const ACTIONS = [
  { id: 'NONE', label: '无动作', category: 'system' },
  { id: 'CONTROL_FORWARD', label: '控制-前进', category: 'control' },
  { id: 'CONTROL_BACKWARD', label: '控制-后退', category: 'control' },
  { id: 'CONTROL_TURN_LEFT', label: '控制-左转', category: 'control' },
  { id: 'CONTROL_TURN_RIGHT', label: '控制-右转', category: 'control' },
  { id: 'CONTROL_UP', label: '控制-上升', category: 'control' },
  { id: 'CONTROL_DOWN', label: '控制-下降', category: 'control' },
  { id: 'CONTROL_STICK_RESET', label: '控制-手柄归中', category: 'control' },
  { id: 'CONTROL_FUNC_A', label: '控制-功能A', category: 'control' },
  { id: 'CONTROL_FUNC_B', label: '控制-功能B', category: 'control' },
  { id: 'CONTROL_STOP', label: '控制-停止', category: 'control' },
  { id: 'CONTROL_EMERGENCY_STOP', label: '控制-紧急停止', category: 'control' },
  { id: 'CONTROL_TAKEOFF', label: '控制-起飞', category: 'control' },
  { id: 'CONTROL_LAND', label: '控制-降落', category: 'control' },
  { id: 'CONTROL_RETURN_HOME', label: '控制-返航', category: 'control' },
  { id: 'CONTROL_DOG_STAND', label: '控制-机器狗站立', category: 'control' },
  { id: 'CONTROL_DOG_SIT', label: '控制-机器狗坐下', category: 'control' },
  { id: 'APP_NAV_DASHBOARD', label: '应用-跳转概览', category: 'app' },
  { id: 'APP_NAV_DEVICES', label: '应用-跳转设备列表', category: 'app' },
  { id: 'APP_NAV_PLANNING', label: '应用-跳转任务规划', category: 'app' },
  { id: 'APP_NAV_BINDING', label: '应用-跳转绑定页', category: 'app' },
  { id: 'APP_GO_BACK', label: '应用-返回上一页', category: 'app' },
  { id: 'APP_FULLSCREEN_TOGGLE', label: '应用-切换全屏', category: 'app' },
  { id: 'APP_OPEN_BUTTON_SETTINGS', label: '应用-打开按键设置', category: 'app' },
  { id: 'APP_TOGGLE_VIRTUAL_KEYBOARD', label: '应用-切换虚拟键盘', category: 'app' },
  { id: 'APP_FOCUS_LEFT', label: '应用-焦点左一个', category: 'app' },
  { id: 'APP_FOCUS_RIGHT', label: '应用-焦点右一个', category: 'app' },
  { id: 'APP_FOCUS_UP', label: '应用-焦点上一个', category: 'app' },
  { id: 'APP_FOCUS_DOWN', label: '应用-焦点下一个', category: 'app' },
  { id: 'APP_ACTIVATE_FOCUS', label: '应用-激活当前焦点', category: 'app' },
  { id: 'APP_RESTART', label: '应用-重启', category: 'app' },
  { id: 'APP_CONTROL_WEBRTC_TOGGLE', label: '控制-切换图传流', category: 'app' },
  { id: 'CONTROL_SPEED_UP', label: '控制-增加速度', category: 'control' },
  { id: 'CONTROL_SPEED_DOWN', label: '控制-降低速度', category: 'control' },
  { id: 'CONTROL_SPEED_CLEAR', label: '控制-速度归零', category: 'control' },
];

const PRESET_DEFINITIONS = {
  default_control: {
    bottomright3: 'CONTROL_SPEED_UP',
    bottomright1: 'CONTROL_SPEED_DOWN',
    bottomright2: 'CONTROL_SPEED_CLEAR',
    middleright2: 'APP_OPEN_BUTTON_SETTINGS',
    right: 'APP_FOCUS_RIGHT',
    enter: 'APP_ACTIVATE_FOCUS',
    left: 'APP_FOCUS_LEFT',
    topleft1: 'APP_GO_BACK',
    topright1: 'CONTROL_FUNC_A',
    down: 'APP_FOCUS_DOWN',
    middleright1: 'APP_NAV_BINDING',
    up: 'APP_FOCUS_UP',
    middleleft1: 'APP_NAV_DASHBOARD',
    middleleft2: 'APP_NAV_DEVICES',
    bottomleft3: 'CONTROL_DOG_STAND',
    bottomleft2: 'CONTROL_STOP',
    bottomleft1: 'CONTROL_DOG_SIT',
    middletop1: 'APP_RESTART',
    middletop2: 'APP_TOGGLE_VIRTUAL_KEYBOARD',
    topright2: 'CONTROL_FUNC_B',
    middleleft3: 'APP_NAV_PLANNING',
  },
};

const PRESETS = [
  { id: 'default_control', name: '默认方案' },
];

function getPresetMapping(presetId = 'default_control') {
  const normalizedId = presetId === 'default' ? 'default_control' : presetId;
  const base = PRESET_DEFINITIONS[normalizedId] || PRESET_DEFINITIONS.default_control;
  const result = {};
  BUTTON_KEYS.forEach((buttonKey) => {
    result[buttonKey] = base[buttonKey] || 'NONE';
  });
  return result;
}

class BtnMapping {
  constructor(initialMapping) {
    this.keys = [...BUTTON_KEYS];
    this.values = this.keys.map((key) => 'NONE');

    if (initialMapping && typeof initialMapping === 'object') {
      this.loadFromObject(initialMapping);
    } else {
      this.loadFromObject(getPresetMapping('default_control'));
    }
  }

  // 添加映射
  add(key, value) {
    if (!BUTTON_KEYS.includes(key)) {
      return false;
    }

    const existingIndex = this.keys.indexOf(key);
    if (existingIndex !== -1) {
      this.values[existingIndex] = String(value || 'NONE');
    } else {
      this.keys.push(key);
      this.values.push(String(value || 'NONE'));
    }
    return true;
  }

  // 通过键获取值
  getValue(key) {
    const index = this.keys.indexOf(key);
    return index !== -1 ? this.values[index] : undefined;
  }

  // 通过值获取键
  getKey(value) {
    const index = this.values.indexOf(value);
    return index !== -1 ? this.keys[index] : undefined;
  }

  // 通过键删除
  deleteByKey(key) {
    const index = this.keys.indexOf(key);
    if (index !== -1) {
      this.keys.splice(index, 1);
      this.values.splice(index, 1);
      return true;
    }
    return false;
  }

  // 通过值删除
  deleteByValue(value) {
    const index = this.values.indexOf(value);
    if (index !== -1) {
      this.keys.splice(index, 1);
      this.values.splice(index, 1);
      return true;
    }
    return false;
  }

  // 更新映射
  update(key, newValue) {
    return this.add(key, newValue);
  }

  // 获取所有键
  getAllKeys() {
    return [...this.keys];
  }

  // 获取所有值
  getAllValues() {
    return [...this.values];
  }

  // 获取所有映射对
  getAllPairs() {
    return this.keys.map((key, index) => ({
      key: key,
      value: this.values[index]
    }));
  }

  // 检查键是否存在
  hasKey(key) {
    return this.keys.includes(key);
  }

  // 检查值是否存在
  hasValue(value) {
    return this.values.includes(value);
  }

  // 获取大小
  get size() {
    return this.keys.length;
  }

  // 清空
  clear() {
    this.keys = [...BUTTON_KEYS];
    this.values = this.keys.map(() => 'NONE');
  }

  toObject() {
    const result = {};
    this.keys.forEach((key, index) => {
      result[key] = this.values[index] || 'NONE';
    });
    return result;
  }

  loadFromObject(mappingObject) {
    if (!mappingObject || typeof mappingObject !== 'object') {
      return;
    }

    BUTTON_KEYS.forEach((key) => {
      this.add(key, mappingObject[key] || 'NONE');
    });
  }

  applyPreset(presetId) {
    const preset = getPresetMapping(presetId);
    this.loadFromObject(preset);
    return this.toObject();
  }

  // 遍历所有映射
  forEach(callback) {
    this.keys.forEach((key, index) => {
      callback(key, this.values[index], index);
    });
  }

  // 自定义排序（按键）
  sortByKey(compareFn) {
    const pairs = this.getAllPairs();
    pairs.sort((a, b) => compareFn(a.key, b.key));
    this.keys = pairs.map(p => p.key);
    this.values = pairs.map(p => p.value);
  }

  // 自定义排序（按值）
  sortByValue(compareFn) {
    const pairs = this.getAllPairs();
    pairs.sort((a, b) => compareFn(a.value, b.value));
    this.keys = pairs.map(p => p.key);
    this.values = pairs.map(p => p.value);
  }
}

module.exports = {
  BtnMapping,
  BUTTON_KEYS,
  ACTIONS,
  PRESETS,
  getPresetMapping,
};