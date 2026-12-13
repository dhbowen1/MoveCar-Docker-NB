// src/routes/admin.js
const express = require('express');
const router = express.Router();
const redisClient = require('../utils/redis');
const { getSystemSettings } = require('../utils/config');

const adminAuth = (req, res, next) => {
    const pwd = process.env.ADMIN_PASSWORD || '123456';
    const token = req.headers['authorization'] || req.query.token;
    if (token === pwd) next();
    else res.status(401).json({ success: false, error: 'Unauthorized: 密码错误' });
};

router.get('/', async (req, res) => {
    const sys = await getSystemSettings();
    res.render('admin', { sys });
});

router.post('/api/settings/system', adminAuth, async (req, res) => {
    try {
        const payload = req.body;
        if (payload.domain && !payload.domain.startsWith('https://')) return res.json({ success: false, error: '域名必须以 https:// 开头' });
        
        for (const [key, value] of Object.entries(payload)) {
            if(value) await redisClient.hSet('movecar:settings:system', key, value.trim());
            else await redisClient.hDel('movecar:settings:system', key); 
        }
        res.json({ success: true });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// 🌟 新增：保存海报模板 JSON 数组 (带基础校验)
router.post('/api/settings/templates', adminAuth, async (req, res) => {
    try {
        const { templates } = req.body;
        if (!Array.isArray(templates)) return res.json({ success: false, error: '模板数据必须是 JSON 数组' });
        if (templates.length === 0) return res.json({ success: false, error: '模板数据不能为空' });
        
        // 存入 Redis，前端即刻生效
        await redisClient.set('movecar:settings:templates', JSON.stringify(templates));
        res.json({ success: true });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.get('/api/users', adminAuth, async (req, res) => {
    try {
        const usersData = await redisClient.hGetAll('movecar:users');
        const users = Object.keys(usersData).map(key => ({ userKey: key, ...JSON.parse(usersData[key]) }));
        res.json({ success: true, data: users });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.post('/api/users', adminAuth, async (req, res) => {
    try {
        const body = req.body;
        if (!body.userKey) return res.json({ success: false, error: '必须填写标识码' });
        const upperKey = body.userKey.toUpperCase();
        const lowerKey = body.userKey.toLowerCase();
        // 统一大写存储；清除可能存在的旧小写 key，避免重复车主
        if (upperKey !== lowerKey) await redisClient.hDel('movecar:users', lowerKey);
        await redisClient.hSet('movecar:users', upperKey, JSON.stringify({ ...body, userKey: upperKey }));
        // 配置变更（含扫码间隔）后立即清除该车主状态/锁，使新间隔马上生效
        for (const suffix of ['status', 'lock', 'loc', 'owner_loc']) {
            await redisClient.del(`movecar:${suffix}:${upperKey}`);
            if (upperKey !== lowerKey) await redisClient.del(`movecar:${suffix}:${lowerKey}`);
        }
        res.json({ success: true });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.delete('/api/users/:key', adminAuth, async (req, res) => {
    try {
        const upperKey = req.params.key.toUpperCase();
        const lowerKey = req.params.key.toLowerCase();
        await redisClient.hDel('movecar:users', upperKey);
        if (upperKey !== lowerKey) await redisClient.hDel('movecar:users', lowerKey);
        for (const suffix of ['status', 'lock', 'loc', 'owner_loc']) {
            await redisClient.del(`movecar:${suffix}:${upperKey}`);
            if (upperKey !== lowerKey) await redisClient.del(`movecar:${suffix}:${lowerKey}`);
        }
        res.json({ success: true });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

module.exports = router;