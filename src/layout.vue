<template>
  <div class="main">
    <!-- 未登录 → 显示登录框 -->
    <LoginForm v-if="!store.isLoggedIn" />

    <!-- 已登录 → 显示文件管理器（占位） -->
    <div v-else class="file-manager">
      <div class="file-manager-content">
        123
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useDataStore } from '@/stores/data';
import LoginForm from '@/components/LoginForm.vue';

const store = useDataStore();
</script>

<style scoped>
.main {
  height: 100vh;
  width: 100vw;
  overflow: hidden;
}

.file-manager {
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
}

.file-manager-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
  color: #666;
}
</style>
