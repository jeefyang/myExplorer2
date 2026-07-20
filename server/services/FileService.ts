import { injectable } from 'tsyringe';
import fs from 'fs';
import path from 'path';
import os from 'os';

import type { FileEntry, FileListResult, FileProperties } from '@common/apis/file';

/** 将字节转换为可读格式 */
function formatSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const k = 1024;
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const idx = Math.min(i, units.length - 1);
    const val = bytes / Math.pow(k, idx);
    return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

/** 获取文件扩展名（不含点，目录返回空字符串） */
function getExtension(name: string, isDirectory: boolean): string {
    if (isDirectory) return '';
    const dotIdx = name.lastIndexOf('.');
    if (dotIdx <= 0) return '';
    return name.slice(dotIdx + 1).toLowerCase();
}

/** 判断是否为隐藏文件/目录（以 . 开头 或 Windows 隐藏属性） */
function isHidden(name: string, fullPath: string): boolean {
    // Unix 风格隐藏
    if (name.startsWith('.')) return true;
    try {
        // Windows 隐藏属性检测
        const attrs = fs.statSync(fullPath);
        // 在 Windows 上检查 FILE_ATTRIBUTE_HIDDEN (2)
        if (process.platform === 'win32' && (attrs.mode & 0o1000000) === 0) {
            // 无法直接从 mode 判断 Windows 隐藏属性，使用 Windows API 变通
            // 简单判断：以 $ 开头或系统文件
            if (name.startsWith('$')) return true;
        }
    } catch {
        // 忽略错误
    }
    return false;
}

/** 判断路径是否为 Windows/Linux 根目录 */
function isRootDir(p: string): boolean {
    const parsed = path.parse(p);
    // Linux 根 /
    if (parsed.root === p && p.length === 1) return true;
    // Windows 根 D:\ 或 \
    if (process.platform === 'win32') {
        if (parsed.root === p) return true;
        // 处理 C: 形式（无斜杠）
        if (/^[a-zA-Z]:$/.test(p)) return true;
    }
    return false;
}

/** 获取父目录路径 */
function getParentDir(p: string): string | null {
    const normalized = path.resolve(p);
    if (isRootDir(normalized)) return null;
    const parent = path.dirname(normalized);
    // 如果 dirname 和原路径相同，说明已是根
    if (parent === normalized) return null;
    return parent;
}

@injectable()
export class FileService {

    /**
     * 获取指定路径下的文件/目录列表
     * 排序规则：目录在前，文件和目录各自按名称（不区分大小写）排序
     */
    public listDirectory(dirPath: string): FileListResult {
        const absolutePath = path.resolve(dirPath || '/');

        // 检查路径是否存在
        if (!fs.existsSync(absolutePath)) {
            throw new Error(`路径不存在: ${absolutePath}`);
        }

        const stat = fs.statSync(absolutePath);
        if (!stat.isDirectory()) {
            throw new Error(`路径不是目录: ${absolutePath}`);
        }

        const entries: FileEntry[] = [];
        let dirCount = 0;
        let fileCount = 0;

        const dirEntries = fs.readdirSync(absolutePath, { withFileTypes: true });

        for (const entry of dirEntries) {
            const fullPath = path.join(absolutePath, entry.name);
            try {
                const entryStat = fs.statSync(fullPath);
                const isDir = entry.isDirectory();
                const ext = getExtension(entry.name, isDir);

                entries.push({
                    name: entry.name,
                    path: fullPath,
                    isDirectory: isDir,
                    size: isDir ? 0 : entryStat.size,
                    sizeFormatted: isDir ? '-' : formatSize(entryStat.size),
                    modifiedAt: entryStat.mtime.toISOString(),
                    extension: ext,
                    isHidden: isHidden(entry.name, fullPath),
                });

                if (isDir) dirCount++;
                else fileCount++;
            } catch {
                // 权限不够等错误，跳过该条目
                entries.push({
                    name: entry.name,
                    path: fullPath,
                    isDirectory: entry.isDirectory(),
                    size: 0,
                    sizeFormatted: '-',
                    modifiedAt: '',
                    extension: '',
                    isHidden: isHidden(entry.name, fullPath),
                });
            }
        }

        // 排序：目录在前，然后按名称不区分大小写排序
        entries.sort((a, b) => {
            if (a.isDirectory !== b.isDirectory) {
                return a.isDirectory ? -1 : 1;
            }
            return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        });

        return {
            currentPath: absolutePath,
            parentPath: getParentDir(absolutePath),
            entries,
            summary: {
                totalCount: entries.length,
                dirCount,
                fileCount,
            },
        };
    }

    /**
     * 获取上一级目录路径
     * 若已是根目录（如 / 或 C:\），则返回自身
     */
    public getParent(currentPath: string): { parentPath: string } {
        const absolutePath = path.resolve(currentPath || '/');
        let parentPath: string;

        if (isRootDir(absolutePath)) {
            // Windows 根目录：尝试列出所有盘符作为父
            if (process.platform === 'win32') {
                // 特殊处理：根目录的父级返回 "计算机" 虚拟根
                parentPath = absolutePath;
            } else {
                parentPath = absolutePath;
            }
        } else {
            parentPath = path.dirname(absolutePath);
        }

        return { parentPath };
    }

    /**
     * 获取文件/目录的详细属性
     */
    public getProperties(filePath: string): FileProperties {
        const absolutePath = path.resolve(filePath || '');

        if (!fs.existsSync(absolutePath)) {
            throw new Error(`路径不存在: ${absolutePath}`);
        }

        const stat = fs.statSync(absolutePath);
        const isDir = stat.isDirectory();
        const name = path.basename(absolutePath);
        const ext = getExtension(name, isDir);

        // 权限字符串
        const mode = stat.mode;
        const permStr =
            (mode & 0o400 ? 'r' : '-') +
            (mode & 0o200 ? 'w' : '-') +
            (mode & 0o100 ? 'x' : '-') +
            (mode & 0o040 ? 'r' : '-') +
            (mode & 0o020 ? 'w' : '-') +
            (mode & 0o010 ? 'x' : '-') +
            (mode & 0o004 ? 'r' : '-') +
            (mode & 0o002 ? 'w' : '-') +
            (mode & 0o001 ? 'x' : '-');

        // 目录下子项数量
        let childCount: number | undefined;
        if (isDir) {
            try {
                childCount = fs.readdirSync(absolutePath).length;
            } catch {
                childCount = 0;
            }
        }

        return {
            name,
            path: absolutePath,
            isDirectory: isDir,
            size: stat.size,
            sizeFormatted: isDir ? '-' : formatSize(stat.size),
            blocks: isDir ? (childCount ?? 0) : stat.blocks,
            modifiedAt: stat.mtime.toISOString(),
            createdAt: stat.birthtime.toISOString(),
            accessedAt: stat.atime.toISOString(),
            extension: ext,
            permissions: permStr,
            isHidden: isHidden(name, absolutePath),
            childCount,
        };
    }
}
