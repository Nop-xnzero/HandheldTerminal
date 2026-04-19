class HookSystem {
  constructor() {
    this.hooks = new Map();
  }
  
  // 注册钩子点
  registerHookPoint(hookName, description) {
    if (!this.hooks.has(hookName)) {
      this.hooks.set(hookName, {
        description,
        callbacks: [],
        async: false
      });
    }
  }
  
  // 插件注册回调
  addHook(hookName, callback, priority = 10) {
    if (!this.hooks.has(hookName)) {
      throw new Error(`Hook ${hookName} does not exist`);
    }
    
    this.hooks.get(hookName).callbacks.push({
      callback,
      priority,
      id: Date.now() + Math.random()
    });
    
    // 按优先级排序
    this.hooks.get(hookName).callbacks.sort((a, b) => b.priority - a.priority);
  }
  
  // 执行钩子（可修改数据）
  async applyFilters(hookName, data, ...args) {
    const hook = this.hooks.get(hookName);
    if (!hook) return data;
    
    let result = data;
    for (const { callback } of hook.callbacks) {
      try {
        result = await callback(result, ...args);
        if (result === undefined) break;
      } catch (error) {
        console.error(`Error in hook ${hookName}:`, error);
      }
    }
    return result;
  }
  
  // 执行动作钩子（不修改数据）
  async doAction(hookName, ...args) {
    const hook = this.hooks.get(hookName);
    if (!hook) return;
    
    for (const { callback } of hook.callbacks) {
      try {
        await callback(...args);
      } catch (error) {
        console.error(`Error in hook ${hookName}:`, error);
      }
    }
  }
}

// 初始化
const hooks = new HookSystem();