import type { apiUrlsTrans, ResSendType } from "./apiUrlsTrans";

type HookRouteType = ReturnType<typeof apiUrlsTrans>[keyof ReturnType<typeof apiUrlsTrans>];
export interface GlobalFetchHooks {
    beforeFetch?: (
        key: string,
        route: HookRouteType,
        data: any,
        defaultHeaders: Record<string, string>,
    ) => Promise<{ headers?: Record<string, string>; data?: any; } | false | void>;
    afterFetch?: (key: string, route: HookRouteType, res: any) => Promise<boolean | void>;
    onError?: (key: string, err: any) => void;
}

const staticErrFn = async (key: string, err: any) => {
    return {
        code: 666,
        msg: err.message || "网络请求异常",
        err: err
    };
};

export class TransFetch<T extends ReturnType<typeof apiUrlsTrans>> {
    static globalHooks: GlobalFetchHooks = {};

    constructor(public transObj: T, public prevUrl: string = '') { }

    getErrFn: (<K extends keyof T>(key: K, err: any) => Promise<ResSendType<T[K]["to"]>>) | undefined = undefined;

    async request<K extends keyof T>(key: K, reqData?: T[K]["from"]): Promise<ResSendType<T[K]["to"]>> {
        try {
            const item = this.transObj[key];
            if (!item) {
                throw new Error(`[TransFetch] 接口 ${String(key)} 未在字典中定义`);
            }
            let data = reqData;
            let headers: Record<string, string> = {};

            // 🌟 1. 初步判断 Content-Type (FormData 先不设)
            const isMultipart = item.contentType === "multipart/form-data";
            if (item.method === "POST" && !isMultipart) {
                headers["Content-Type"] = "application/json";
            }

            // ====== 🌟 2. 执行全局前置拦截 ======
            if (TransFetch.globalHooks.beforeFetch) {
                const hookResult = await TransFetch.globalHooks.beforeFetch(String(key), item, data, headers);
                if (hookResult === false) {
                    return { code: 499, msg: "请求被客户端拦截", data: null } as any;
                }
                if (hookResult) {
                    if (hookResult.headers) headers = hookResult.headers;
                    if (hookResult.data) data = hookResult.data;
                }
            }

            // 🌟 3. 组装 URL (兼容过滤空值)
            let url = this.prevUrl + item.url;
            if (item.method === "GET" && data) {
                const cleanData = Object.entries(data).reduce((acc, [k, v]) => {
                    if (v !== undefined && v !== null) acc[k] = String(v);
                    return acc;
                }, {} as Record<string, string>);
                const qs = new URLSearchParams(cleanData).toString();
                if (qs) url += `?${qs}`;
            }

            // ====== 🌟 4. 智能构建 Body 核心逻辑 ======
            let requestBody: BodyInit | undefined = undefined;

            if (item.method === "POST" && data) {
                if (isMultipart) {
                    // 动态构建 FormData
                    const formData = new FormData();
                    Object.entries(data).forEach(([k, v]) => {
                        if (v !== undefined && v !== null) {
                            // 兼容 File/Blob 对象
                            if (v instanceof Blob || v instanceof File) {
                                formData.append(k, v);
                            }
                            // 兼容数组表单（比如多图上传：files: [file1, file2]）
                            else if (Array.isArray(v)) {
                                v.forEach(val => formData.append(k, val instanceof Blob ? val : String(val)));
                            }
                            // 常规字符串/数字类型
                            else {
                                formData.append(k, String(v));
                            }
                        }
                    });
                    requestBody = formData;

                    // 🚨 终极防呆：强制删除拦截器中可能意外加上的 Content-Type
                    // 否则浏览器不会自动补全 boundary 边界字符串，导致后端解析直接崩溃！
                    delete headers["Content-Type"];
                    delete headers["content-type"]; // 兼容全小写情况
                } else {
                    requestBody = JSON.stringify(data);
                }
            }
            // ===========================================

            const response = await fetch(url, {
                method: item.method,
                body: requestBody,
                headers
            });

            let res: any;
            try {
                res = await response.json();
            } catch (parseErr) {
                throw new Error(`HTTP ${response.status}: 服务器返回了非标准 JSON 数据`);
            }

            if (TransFetch.globalHooks.afterFetch) {
                await TransFetch.globalHooks.afterFetch(String(key), item, res);
            }

            return res;
        }
        catch (err) {
            if (TransFetch.globalHooks.onError) {
                TransFetch.globalHooks.onError(String(key), err);
            }
            if (this.getErrFn) {
                return this.getErrFn(key, err);
            }
            return staticErrFn(String(key), err) as Promise<ResSendType<T[K]["to"]>>;
        }
    }
}