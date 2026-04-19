# Handheld Terminal (Open Source Skeleton)

一个基于 Electron + Vue 3 + Vite 的手持终端桌面应用工程。

本仓库当前版本用于开源展示与二次开发起点，已移除部分私有业务实现，不保证开箱即跑通全部功能。

## 当前仓库状态

- 已保留:
	- Electron 主进程/预加载脚手架
	- Vue 页面与路由结构（总览、设备、控制、规划、绑定）
	- 部分通用工具与按键映射定义
- 已移除或留空:
	- 私有业务服务层（MQTT/UART 的具体实现）
	- 前端状态管理与业务服务实现
	- 与私有后端/设备平台强耦合的核心逻辑

如果你克隆后直接运行出现模块缺失，这是预期行为。

## 技术栈

- Electron
- Vue 3
- Vite
- Pinia
- Vue Router
- MQTT / SerialPort（接口位保留）

## 目录说明

```text
.
├─ electron/
│  ├─ main.js                # 主进程入口
│  ├─ preload.js             # 渲染层桥接 API（uranApi）
│  └─ utils/
│     └─ map.js              # 按键映射与预设
├─ src/
│  ├─ App.vue                # 主 UI 容器
│  ├─ main.js                # 前端入口
│  ├─ router/
│  │  └─ index.js            # 路由与页面守卫
│  └─ views/                 # 业务页面（总览/设备/控制/规划/绑定）
├─ index.html
├─ vite.config.js
└─ package.json
```

## 你需要自行补齐的模块

开源版保留了调用契约，但实现被移除。要恢复完整运行能力，请按现有导入路径补齐以下模块:

- `electron/services/MqttService.js`
- `electron/services/UartService.js`
- `src/stores/uran.js`
- `src/services/WebRTCService.js`

建议优先保证接口签名与调用返回结构兼容，再逐步恢复业务逻辑。

## 本地开发

### 环境要求

- Node.js 18+
- npm 9+

### 安装依赖

```bash
npm install
```

### 常用命令

```bash
# 开发模式（Vite + Electron）
npm run dev

# 仅构建前端静态资源
npm run build

# 运行 Electron（使用当前打包/构建资源）
npm start

# 打包当前平台
npm run dist

# 打包 Linux
npm run dist:linux
```

## 配置说明

- `vite.config.js` 中通过 `BASE_URL` 注入 `__URAN_HTTP_BASE_URL__`。
- 如需对接私有后端，请在本地环境中补充对应配置与鉴权逻辑。

## 开源声明

- 本仓库用于展示项目架构、工程组织方式与部分 UI/交互实现。
- 与企业内部系统、设备协议、私有服务相关的核心实现已剥离。
- 请勿将当前仓库视为可直接用于生产环境的完整版本。

## 贡献建议

欢迎提交以下方向的改进:

- 缺失模块的可插拔实现（Mock 或开源替代）
- 更清晰的接口定义与类型约束
- 单元测试与端到端测试补充
- 文档完善（部署、协议、二次开发示例）
