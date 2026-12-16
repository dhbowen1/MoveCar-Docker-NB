// src/app.js
const express = require('express');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

const pageRoutes = require('./routes/page');
const apiRoutes = require('./routes/api');
const adminRoutes = require('./routes/admin');
const redisClient = require('./utils/redis');
const { restoreFromBackup } = require('./utils/restore');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.json()); 

app.use('/', pageRoutes);          
app.use('/api', apiRoutes);        
app.use('/admin', adminRoutes);    

app.listen(port, () => {
    console.log(`🚀 MoveCar App listening at http://localhost:${port}`);
});

// Redis 就绪后，若挂载目录存在 movecar_config.json，优先从文件恢复配置
if (redisClient.isReady) {
    restoreFromBackup();
} else {
    redisClient.once('ready', restoreFromBackup);
}