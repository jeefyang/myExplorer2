// 2. 魔法在这里：定义安全配置的互斥联合类型
type SecurityConfig =
    | {
        /** 是否鉴权 */
        auth?: false;
        /**
         * 角色列表
         */
        roles?: never;
    }  // 如果是免密接口，roles 必须不存在 (never)
    | {
        /** 是否鉴权 */
        auth: true;
        /**
          * 角色列表
          */
        roles?: string[];
    }; // 如果是加密接口，roles 是可选的字符串数组



export function apiUrlsTrans<F extends any, T extends any, D extends { [x in string]: {
    method: "GET" | "POST";
    from?: F;
    to?: T;
    /** 日志字段 */
    logAction?: string; // 如果有这个字段，后端自动挂载操作日志中间件记录数据库
    contentType?: "application/json" | "multipart/form-data";
} & SecurityConfig }>(headerUrl: string, o: D): { [x in keyof D]: {
    headerUrl: string;
    url: string;
    key: string;
} & D[x]; } {
    const newO = {} as { [x in keyof D]: { headerUrl: string; url: string; key: string; } & D[x] };
    for (const key in o) {
        const c = o[key as keyof D] || {};
        //@ts-ignore
        newO[key as keyof D] = { headerUrl, key, url: headerUrl + key, ...c };

    }
    return newO;
}

export type ResSendType<T> = {
    code?: number;
    msg?: string;
    data?: T;
    err?: any;
};
