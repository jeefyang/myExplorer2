<script setup lang="ts">
import { darkTheme } from 'naive-ui'
import Layout from './layout.vue'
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
