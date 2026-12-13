// src/utils/config.js
const redisClient = require('./redis');

const CONFIG = {
    KV_TTL: 3600,         
    SESSION_TTL: 1800,    
    RATE_LIMIT_TTL: 60,
    GEO_PENALTY: 30
};

async function getSystemSettings() {
    try {
        const data = await redisClient.hGetAll('movecar:settings:system');
        return data || {};
    } catch (e) {
        console.error("Redis system settings read error:", e);
        return {};
    }
}

async function getUserConfig(userKey) {
    // 车牌统一大写；兼容旧的小写 key，避免历史配置丢失
    const upperKey = String(userKey).toUpperCase();
    const lowerKey = String(userKey).toLowerCase();
    try {
        const redisData = await redisClient.hGet('movecar:users', upperKey)
            || await redisClient.hGet('movecar:users', lowerKey);
        if (redisData) return JSON.parse(redisData);
    } catch (e) { console.error("Redis config error:", e); }
    return {};
}

async function getBaseDomain() {
    const sys = await getSystemSettings();
    if (sys.domain) return sys.domain.replace(/\/$/, ""); 
    return ""; // 强制要求后台配置
}

module.exports = { CONFIG, getSystemSettings, getUserConfig, getBaseDomain };