import { createRouter, createWebHashHistory } from 'vue-router'
import DashboardView from '../views/DashboardView.vue'
import DeviceListView from '../views/DeviceListView.vue'
import ControlView from '../views/ControlView.vue'
import PlanningView from '../views/PlanningView.vue'
import BindingView from '../views/BindingView.vue'
import { useUranStore } from '../stores/uran'

const routes = [
  {
    path: '/',
    name: 'Dashboard',
    component: DashboardView,
    meta: { title: '总览', requiresOperational: true }
  },
  {
    path: '/devices',
    name: 'Devices',
    component: DeviceListView,
    meta: { title: '设备列表', requiresOperational: true }
  },
  {
    path: '/control',
    name: 'Control',
    component: ControlView,
    meta: { title: '设备控制', requiresOperational: true }
  },
  {
    path: '/planning',
    name: 'Planning',
    component: PlanningView,
    meta: { title: '任务规划', requiresOperational: true }
  },
  {
    path: '/binding',
    name: 'Binding',
    component: BindingView,
    meta: { title: '激活与绑定' }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.beforeEach((to) => {
  const uranStore = useUranStore()

  if (to.meta.requiresOperational && !uranStore.canOperate) {
    return {
      name: 'Binding',
      query: {
        redirect: to.fullPath,
      },
    }
  }

  return true
})

export default router
