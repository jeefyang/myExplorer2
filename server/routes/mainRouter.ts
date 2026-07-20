import { Router } from 'express';
import { useUserRouter } from './userRouter';
import { useFileRouter } from './fileRouter';

const mainRouter: Router = Router();

useUserRouter(mainRouter);
useFileRouter(mainRouter);


// 2. 【关键】在所有路由之后，定义 404 处理中间件
mainRouter.use((req, res) => {
    // 设置状态码为 404
    res.status(404);

    // 根据需求返回不同格式的响应
    // 例如，返回 JSON (适合 API)
    res.json({
        code: 404,
        msg: "请求不存在",
        err: {
            path: req.originalUrl
        }
    });
});


export default mainRouter;

