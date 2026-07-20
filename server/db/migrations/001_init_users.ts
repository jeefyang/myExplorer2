// src/database/migrations/001_init_users.ts
import type { Migration } from '../Migration.js';
import bcrypt from 'bcryptjs';

export const migration: Migration = {
    version: 1,
    description: '初始化',
    up: (db) => {
        db.exec(`

            -- 1. 用户表
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                nickname TEXT,
                password TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            -- 2. 任务表
            CREATE TABLE tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                operation TEXT NOT NULL,          -- 'copy', 'move', 'zip', 'unzip', 'delete', etc.
                status TEXT NOT NULL,             -- 'pending', 'processing', 'completed', 'failed', 'cancelled'
                priority INTEGER DEFAULT 0,
                
                -- 核心参数
                source_path TEXT NOT NULL,
                target_path TEXT,
                -- 操作选项（JSON 格式）
                options TEXT,                     -- JSON 格式存储额外参数，如压缩等级、是否覆盖等

                -- 统计信息（用于快速展示进度）
                total_count INTEGER NOT NULL,     -- 总文件数
                processed_count INTEGER DEFAULT 0, -- 已处理文件数
                failed_count INTEGER DEFAULT 0,   -- 失败文件数
                total_size INTEGER,               -- 总大小（字节），用于显示更精确的进度
                
                -- 关键字段：存储实时详情（JSON 格式）
                progress_detail TEXT,             -- 存储进度详情，如 {"total": 1000, "processed": 350, "currentFile": "abc.txt"}
                
                -- 错误记录（只记录失败的摘要信息）
                error_summary TEXT,               -- JSON：{"failedPaths": ["a.jpg"], "errorMessages": ["权限不足"]}
                -- 错误与结果
                error_message TEXT,
                result_info TEXT,                 -- 存储任务结果摘要，如 {"size": 1024, "fileCount": 10}
                
                -- 时间戳
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                started_at DATETIME,
                updated_at DATETIME,              -- 新增：记录最后一次进度更新的时间
                completed_at DATETIME,
                
                -- 归属信息
                worker_id TEXT,                   -- 记录是哪个子进程在处理该任务
                user_id TEXT                      -- 如果有用户系统，可以关联用户
            );

            -- 索引优化
            CREATE INDEX idx_tasks_status ON tasks(status);
            -- 待处理任务：按优先级和创建时间排序
            CREATE INDEX idx_tasks_pending ON tasks(priority DESC, created_at) WHERE status = 'pending';
            -- 进行中任务：按 worker 查询
            CREATE INDEX idx_tasks_processing_by_worker ON tasks(worker_id) WHERE status = 'processing';
            -- 失败任务：按时间排序，用于重试
            CREATE INDEX idx_tasks_failed ON tasks(created_at) WHERE status = 'failed';
            CREATE INDEX idx_tasks_created ON tasks(created_at DESC);

            -- 3. 用户会话表 (用于认证)
            CREATE TABLE IF NOT EXISTS user_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token TEXT UNIQUE NOT NULL,
                expires_at DATETIME NOT NULL,
                ip_address TEXT,
                user_agent TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            CREATE INDEX idx_sessions_token ON user_sessions(token);
            CREATE INDEX idx_sessions_expires ON user_sessions(expires_at);

            -- 4. 系统配置表
            CREATE TABLE IF NOT EXISTS system_config (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                description TEXT,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            -- 插入一些默认配置
            INSERT OR IGNORE INTO system_config (key, value, description) VALUES 
                ('max_concurrent_tasks', '5', '最大并发任务数'),
                ('log_level', 'info', '日志级别: debug, info, warn, error');

            -- 5. 任务组表 (用于聚合批量操作)
            CREATE TABLE IF NOT EXISTS task_groups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                operation TEXT NOT NULL,          -- 'copy', 'move', 'zip', etc.
                status TEXT NOT NULL,             -- 'pending', 'processing', 'completed', 'failed'
                total_count INTEGER DEFAULT 0,
                completed_count INTEGER DEFAULT 0,
                failed_count INTEGER DEFAULT 0,
                source_dir TEXT,
                target_dir TEXT NOT NULL,
                options TEXT,                     -- JSON 格式的全局选项
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                started_at DATETIME,
                completed_at DATETIME,
                user_id INTEGER,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );
            CREATE INDEX idx_task_groups_status ON task_groups(status);
            CREATE INDEX idx_task_groups_user ON task_groups(user_id);

            -- 然后需要修改 tasks 表，增加 group_id 字段以关联任务组
            -- 如果 tasks 表已存在，使用 ALTER TABLE
            ALTER TABLE tasks ADD COLUMN group_id INTEGER REFERENCES task_groups(id);
            CREATE INDEX idx_tasks_group ON tasks(group_id);

            -- 6.密码记录表
            CREATE TABLE IF NOT EXISTS password_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                password TEXT NOT NULL UNIQUE,           -- 密码（唯一）
                category TEXT,                           -- 可选分类（如：常用、临时、项目A、测试等）
                correct_count INTEGER DEFAULT 0,          -- 正确解压次数
                total_attempts INTEGER DEFAULT 0,         -- 总尝试次数（可选）
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            -- 7.密码使用记录表
            CREATE TABLE IF NOT EXISTS password_usage (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                password_id INTEGER NOT NULL,             -- 关联密码记录ID
                file_path TEXT NOT NULL,                  -- 解压的文件路径
                is_success BOOLEAN DEFAULT 0,             -- 是否成功
                attempt_time DATETIME DEFAULT CURRENT_TIMESTAMP,
                error_message TEXT,                       -- 失败时的错误信息（可选）
                FOREIGN KEY (password_id) REFERENCES password_records(id) ON DELETE CASCADE
            );

            -- 创建索引提高查询效率
            CREATE INDEX idx_password_usage_password_id ON password_usage(password_id);
            CREATE INDEX idx_password_usage_file_path ON password_usage(file_path);
            CREATE INDEX idx_password_usage_attempt_time ON password_usage(attempt_time);
            CREATE INDEX idx_password_records_category ON password_records(category);
            CREATE INDEX idx_password_category_success ON password_records(category, correct_count DESC);


            -- 8. 用户配置表
            CREATE TABLE IF NOT EXISTS user_options (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER UNIQUE NOT NULL,
                options TEXT NOT NULL,                    -- JSON 用户选项
                cache_data TEXT,                          -- JSON 缓存数据 
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

                    `);

        const salt = bcrypt.genSaltSync(10);
        const adminHash = bcrypt.hashSync('admin', salt);

        db.prepare(`
            INSERT OR IGNORE INTO users (username, password, role) 
            VALUES (?, ?, ?)
        `).run('admin', adminHash, 'admin');
    }
};