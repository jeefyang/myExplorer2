import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { TransFetch } from '@common/apis/tools/transFetch';
import { userApiUrls } from '@common/apis/user';



export const useDataStore = defineStore('data', () => {
    // ====== 状态 ======
    const cacheData = ref<Record<string, any>>({});

    // 用户认证
    const token = ref<string | null>(null);
    const userRole = ref<string | null>(null);
    const keys = {
        token: "user_token",
        userRole: "user_role"
    };



    // ====== 计算属性 ======
    const isLoggedIn = computed(() => !!token.value);

    /** 读取登录信息 */
    function loadLoginData() {
        token.value = localStorage.getItem(keys.token) || null;
        userRole.value = localStorage.getItem(keys.userRole) || null;
    }

    /** 保存登录信息 */
    function saveLoginData(fromToken: string, fromRole: string) {
        token.value = fromToken;
        userRole.value = fromRole;
        localStorage.setItem(keys.token, fromToken);
        localStorage.setItem(keys.userRole, fromRole);
    }

    /** 清除登录信息 */
    function clearLoginData() {
        localStorage.removeItem(keys.token);
        localStorage.removeItem(keys.userRole);
        token.value = null;
        userRole.value = null;
    }


    // ====== 操作方法 ======

    /** 登录成功 */
    function successLogin(fromToken: string, fromRole: string) {
        saveLoginData(fromToken, fromRole);

    }

    /** 登出 */
    function logout() {
        clearLoginData;
    }

    loadLoginData();
    return {
        cacheData,
        token,
        userRole,
        successLogin,
        logout,
        isLoggedIn
    };
});
