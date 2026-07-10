import { apiUrlsTrans, type ResSendType } from "./apiUrlsTrans";
import { Router, type Response, type Request, type NextFunction } from 'express';
import multer, { type Options, type Multer } from "multer";


type TransType = ReturnType<typeof apiUrlsTrans>;

// 1. 上传默认的隐式配置
const defaultMulterOptions: Options = {
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 } // 默认限制 10MB
};

// 🌟 1. 定义全局拦截器类型
export interface GlobalTransHooks {
    // 请求前触发（拿来做鉴权、全局参数校验）
    // 返回 ResSendType 则代表拦截请求，不往下执行业务逻辑
    beforeRequest?: (req: Request, res: Response, item: TransType[keyof TransType], key: keyof TransType) => Promise<ResSendType<any> | void>;

    // 请求结束后触发（拿来做日志、埋点）
    // 支持异步，不阻塞主流程
    afterRequest?: (req: Request, res: Response, item: TransType[keyof TransType], key: keyof TransType, timeCost: number) => void | Promise<void>;
}

export class TransExpressRouter<T extends ReturnType<typeof apiUrlsTrans>> {
    // 🌟 2. 静态属性：全局生效，整个项目只需配置一次！
    static globalHooks: GlobalTransHooks = {};

    private implementedKeys = new Set<keyof T>();

    // 🌟 优化：router 改为可选，默认自动创建
    public router: Router;

    // 🌟 核心点 1：智能识别并初始化 Multer 实例
    public upload: Multer;
    constructor(public transObj: T, router?: Router, multerConfig?: Options | Multer) {
        this.router = router || Router();
        if (multerConfig && typeof (multerConfig as any).any === "function") {
            // 如果外部直接传了 new 出来的 multer 实例，直接复用
            this.upload = multerConfig as Multer;
        } else {
            // 如果传的是配置对象或没传，则进行深度合并/兜底
            this.upload = multer(multerConfig ? { ...defaultMulterOptions, ...multerConfig as Options } : defaultMulterOptions);
        }
    }

    /** 提取统一的文件缝合逻辑，保持代码干练 */
    private _appendFileToBody(body: any, fieldName: string, file: any) {
        if (body[fieldName]) {
            if (Array.isArray(body[fieldName])) {
                body[fieldName].push(file);
            } else {
                body[fieldName] = [body[fieldName], file];
            }
        } else {
            body[fieldName] = file;
        }
    };

    setRouter<K extends keyof T>(
        key: K,
        cb: (from: T[K]["from"], req: Request, res: Response, fullOP: T[K]) => Promise<ResSendType<T[K]["to"]>>
    ) {
        const item = this.transObj[key];
        this.implementedKeys.add(key);


        const url = item.url.startsWith('/') ? item.url : '/' + item.url;
        // 🌟 1. 准备一个专属于当前路由的中间件队列
        const middlewares: any[] = [];
        // 如果上传就额外处理
        if (item?.method == "POST" && item?.contentType === "multipart/form-data") {
            middlewares.push(this.upload.any()); // 核心点：先解析二进制流
            middlewares.push((req: Request, res: Response, next: NextFunction) => {
                req.body = req.body || {};
                if (req.files) {
                    const filesList = Array.isArray(req.files) ? req.files : Object.values(req.files).flat();
                    filesList.forEach((file: any) => {
                        this._appendFileToBody(req.body, file.fieldname, file);
                    });
                }
                if (req.file) {
                    this._appendFileToBody(req.body, req.file.fieldname, req.file);
                }
                next(); // 缝合完毕，放行
            });
        }
        const fn = async (from: any, req: Request, res: Response, fullOP: any) => {
            const startTime = Date.now();

            try {
                // ====== 🌟 3. 执行全局前置拦截 (鉴权) ======
                if (TransExpressRouter.globalHooks.beforeRequest) {
                    const interceptRes = await TransExpressRouter.globalHooks.beforeRequest(req, res, fullOP, String(key));

                    // 防御性编程：如果开发者在 Hook 里已经手动 res.send 了，直接终止
                    if (res.headersSent) return;

                    // 如果拦截器返回了对象，代表需要拦截并返回错误
                    if (interceptRes) {
                        const code = interceptRes.code || 403;
                        res.status(code).json({
                            code: code,
                            msg: interceptRes.msg || "拒绝访问",
                            data: interceptRes.data
                        });
                        return; // 中断，不执行业务 cb
                    };
                }
                // ==========================================

                // 执行你的业务回调
                const data = await cb(from, req, res, fullOP);

                // 再次检查 headersSent，防止 cb 内部误调用了 res.send
                if (res.headersSent) return;

                if (data.err) {
                    const code = data.code || 500;
                    res.status(code).json({
                        code: code,
                        msg: data.msg || "操作错误",
                        err: process.env.NODE_ENV === 'development' ? (data.err?.stack || data.err) : (data.err?.message || typeof data.err === "string" ? data.err : "")
                    });
                } else {
                    const code = data.code || 200;
                    res.status(code).json({
                        code: code,
                        msg: data.msg || "操作成功",
                        data: data.data
                    });
                }

                // ====== 🌟 4. 执行全局后置拦截 (日志) ======
                if (TransExpressRouter.globalHooks.afterRequest && !data.err) {
                    // 注意：这里不加 await，让日志逻辑作为“旁路”异步执行，绝不拖慢接口响应速度
                    try {
                        TransExpressRouter.globalHooks.afterRequest(req, res, fullOP, String(key), Date.now() - startTime);
                    } catch (logErr) {
                        console.error("[TransRouter] afterRequest 钩子执行失败:", logErr);
                    }
                }
                // ==========================================
            }
            catch (err) {
                if (!res.headersSent) {
                    const code = 503;
                    res.status(code).json({ code, msg: "服务器内部异常", err: err });
                }
            }
        };
        if (item?.method == "GET") {
            this.router.get(url, ...middlewares, async (req, res) => {
                const from = req.query as T[K]["from"];
                await fn(from, req, res, item);
            });
        }
        else if (item?.method == "POST") {
            this.router.post(url, ...middlewares, async (req, res) => {
                const from = req.body as T[K]["from"];
                await fn(from, req, res, item);
            });
        }
    }

    autoMockUnimplemented() {
        for (const key in this.transObj) {
            if (this.implementedKeys.has(key as keyof T)) continue;
            const item = this.transObj[key as keyof T];
            const mockHandler = (req: Request, res: Response) => {
                res.status(501).json({ code: 501, msg: `接口 [${String(key)}] 开发中...`, data: null });
            };
            const url = item.url.startsWith('/') ? item.url : '/' + item.url;
            if (item?.method === "GET") this.router.get(url, mockHandler);
            else if (item?.method === "POST") this.router.post(url, mockHandler);
        }
    }
}