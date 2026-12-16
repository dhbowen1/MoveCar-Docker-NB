// src/utils/redis.js
const redis = require('redis');

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

// 隐藏 URL 中可能存在的密码，避免日志泄露凭据
function safeUrl(url) {
    try {
        const u = new URL(url);
        if (u.password) u.password = '****';
        return u.toString();
    } catch (_) {
        return url.replace(/\/\/([^@]+)@/, '//****@');
    }
}
const displayUrl = safeUrl(redisUrl);

const redisClient = redis.createClient({ url: redisUrl });

let everReady = false;

// 首次/重连成功后触发
redisClient.on('ready', () => {
    if (everReady) {
        console.log(`✅ [Redis] 连接已恢复 [${displayUrl}]`);
    } else {
        everReady = true;
        console.log(`✅ [Redis] 连接成功 [${displayUrl}]，配置持久化已就绪`);
    }
});

redisClient.on('reconnecting', () => {
    console.warn(`🔄 [Redis] 正在重连 [${displayUrl}] ...`);
});

redisClient.on('error', err => {
    console.error(`❌ [Redis] 连接错误 [${displayUrl}]: ${err && err.message ? err.message : err}`);
});

(async () => {
    console.log(`🔌 [Redis] 正在连接 [${displayUrl}] ...`);
    try {
        await redisClient.connect();
    } catch (err) {
        console.error('❌ [Redis] 初始连接失败，请检查 REDIS_URL 与 Redis 服务状态；客户端将自动重试。');
    }
})();

module.exports = redisClient;
