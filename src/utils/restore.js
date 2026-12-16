// src/utils/restore.js
// 启动时从宿主机挂载的 JSON 配置文件恢复到 Redis。
// 容器内固定路径 /data/movecar_config.json（对应宿主机 ./data/movecar_config.json）。
// 若该文件存在且合法，优先用它覆盖 Redis 中的配置（文件为真相源）。
const fs = require('fs');
const redisClient = require('./redis');

const BACKUP_PATH = process.env.CONFIG_FILE || '/data/movecar_config.json';

// 同时兼容后台导出的 { success, version, data:{...} } 和裸 { users, system, templates }
function normalizeData(parsed) {
    const d = (parsed && typeof parsed === 'object' && parsed.data) ? parsed.data : parsed;
    if (!d || typeof d !== 'object') return null;
    const { users, system, templates } = d;
    if (!users || typeof users !== 'object' || Array.isArray(users)) return null;
    if (!system || typeof system !== 'object' || Array.isArray(system)) return null;
    if (!Array.isArray(templates)) return null;
    return { users, system, templates };
}

async function restoreFromBackup() {
    let raw;
    try {
        if (!fs.existsSync(BACKUP_PATH)) {
            console.log(`ℹ️ [配置恢复] 未发现 ${BACKUP_PATH}，沿用 Redis 现有配置`);
            return;
        }
        raw = fs.readFileSync(BACKUP_PATH, 'utf8');
    } catch (e) {
        console.error(`❌ [配置恢复] 读取文件失败 ${BACKUP_PATH}: ${e.message}`);
        return;
    }

    let parsed;
    try {
        parsed = JSON.parse(raw);
    } catch (e) {
        console.error(`❌ [配置恢复] JSON 解析失败 ${BACKUP_PATH}: ${e.message}`);
        return;
    }

    const data = normalizeData(parsed);
    if (!data) {
        console.error('❌ [配置恢复] 文件格式不正确，需含 users / system / templates 字段');
        return;
    }

    try {
        // 整体覆盖，保证恢复结果与配置文件完全一致
        await redisClient.del('movecar:users');
        if (Object.keys(data.users).length) await redisClient.hSet('movecar:users', data.users);
        await redisClient.del('movecar:settings:system');
        if (Object.keys(data.system).length) await redisClient.hSet('movecar:settings:system', data.system);
        await redisClient.set('movecar:settings:templates', JSON.stringify(data.templates));
        console.log(`✅ [配置恢复] 已从 ${BACKUP_PATH} 恢复配置（${Object.keys(data.users).length} 辆车 / ${data.templates.length} 个模板）`);
    } catch (e) {
        console.error(`❌ [配置恢复] 写入 Redis 失败: ${e.message}`);
    }
}

module.exports = { restoreFromBackup, BACKUP_PATH };
