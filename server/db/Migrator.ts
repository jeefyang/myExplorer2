// src/database/Migrator.ts
import { injectable } from 'tsyringe';
import * as fs from 'fs';
import * as path from 'path';
import { DatabaseManager } from './DatabaseManager';
import { Migration } from './Migration.js';

@injectable()
export class Migrator {
    constructor(private dbManager: DatabaseManager) { }

    /**
     * 🌟 异步扫描并执行迁移
     */
    public async migrate(): Promise<void> {
        const db = this.dbManager.db;

        // 1. 确保系统版本表存在
        db.exec(`
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                description TEXT,
                migrated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // 2. 获取当前数据库已执行的最高版本
        const row = db.prepare('SELECT MAX(version) as currentVersion FROM schema_migrations').get() as { currentVersion: number | null; };
        const currentVersion = row?.currentVersion ?? 0;



        // 3. 动态扫描 migrations 文件夹

        const migrationsDir = "./migrations";
        if (!fs.existsSync(path.join('./server/db', migrationsDir))) {
            console.warn(`[Migrator] 未找到 ${migrationsDir} 目录，跳过数据库升级。`);
            return;
        }

        // 使用 Vite 的 glob 导入所有迁移文件
        // 注意：路径相对于当前文件
        const migrationModules = import.meta.glob('./migrations/*.ts', {
            eager: false,
            import: 'migration'
        });
        console.log("migrationModules", migrationModules);
        const pendingMigrations: Migration[] = [];

        // 4. 遍历解析文件内容
        for (const [path, importFn] of Object.entries(migrationModules)) {
            console.log("path", path);
            const module = await importFn() as { default?: Migration; };
            const migration: Migration = <any>(module?.default || module);

            // 筛选出大于当前版本的脚本
            if (migration && migration.version > currentVersion) {
                pendingMigrations.push(migration);
            }
        }
        console.log('[Migrator] 待升级的脚本:', pendingMigrations);
        if (pendingMigrations.length === 0) {
            console.log('[Migrator] 数据库结构已是最新，无需升级。');
            return;
        }

        // 5. 严格按照版本号从小到大排序 (防止文件读取顺序错乱)
        pendingMigrations.sort((a, b) => a.version - b.version);

        // 6. 使用事务一并执行所有挂起的升级
        const runMigrations = db.transaction(() => {
            for (const migration of pendingMigrations) {
                console.log(`[Migrator] 🚀 正在执行升级 [v${migration.version}]: ${migration.description}...`);

                migration.up(db); // 执行 DDL

                db.prepare('INSERT INTO schema_migrations (version, description) VALUES (?, ?)')
                    .run(migration.version, migration.description);
            }
        });

        try {
            runMigrations();
            console.log(`[Migrator] ✅ 成功执行了 ${pendingMigrations.length} 个数据库升级脚本！`);
        } catch (error) {
            console.error('[Migrator] ❌ 数据库升级失败，已自动回滚！错误详情:', error);
            throw error;
        }
    }
}