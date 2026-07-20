import { injectable } from 'tsyringe';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRepository } from '../db/repositories/UserRepository';
import type { UserOptionsRow } from '../db/repositories/UserRepository';

// JWT 密钥，实际项目应放在 .env 环境变量中
const JWT_SECRET = 'my_super_secret_key';

@injectable()
export class UserService {
    constructor(private userRepo: UserRepository) { }

    // 延迟加载，避免循环依赖(例子)
    // constructor(
    //     @inject(delay(() => OrderService)) private orderService: OrderService
    // ) {}

    /** 登录并签发 Token */
    public login(username: string, password: string) {
        const user = this.userRepo.findByUsername(username);
        if (!user || !user.password) {
            return { err: "用户名或密码错误" };
        }

        // 比对密码明文和数据库中的哈希值
        const isValid = bcrypt.compareSync(password, user.password);
        if (!isValid) return { err: "用户名或密码错误" };

        // 签发 JWT Token，将用户 id 和 role 放入 Payload
        const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

        return { data: { token, role: user.role } };
    }

    /** 创建普通用户 */
    public createUser(username: string, password: string) {
        if (username.length < 3 || password.length < 6) {
            return { err: "用户名至少3位，密码至少6位" };
        }

        try {
            const salt = bcrypt.genSaltSync(10);
            const hash = bcrypt.hashSync(password, salt);
            const userId = this.userRepo.create(username, hash);
            return { data: { userId } };
        } catch (error: any) {
            if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                return { err: "该用户名已被注册" };
            }
            return { err: "创建用户失败" };
        }
    }

    /** 修改用户名 */
    public updateUsername(userId: number, newUsername: string) {
        if (newUsername.length < 3) return { err: "新用户名过短" };
        try {
            this.userRepo.updateUsername(userId, newUsername);
            return { data: null };
        } catch (error: any) {
            return { err: "新用户名与已有用户重复" };
        }
    }

    /** 修改密码 */
    public updatePassword(userId: number, oldPassword: string, newPassword: string) {
        const user = this.userRepo.findById(userId);
        if (!user || !user.password) return { err: "用户不存在" };

        if (!bcrypt.compareSync(oldPassword, user.password)) {
            return { err: "原密码错误" };
        }

        const newHash = bcrypt.hashSync(newPassword, bcrypt.genSaltSync(10));
        this.userRepo.updatePassword(userId, newHash);
        return { data: null };
    }

    /** 删除用户 */
    public deleteUser(targetUserId: number) {
        // 防止超级管理员被误删
        const user = this.userRepo.findById(targetUserId);
        if (user?.role === 'admin') {
            return { err: "不能删除管理员账号" };
        }
        this.userRepo.deleteById(targetUserId);
        return { data: null };
    }

    // ====== 用户配置 (user_options) ======

    /** 获取用户配置行 */
    public findOptionsByUserId(userId: number) {
        try {
            const row = this.userRepo.findOptionsByUserId(userId);
            return { data: row ?? null };
        } catch (error: any) {
            return { err: "获取用户配置失败" };
        }
    }

    /** 读取单个选项值 */
    public getOption<T = string>(userId: number, key: string, defaultValue?: T) {
        try {
            const value = this.userRepo.getOption<T>(userId, key, defaultValue);
            return { data: value ?? defaultValue ?? null };
        } catch (error: any) {
            return { err: "读取选项失败" };
        }
    }

    /** 读取全部选项 */
    public getAllOptions<T extends Record<string, any> = Record<string, any>>(userId: number) {
        try {
            const options = this.userRepo.getAllOptions<T>(userId);
            return { data: options ?? ({} as T) };
        } catch (error: any) {
            return { err: "读取全部选项失败" };
        }
    }

    /** 设置单个选项值 */
    public setOption(userId: number, key: string, value: any) {
        try {
            this.userRepo.setOption(userId, key, value);
            return { data: null };
        } catch (error: any) {
            return { err: "设置选项失败" };
        }
    }

    /** 批量合并选项 */
    public setOptions(userId: number, partialOptions: Record<string, any>) {
        try {
            this.userRepo.setOptions(userId, partialOptions);
            return { data: null };
        } catch (error: any) {
            return { err: "批量设置选项失败" };
        }
    }

    /** 删除指定选项键 */
    public deleteOption(userId: number, key: string) {
        try {
            this.userRepo.deleteOption(userId, key);
            return { data: null };
        } catch (error: any) {
            return { err: "删除选项失败" };
        }
    }

    // ====== 缓存数据 (cache_data) ======

    /** 读取缓存数据 */
    public getCacheData<T = any>(userId: number) {
        try {
            const data = this.userRepo.getCacheData<T>(userId);
            return { data };
        } catch (error: any) {
            return { err: "读取缓存失败" };
        }
    }

    /** 写入缓存数据（完整替换） */
    public setCacheData(userId: number, data: any) {
        try {
            this.userRepo.setCacheData(userId, data);
            return { data: null };
        } catch (error: any) {
            return { err: "写入缓存失败" };
        }
    }

    /** 合并更新缓存指定字段 */
    public patchCacheData(userId: number, partialData: Record<string, any>) {
        try {
            this.userRepo.patchCacheData(userId, partialData);
            return { data: null };
        } catch (error: any) {
            return { err: "更新缓存失败" };
        }
    }

    /** 清空缓存 */
    public clearCacheData(userId: number) {
        try {
            this.userRepo.clearCacheData(userId);
            return { data: null };
        } catch (error: any) {
            return { err: "清空缓存失败" };
        }
    }
}