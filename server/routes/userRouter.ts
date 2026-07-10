import { Router } from 'express';
import { container } from 'tsyringe';
import { TransExpressRouter } from '@common/apis/tools/transExpressRouter';
import { userApiUrls } from '@common/apis/user';
import { UserService } from '../services/UserService';

export function useUserRouter(router: Router) {
    const userTransRouter = new TransExpressRouter(userApiUrls, router);
    const userService = container.resolve(UserService);

    // 1. 登录
    userTransRouter.setRouter('login', async (from) => {
        return userService.login(from.username, from.password);
    });

    // 2. 创建用户 (Admin)
    userTransRouter.setRouter('createUser', async (from) => {
        return userService.createUser(from.username, from.password);
    });

    // 3. 修改用户名 (使用 req.user.id 获取当前用户身份)
    userTransRouter.setRouter('updateUsername', async (from, req) => {
        const currentUserId = (req as any).user.id;
        return userService.updateUsername(currentUserId, from.newUsername);
    });

    // 4. 修改密码
    userTransRouter.setRouter('updatePassword', async (from, req) => {
        const currentUserId = (req as any).user.id;
        return userService.updatePassword(currentUserId, from.oldPassword, from.newPassword);
    });

    // 5. 删除用户
    userTransRouter.setRouter('deleteUser', async (from) => {
        return userService.deleteUser(from.targetUserId);
    });

    // 自动挂载兜底
    userTransRouter.autoMockUnimplemented();
}
