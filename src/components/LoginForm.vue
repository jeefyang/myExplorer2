<template>
  <div class="login-wrapper">
    <n-card title="登录 myExplorer" size="large" style="width: 400px" :bordered="true">
      <n-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
        size="large"
        @submit.prevent="handleLogin"
      >
        <n-form-item label="用户名" path="username">
          <n-input
            v-model:value="formData.username"
            placeholder="请输入用户名"
            :disabled="loading"
          />
        </n-form-item>

        <n-form-item label="密码" path="password">
          <n-input
            v-model:value="formData.password"
            type="password"
            placeholder="请输入密码"
            show-password-on="click"
            :disabled="loading"
            @keyup.enter="handleLogin"
          />
        </n-form-item>

        <div class="login-actions">
          <n-button type="primary" size="large" :loading="loading" block attr-type="submit">
            {{ loading ? '登录中...' : '登 录' }}
          </n-button>
        </div>
      </n-form>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useMessage, type FormInst, type FormRules } from 'naive-ui'
import { useDataStore } from '@/stores/data'
import { userFetch } from '@/utils/myFetch'

const message = useMessage()
const store = useDataStore()

const formRef = ref<FormInst | null>(null)
const loading = ref(false)

interface LoginFormData {
  username: string
  password: string
}

const formData = reactive<LoginFormData>({
  username: '',
  password: '',
})

const rules: FormRules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 2, message: '用户名至少 2 个字符', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 3, message: '密码至少 3 个字符', trigger: 'blur' },
  ],
}

async function handleLogin() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }

  loading.value = true
  try {
    const res = await userFetch.request('login', {
      username: formData.username,
      password: formData.password,
    })
    if (res.code != 200) {
      message.error(res.msg || '登录失败')
      return
    }
    const data = res.data!
    store.successLogin(data.token, data.role)
  } catch (error: any) {
    message.error(error.message || '网络错误')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
  width: 100vw;
}

.login-actions {
  margin-top: 8px;
}
</style>
