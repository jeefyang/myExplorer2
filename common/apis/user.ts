import { apiUrlsTrans } from './tools/apiUrlsTrans';

export const userApiUrls = apiUrlsTrans("api/user/", {
    // 1. 登录 (免鉴权)
    "login": {
        method: "POST",
        from: {} as {
            username: string;
            password: string;
        },
        to: {} as {
            token: string;
            role: "admin" | "user"; // 🌟 优势：可以直接使用精准的联合类型
        },
        auth: false
    },

    // 2. 创建用户 (仅限 admin, 且只能创建普通 user)
    "createUser": {
        method: "POST",
        from: {} as {
            username: string;
            password: string;
        },
        to: {} as {
            userId: number;
        },
        auth: true,
        roles: ["admin"]
    },

    // 3. 修改自己的用户名
    "updateUsername": {
        method: "POST",
        from: {} as {
            newUsername: string;
        },
        to: null, // 无返回值直接写 null 即可，或者写 {} as null
        auth: true
    },

    // 4. 修改自己的密码
    "updatePassword": {
        method: "POST",
        from: {} as {
            oldPassword: string;
            newPassword: string;
        },
        to: null,
        auth: true
    },

    // 5. 删除用户 (仅限 admin)
    "deleteUser": {
        method: "POST",
        from: {} as {
            targetUserId: number;
        },
        to: null,
        auth: true,
        roles: ["admin"]
    }
});