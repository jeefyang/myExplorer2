import { injectable } from 'tsyringe';
import { DatabaseManager } from '../DatabaseManager';

export interface UserRow {
    id: number;
    username: string;
    nickname?: string;
    password?: string; // 哈希后的密码
    role: 'admin' | 'user';
}

/** user_options 表行 */
export interface UserOptionsRow {
    id: number;
    user_id: number;
    /** JSON 字符串 — 用户选项 */
    options: string;
    /** JSON 字符串 — 缓存数据 */
    cache_data: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * 尝试解析 JSON 字符串，解析失败返回默认值
 */
function tryParse<T>(jsonStr: string | null | undefined, fallback: T): T {
    if (!jsonStr) return fallback;
    try {
        return JSON.parse(jsonStr) as T;
    } catch {
        return fallback;
    }
}

@injectable()
export class UserRepository {
    constructor(private dbManager: DatabaseManager) { }

    // ====== 用户基础操作 ======

    findByUsername(username: string): UserRow | undefined {
        return this.dbManager.db.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserRow | undefined;
    }

    findById(id: number): UserRow | undefined {
        return this.dbManager.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    }

    create(username: string, passwordHash: string) {
        const info = this.dbManager.db.prepare('INSERT INTO users (username, password, role) VALUES (?, ?, ?)')
            .run(username, passwordHash, 'user');
        return info.lastInsertRowid as number;
    }

    updateUsername(id: number, newUsername: string) {
        this.dbManager.db.prepare('UPDATE users SET username = ? WHERE id = ?').run(newUsername, id);
    }

    updatePassword(id: number, newPasswordHash: string) {
        this.dbManager.db.prepare('UPDATE users SET password = ? WHERE id = ?').run(newPasswordHash, id);
    }

    deleteById(id: number) {
        this.dbManager.db.prepare('DELETE FROM users WHERE id = ?').run(id);
    }

    // ====== 用户配置 (user_options) ======

    /** 获取用户配置行 */
    findOptionsByUserId(userId: number): UserOptionsRow | undefined {
        return this.dbManager.db.prepare('SELECT * FROM user_options WHERE user_id = ?').get(userId) as UserOptionsRow | undefined;
    }

    /** 读取指定选项的值（解析 JSON 后按 key 取值） */
    getOption<T = string>(userId: number, key: string, defaultValue?: T): T | undefined {
        const row = this.findOptionsByUserId(userId);
        if (!row) return defaultValue;
        const options = tryParse<Record<string, any>>(row.options, {});
        return (key in options ? options[key] : defaultValue) as T | undefined;
    }

    /** 读取全部选项（已解析为对象） */
    getAllOptions<T extends Record<string, any> = Record<string, any>>(userId: number): T | null {
        const row = this.findOptionsByUserId(userId);
        if (!row) return null;
        return tryParse<T>(row.options, {} as T);
    }

    /**
     * 设置单个选项值
     * 若该用户尚无配置行则自动创建（UPSERT）
     */
    setOption(userId: number, key: string, value: any) {
        const row = this.findOptionsByUserId(userId);
        const options = row ? tryParse<Record<string, any>>(row.options, {}) : {};

        options[key] = value;

        const jsonOptions = JSON.stringify(options);

        this.dbManager.db.prepare(`
            INSERT INTO user_options (user_id, options, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                options = excluded.options,
                updated_at = CURRENT_TIMESTAMP
        `).run(userId, jsonOptions);
    }

    /**
     * 批量合并选项（与已有选项合并）
     */
    setOptions(userId: number, partialOptions: Record<string, any>) {
        const row = this.findOptionsByUserId(userId);
        const currentOptions = row ? tryParse<Record<string, any>>(row.options, {}) : {};

        const merged = { ...currentOptions, ...partialOptions };
        const jsonOptions = JSON.stringify(merged);

        this.dbManager.db.prepare(`
            INSERT INTO user_options (user_id, options, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                options = excluded.options,
                updated_at = CURRENT_TIMESTAMP
        `).run(userId, jsonOptions);
    }

    /** 删除指定选项键 */
    deleteOption(userId: number, key: string) {
        const row = this.findOptionsByUserId(userId);
        if (!row) return;

        const options = tryParse<Record<string, any>>(row.options, {});
        delete options[key];

        const jsonOptions = JSON.stringify(options);
        this.dbManager.db.prepare(`
            INSERT INTO user_options (user_id, options, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                options = excluded.options,
                updated_at = CURRENT_TIMESTAMP
        `).run(userId, jsonOptions);
    }

    // ====== 缓存数据 (cache_data) ======

    /** 读取缓存数据（已解析） */
    getCacheData<T = any>(userId: number): T | null {
        const row = this.findOptionsByUserId(userId);
        if (!row) return null;
        return tryParse<T | null>(row.cache_data, null);
    }

    /** 写入缓存数据（完整替换） */
    setCacheData(userId: number, data: any) {
        const jsonData = JSON.stringify(data);

        this.dbManager.db.prepare(`
            INSERT INTO user_options (user_id, options, cache_data, updated_at)
            VALUES (?, '{}', ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                cache_data = excluded.cache_data,
                updated_at = CURRENT_TIMESTAMP
        `).run(userId, jsonData);
    }

    /** 更新缓存中的指定字段（合并到现有 cache_data） */
    patchCacheData(userId: number, partialData: Record<string, any>) {
        const row = this.findOptionsByUserId(userId);
        const current = row ? tryParse<Record<string, any>>(row.cache_data, {}) : {};

        const merged = { ...current, ...partialData };
        const jsonData = JSON.stringify(merged);

        this.dbManager.db.prepare(`
            INSERT INTO user_options (user_id, options, cache_data, updated_at)
            VALUES (?, '{}', ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                cache_data = excluded.cache_data,
                updated_at = CURRENT_TIMESTAMP
        `).run(userId, jsonData);
    }

    /** 删除缓存数据（置为 NULL） */
    clearCacheData(userId: number) {
        this.dbManager.db.prepare(`
            INSERT INTO user_options (user_id, options, cache_data, updated_at)
            VALUES (?, '{}', NULL, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                cache_data = NULL,
                updated_at = CURRENT_TIMESTAMP
        `).run(userId);
    }
}
