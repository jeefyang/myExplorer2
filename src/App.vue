<script setup lang="ts">
import { darkTheme } from 'naive-ui'
import Layout from './layout.vue'
import { onMounted } from 'vue'
import { TransFetch } from '@common/apis/tools/transFetch.ts'
import { useDataStore } from './stores/data.ts'

onMounted(() => {
  const dataStore = useDataStore()
  // 设置全局请求拦截器：自动附带 Token
  TransFetch.globalHooks = {
    beforeFetch: async (key, route, data, headers) => {
      if (route.auth) {
        headers['Authorization'] = `Bearer ${dataStore.token}`
      }
      return { headers }
    },
    afterFetch: async (key, route, res) => {
      // 如果后端返回 401，自动登出
      if (res.code === 401) {
        dataStore.logout()
      }
    },
    onError: (key, err) => {
      console.error(`[TransFetch] 请求 ${String(key)} 失败:`, err)
    },
  }
})
</script>

<template>
  <n-config-provider :theme="darkTheme">
    <n-message-provider>
      <n-dialog-provider>
        <n-loading-bar-provider>
          <layout></layout>
        </n-loading-bar-provider>
      </n-dialog-provider>
    </n-message-provider>
    <n-global-style />
  </n-config-provider>
</template>

<style lang="scss" scoped>
.main {
  width: 100vw;
  height: 100vh;
}
</style>
