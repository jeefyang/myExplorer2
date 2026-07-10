import { defineConfig, loadEnv } from 'vite';
import { VitePluginNode } from 'vite-plugin-node';
import { fileURLToPath, URL } from 'node:url';
import fs from "fs";
import swc from 'unplugin-swc';

const initFileList: { path: string, examplePath: string; }[] = [
    { path: "ecosystem.config.cjs", examplePath: "ecosystem.config.example.cjs" },
];



for (const item of initFileList) {
    if (!fs.existsSync(item.path)) {
        fs.writeFileSync(item.path, fs.readFileSync(item.examplePath));
    }
}

const dirList = ["logs"];

for (let dir of dirList) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

}


export default defineConfig(({ mode }) => {

    const isDev = mode === 'development';
    const env = loadEnv(mode, process.cwd(), "") as unknown as ImportMetaEnv;

    // 👇 关键：只把带有 C++ 绑定的包放进来
    const nativeModules = ['better-sqlite3'];

    return {
        // 1. 阻止 Vite 预构建原生模块
        optimizeDeps: {
            exclude: nativeModules,
        },

        // 2. 告诉 Vite SSR 遇到它直接忽略，保持 require 引入
        ssr: {
            external: nativeModules,
        },
        build: {
            outDir: 'dist/server',
        },
        plugins: [
            ...VitePluginNode({
                adapter: 'express',
                appPath: './server/index.ts',
                exportName: 'viteNodeApp',
            })
        ],
        server: {
            // 后端进程跑在 3000，对外不可见，只给前端 Proxy 用
            port: Number((isDev ? env.VITE_DEV_PORT : env.VITE_PROD_PORT) || 3000),
            host: '0.0.0.0'
        },
        resolve: {
            alias: {
                "@": fileURLToPath(new URL('./server', import.meta.url)),
                "@common": fileURLToPath(new URL('./common', import.meta.url)),
            }
        }
    };
});