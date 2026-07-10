import { Router, type Request, type Response, type NextFunction } from "express";
import multer, { type Options, type Multer } from "multer";
import { apiUrlsTrans } from "./apiUrlsTrans";

// 1. 默认的隐式配置
const defaultOptions: Options = {
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 } // 默认限制 10MB
};

/**
 * 🚀 智能多部分表单补丁（增强版）
 * @param router Express Router 实例
 * @param transObj 契约字典对象
 * @param multerConfig 可选：支持传入自定义的 Multer 配置项(Options) 或 已经实例化的 Multer 实例
 */
export function patchMultipartSupport<T extends ReturnType<typeof apiUrlsTrans>>(
    router: Router,
    transObj: T,
    multerConfig?: Options | Multer
) {
    // 🌟 核心点 1：智能识别并初始化 Multer 实例
    let upload: Multer;

    if (multerConfig && typeof (multerConfig as any).any === "function") {
        // 如果外部直接传了 new 出来的 multer 实例，直接复用
        upload = multerConfig as Multer;
    } else {
        // 如果传的是配置对象或没传，则进行深度合并/兜底
        upload = multer(multerConfig ? { ...defaultOptions, ...multerConfig as Options } : defaultOptions);
    }

    // 提取统一的文件缝合逻辑，保持代码干练
    const appendFileToBody = (body: any, fieldName: string, file: any) => {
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

    for (const key in transObj) {
        const item = transObj[key];

        if (item?.method === "POST" && item?.contentType === "multipart/form-data") {
            const path = "/" + item.url;

            // 🌟 核心点 2：挂载拦截
            router.post(path, upload.any(), (req: Request, res: Response, next: NextFunction) => {
                req.body = req.body || {};

                // 2.1 兼容 req.files (多文件或默认 any() 情况)
                if (req.files) {
                    // 考虑极端的由外部配置引发的各种格式情况（数组或对象字典）
                    const filesList = Array.isArray(req.files)
                        ? req.files
                        : Object.values(req.files).flat();

                    filesList.forEach((file: any) => {
                        appendFileToBody(req.body, file.fieldname, file);
                    });
                }

                // 2.2 兼容 req.file (单文件情况)
                // 预防外部如果后续改动了拦截机制、或者特定单文件上传中间件干扰时导致的 req.file 漏网
                if (req.file) {
                    appendFileToBody(req.body, req.file.fieldname, req.file);
                }

                next();
            });
        }
    }
}