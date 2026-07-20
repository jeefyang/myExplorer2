import { Router } from 'express';
import { container } from 'tsyringe';
import { TransExpressRouter } from '@common/apis/tools/transExpressRouter';
import { fileApiUrls } from '@common/apis/file';
import { FileService } from '../services/FileService';

export function useFileRouter(router: Router) {
    const fileTransRouter = new TransExpressRouter(fileApiUrls, router);
    const fileService = container.resolve(FileService);

    // 1. 获取文件列表
    fileTransRouter.setRouter('list', async (from) => {
        try {
            const result = fileService.listDirectory(from.path);
            return { data: result };
        } catch (error: any) {
            return { err: error.message || '读取目录失败', code: 400 };
        }
    });

    // 2. 获取上一级路径
    fileTransRouter.setRouter('parent', async (from) => {
        try {
            const result = fileService.getParent(from.path);
            return { data: result };
        } catch (error: any) {
            return { err: error.message || '获取上级目录失败', code: 400 };
        }
    });

    // 3. 获取文件/目录属性
    fileTransRouter.setRouter('properties', async (from) => {
        try {
            const result = fileService.getProperties(from.path);
            return { data: result };
        } catch (error: any) {
            return { err: error.message || '获取属性失败', code: 400 };
        }
    });

    // 自动挂载未实现接口的兜底响应
    fileTransRouter.autoMockUnimplemented();
}
