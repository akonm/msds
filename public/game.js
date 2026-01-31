// 游戏配置
const CONFIG = {
    canvasWidth: 400,
    canvasHeight: 700,
    carWidth: 40,
    carHeight: 70,
    obstacleWidth: 40,
    obstacleHeight: 60,
    laneWidth: 80,
    initialSpeed: 5, // 提高初始速度，让动感更强
    speedIncrement: 0.001, // 加快速度增长
    obstacleSpawnRate: 0.022, // 提高生成率，增加挑战性
    powerUpSpawnRate: 0.003, // 道具生成率（很低）
    showCollisionBox: false, // 是否显示碰撞箱（调试用，设置为true可以看到碰撞箱）
    
    // 武器系统配置
    weapons: {
        bullet: {
            damage: 20,        // 子弹伤害
            speed: 12,         // 子弹速度
            cooldown: 200,     // 冷却时间(ms)
            maxAmmo: 50,       // 最大弹药
            initialAmmo: 20    // 初始弹药
        },
        missile: {
            damage: 60,        // 导弹伤害（可一击摧毁大部分车辆）
            speed: 8,          // 导弹速度
            cooldown: 800,     // 冷却时间(ms)
            maxAmmo: 10,       // 最大弹药
            initialAmmo: 3,    // 初始弹药
            tracking: 0.08     // 追踪系数
        },
        laser: {
            damage: 100,       // 激光伤害（穿透）
            duration: 300,     // 持续时间(ms)
            cooldown: 3000,    // 冷却时间(ms)
            maxAmmo: 5,        // 最大弹药
            initialAmmo: 1     // 初始弹药
        }
    },
    
    // BOSS配置
    boss: {
        triggerSpeed: 1.5,     // 触发BOSS的速度阈值（游戏速度倍率）
        health: 1000,          // BOSS血量
        width: 80,             // BOSS宽度
        height: 100,           // BOSS高度
        moveSpeed: 2,          // BOSS移动速度
        bulletDamage: 15,      // BOSS子弹伤害
        bulletSpeed: 6,        // BOSS子弹速度
        fireRate: 1000,        // BOSS射击间隔(ms)
        laserChargeTime: 3000, // BOSS激光蓄力时间
        laserDuration: 2000,   // BOSS激光持续时间
        reward: 1000           // 击败BOSS奖励分数
    }
};

// 武器类型枚举
const WeaponType = {
    BULLET: 'bullet',
    MISSILE: 'missile',
    LASER: 'laser'
};

// 游戏状态
let gameState = {
    running: false,
    paused: false,
    score: 0,
    highScore: localStorage.getItem('highScore') || 0,
    speed: CONFIG.initialSpeed,
    gameSpeed: 1.0,
    health: 100, // 玩家血量
    maxHealth: 100, // 最大血量
    invincible: false, // 无敌状态
    invincibleTime: 0, // 无敌剩余时间
    musicEnabled: localStorage.getItem('musicEnabled') === 'true', // 音乐开关
    musicPromptShown: localStorage.getItem('musicPromptShown') === 'true', // 是否已显示过音乐询问
    
    // 武器系统状态
    currentWeapon: WeaponType.BULLET, // 当前武器
    ammo: {
        bullet: CONFIG.weapons.bullet.initialAmmo,
        missile: CONFIG.weapons.missile.initialAmmo,
        laser: CONFIG.weapons.laser.initialAmmo
    },
    weaponCooldown: 0,    // 当前武器冷却剩余时间
    lastFireTime: 0,      // 上次开火时间
    laserActive: false,   // 激光是否激活
    laserEndTime: 0,      // 激光结束时间
    
    // BOSS系统状态
    bossActive: false,       // BOSS是否激活
    bossDefeated: false,     // BOSS是否被击败
    bossWarningShown: false, // 是否显示过BOSS警告
    bossLevel: 0             // BOSS等级（用于多次BOSS战）
};

// Canvas 设置
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 图片资源
const carImages = {
    player: null,
    obstacles: [],
    loaded: false
};

// 音频资源
const bgMusic = new Audio();
bgMusic.loop = true; // 循环播放
bgMusic.volume = 0.3; // 音量30%
bgMusic.src = 'music/bgm.mp3';

// 音频加载
function loadMusic() {
    bgMusic.addEventListener('canplaythrough', () => {
        console.log('背景音乐加载成功');
    });
    
    bgMusic.addEventListener('error', () => {
        console.log('背景音乐加载失败，游戏将静音运行');
    });
    
    // 预加载
    bgMusic.load();
}

// 播放音乐
function playMusic() {
    if (gameState.musicEnabled) {
        bgMusic.play().catch(err => {
            console.log('音乐自动播放被浏览器阻止，将在用户交互后播放');
            // 浏览器阻止自动播放时，在用户下次点击时尝试播放
            document.addEventListener('click', function tryPlayMusic() {
                if (gameState.musicEnabled) {
                    bgMusic.play().then(() => {
                        console.log('音乐开始播放');
                        document.removeEventListener('click', tryPlayMusic);
                    }).catch(() => {
                        // 如果还是失败就放弃
                    });
                }
            }, { once: true });
        });
    }
}

// 暂停音乐
function pauseMusic() {
    bgMusic.pause();
}

// 停止音乐
function stopMusic() {
    bgMusic.pause();
    bgMusic.currentTime = 0;
}

// 切换音乐开关
function toggleMusic() {
    gameState.musicEnabled = !gameState.musicEnabled;
    localStorage.setItem('musicEnabled', gameState.musicEnabled);
    
    if (gameState.musicEnabled) {
        playMusic();
    } else {
        pauseMusic();
    }
    
    updateMusicButton();
}

// 加载图片
function loadImages() {
    return new Promise((resolve) => {
        let loadedCount = 0;
        const totalImages = 4; // 1个玩家 + 3个障碍物
        
        function checkAllLoaded() {
            loadedCount++;
            if (loadedCount === totalImages) {
                carImages.loaded = true;
                resolve();
            }
        }
        
        // 加载玩家车辆图片
        const playerImg = new Image();
        playerImg.onload = checkAllLoaded;
        playerImg.onerror = () => {
            console.log('玩家车辆图片加载失败，使用默认绘制');
            checkAllLoaded();
        };
        playerImg.src = 'car-images/player.png';
        carImages.player = playerImg;
        
        // 加载障碍物车辆图片
        for (let i = 1; i <= 3; i++) {
            const img = new Image();
            img.onload = checkAllLoaded;
            img.onerror = () => {
                console.log(`障碍车辆${i}图片加载失败，使用默认绘制`);
                checkAllLoaded();
            };
            img.src = `car-images/car${i}.png`;
            carImages.obstacles.push(img);
        }
    });
}

// 游戏对象
let player;
let obstacles = [];
let roadLines = [];
let particles = [];
let powerUps = []; // 道具数组
let projectiles = []; // 子弹/导弹数组
let boss = null; // BOSS对象
let bossBullets = []; // BOSS子弹

// 玩家赛车类
class Car {
    constructor() {
        this.width = CONFIG.carWidth;
        this.height = CONFIG.carHeight;
        this.x = CONFIG.canvasWidth / 2 - this.width / 2;
        this.y = CONFIG.canvasHeight - this.height - 50;
        this.maxSpeed = 8; // 最大速度
        this.acceleration = 1.2; // 加速度
        this.velocityX = 0; // 当前横向速度
        this.velocityY = 0; // 当前纵向速度
        this.bobOffset = 0; // 用于上下浮动效果
        this.bobSpeed = 0.1;
        this.friction = 0.88; // 增加摩擦力，让控制更精确
    }

    draw() {
        // 添加轻微的上下浮动效果和倾斜效果
        const tilt = this.velocityX * 0.5; // 根据移动方向倾斜
        const drawY = this.y + Math.sin(this.bobOffset) * 2;
        
        ctx.save();
        ctx.translate(this.x + this.width / 2, drawY + this.height / 2);
        ctx.rotate(tilt * Math.PI / 180);
        ctx.translate(-(this.x + this.width / 2), -(drawY + this.height / 2));
        
        // 尝试使用图片，如果没有则使用默认绘制
        if (carImages.loaded && carImages.player && carImages.player.complete && carImages.player.naturalWidth > 0) {
            // 绘制玩家车辆图片
            ctx.drawImage(carImages.player, this.x, drawY, this.width, this.height);
        } else {
            // 默认绘制（原来的代码）
            // 车身
            ctx.fillStyle = '#ff6b6b';
            ctx.fillRect(this.x, drawY, this.width, this.height);
            
            // 车顶
            ctx.fillStyle = '#ee5a6f';
            ctx.fillRect(this.x + 5, drawY + 5, this.width - 10, 25);
            
            // 窗户
            ctx.fillStyle = '#4ecdc4';
            ctx.fillRect(this.x + 8, drawY + 8, this.width - 16, 20);
            
            // 车灯（发光效果）
            ctx.fillStyle = '#ffe66d';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ffe66d';
            ctx.fillRect(this.x + 5, drawY + this.height - 10, 10, 8);
            ctx.fillRect(this.x + this.width - 15, drawY + this.height - 10, 10, 8);
            ctx.shadowBlur = 0;
            
            // 轮子
            ctx.fillStyle = '#2d3436';
            ctx.fillRect(this.x - 5, drawY + 15, 8, 15);
            ctx.fillRect(this.x + this.width - 3, drawY + 15, 8, 15);
            ctx.fillRect(this.x - 5, drawY + this.height - 30, 8, 15);
            ctx.fillRect(this.x + this.width - 3, drawY + this.height - 30, 8, 15);
        }
        
        ctx.restore();
        
        // 绘制碰撞箱（调试用）
        if (CONFIG.showCollisionBox) {
            const box = this.getCollisionBox();
            ctx.strokeStyle = '#00ff00';
            ctx.lineWidth = 2;
            ctx.strokeRect(box.x, box.y, box.width, box.height);
        }
    }

    moveLeft() {
        this.velocityX -= this.acceleration;
        this.velocityX = Math.max(this.velocityX, -this.maxSpeed);
    }

    moveRight() {
        this.velocityX += this.acceleration;
        this.velocityX = Math.min(this.velocityX, this.maxSpeed);
    }
    
    moveUp() {
        this.velocityY -= this.acceleration;
        this.velocityY = Math.max(this.velocityY, -this.maxSpeed);
    }
    
    moveDown() {
        this.velocityY += this.acceleration;
        this.velocityY = Math.min(this.velocityY, this.maxSpeed);
    }
    
    stopX() {
        this.velocityX *= this.friction;
        if (Math.abs(this.velocityX) < 0.1) this.velocityX = 0;
    }
    
    stopY() {
        this.velocityY *= this.friction;
        if (Math.abs(this.velocityY) < 0.1) this.velocityY = 0;
    }

    update() {
        // 更新位置
        this.x += this.velocityX;
        this.y += this.velocityY;
        
        // 边界检测
        if (this.x < 0) {
            this.x = 0;
            this.velocityX = 0;
        }
        if (this.x + this.width > CONFIG.canvasWidth) {
            this.x = CONFIG.canvasWidth - this.width;
            this.velocityX = 0;
        }
        if (this.y < 0) {
            this.y = 0;
            this.velocityY = 0;
        }
        if (this.y + this.height > CONFIG.canvasHeight) {
            this.y = CONFIG.canvasHeight - this.height;
            this.velocityY = 0;
        }
        
        // 更新上下浮动动画
        this.bobOffset += this.bobSpeed;
    }
    
    // 获取碰撞箱（缩小一点，让碰撞检测更准确）
    getCollisionBox() {
        const margin = 5; // 碰撞箱缩小5像素
        return {
            x: this.x + margin,
            y: this.y + margin,
            width: this.width - margin * 2,
            height: this.height - margin * 2
        };
    }
}

// 障碍物类型
const ObstacleType = {
    CAR: 'car',
    TRUCK: 'truck',
    BUS: 'bus',
    SPORTS_CAR: 'sports_car'
};

// 道具类型
const PowerUpType = {
    HEALTH: 'health',       // 回血包
    HELMET: 'helmet',       // 头盔（无敌）
    BOMB: 'bomb',           // 炸弹（清屏）
    AMMO_BULLET: 'ammo_bullet',   // 子弹弹药
    AMMO_MISSILE: 'ammo_missile', // 导弹弹药
    AMMO_LASER: 'ammo_laser'      // 激光弹药
};

// 道具类
class PowerUp {
    constructor() {
        this.width = 30;
        this.height = 30;
        this.x = Math.random() * (CONFIG.canvasWidth - this.width);
        this.y = -this.height;
        this.type = this.getRandomType();
        this.rotation = 0;
        this.rotationSpeed = 0.1;
        this.bobOffset = Math.random() * Math.PI * 2;
        this.bobSpeed = 0.15;
    }
    
    getRandomType() {
        const rand = Math.random();
        if (rand < 0.25) return PowerUpType.HEALTH;       // 25% 回血包
        if (rand < 0.40) return PowerUpType.HELMET;       // 15% 头盔
        if (rand < 0.50) return PowerUpType.BOMB;         // 10% 炸弹
        if (rand < 0.70) return PowerUpType.AMMO_BULLET;  // 20% 子弹弹药
        if (rand < 0.88) return PowerUpType.AMMO_MISSILE; // 18% 导弹弹药
        return PowerUpType.AMMO_LASER;                    // 12% 激光弹药
    }
    
    draw() {
        const drawY = this.y + Math.sin(this.bobOffset) * 3; // 上下浮动
        
        ctx.save();
        ctx.translate(this.x + this.width / 2, drawY + this.height / 2);
        ctx.rotate(this.rotation);
        
        // 发光效果
        ctx.shadowBlur = 15;
        
        switch(this.type) {
            case PowerUpType.HEALTH:
                this.drawHealthPack();
                break;
            case PowerUpType.HELMET:
                this.drawHelmet();
                break;
            case PowerUpType.BOMB:
                this.drawBomb();
                break;
            case PowerUpType.AMMO_BULLET:
                this.drawAmmoBullet();
                break;
            case PowerUpType.AMMO_MISSILE:
                this.drawAmmoMissile();
                break;
            case PowerUpType.AMMO_LASER:
                this.drawAmmoLaser();
                break;
        }
        
        ctx.shadowBlur = 0;
        ctx.restore();
        
        // 绘制碰撞箱（调试用）
        if (CONFIG.showCollisionBox) {
            ctx.strokeStyle = '#00ff00';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.x, drawY, this.width, this.height);
        }
    }
    
    drawHealthPack() {
        // 回血包 - 红十字
        ctx.shadowColor = '#ff4757';
        ctx.fillStyle = '#ff4757';
        
        // 背景圆形
        ctx.beginPath();
        ctx.arc(0, 0, this.width / 2 - 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 白色十字
        ctx.fillStyle = '#ffffff';
        // 横条
        ctx.fillRect(-8, -2, 16, 4);
        // 竖条
        ctx.fillRect(-2, -8, 4, 16);
    }
    
    drawHelmet() {
        // 头盔 - 金色盾牌
        ctx.shadowColor = '#ffd700';
        ctx.fillStyle = '#ffd700';
        
        // 盾牌形状
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.quadraticCurveTo(10, -8, 10, 0);
        ctx.quadraticCurveTo(10, 8, 0, 12);
        ctx.quadraticCurveTo(-10, 8, -10, 0);
        ctx.quadraticCurveTo(-10, -8, 0, -12);
        ctx.fill();
        
        // 内部装饰
        ctx.fillStyle = '#ffed4e';
        ctx.beginPath();
        ctx.arc(0, -2, 6, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawBomb() {
        // 炸弹 - 黑色圆形带引线
        ctx.shadowColor = '#ff6b6b';
        
        // 炸弹主体
        ctx.fillStyle = '#2d3436';
        ctx.beginPath();
        ctx.arc(0, 2, 10, 0, Math.PI * 2);
        ctx.fill();
        
        // 引线
        ctx.strokeStyle = '#ddd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-3, -8);
        ctx.lineTo(-1, -12);
        ctx.stroke();
        
        // 火花
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(-1, -12, 2, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawAmmoBullet() {
        // 子弹弹药 - 铜色子弹
        ctx.shadowColor = '#cd7f32';
        
        // 弹夹背景
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(-8, -10, 16, 20);
        
        // 子弹
        ctx.fillStyle = '#cd7f32';
        ctx.beginPath();
        ctx.ellipse(-4, -2, 3, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(4, -2, 3, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 弹头
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.ellipse(-4, -8, 2, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(4, -8, 2, 3, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawAmmoMissile() {
        // 导弹弹药 - 红色导弹
        ctx.shadowColor = '#ff4757';
        
        // 导弹主体
        ctx.fillStyle = '#ff4757';
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(6, 0);
        ctx.lineTo(4, 10);
        ctx.lineTo(-4, 10);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
        
        // 导弹尾翼
        ctx.fillStyle = '#c0392b';
        ctx.beginPath();
        ctx.moveTo(-4, 6);
        ctx.lineTo(-10, 12);
        ctx.lineTo(-4, 10);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(4, 6);
        ctx.lineTo(10, 12);
        ctx.lineTo(4, 10);
        ctx.closePath();
        ctx.fill();
        
        // 导弹头
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, -6, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawAmmoLaser() {
        // 激光弹药 - 蓝色能量核
        ctx.shadowColor = '#00d4ff';
        
        // 能量核外圈
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.stroke();
        
        // 内圈
        ctx.fillStyle = '#00d4ff';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        
        // 中心光球
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // 闪烁效果
        const flash = Math.sin(Date.now() * 0.01) * 0.5 + 0.5;
        ctx.globalAlpha = flash;
        ctx.fillStyle = '#00d4ff';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
    
    update() {
        this.y += gameState.speed * 0.8; // 比障碍物稍慢
        this.rotation += this.rotationSpeed;
        this.bobOffset += this.bobSpeed;
    }
    
    isOffScreen() {
        return this.y > CONFIG.canvasHeight;
    }
    
    collidesWith(car) {
        const carBox = car.getCollisionBox();
        return (
            this.x < carBox.x + carBox.width &&
            this.x + this.width > carBox.x &&
            this.y < carBox.y + carBox.height &&
            this.y + this.height > carBox.y
        );
    }
    
    activate() {
        switch(this.type) {
            case PowerUpType.HEALTH:
                // 回蠀30点，不超过最大血量
                const healAmount = 30;
                gameState.health = Math.min(gameState.health + healAmount, gameState.maxHealth);
                this.createHealEffect();
                break;
                
            case PowerUpType.HELMET:
                // 无敌5秒
                gameState.invincible = true;
                gameState.invincibleTime = 5000; // 5秒
                this.createShieldEffect();
                break;
                
            case PowerUpType.BOMB:
                // 清除所有障碍物
                const clearedCount = obstacles.length;
                obstacles = [];
                gameState.score += clearedCount * 5; // 每清除一个车获得5分
                this.createBombEffect();
                break;
                
            case PowerUpType.AMMO_BULLET:
                // 添加子弹弹药
                const bulletAdd = 10;
                gameState.ammo.bullet = Math.min(gameState.ammo.bullet + bulletAdd, CONFIG.weapons.bullet.maxAmmo);
                this.createAmmoEffect('#cd7f32');
                break;
                
            case PowerUpType.AMMO_MISSILE:
                // 添加导弹弹药
                const missileAdd = 3;
                gameState.ammo.missile = Math.min(gameState.ammo.missile + missileAdd, CONFIG.weapons.missile.maxAmmo);
                this.createAmmoEffect('#ff4757');
                break;
                
            case PowerUpType.AMMO_LASER:
                // 添加激光弹药
                const laserAdd = 2;
                gameState.ammo.laser = Math.min(gameState.ammo.laser + laserAdd, CONFIG.weapons.laser.maxAmmo);
                this.createAmmoEffect('#00d4ff');
                break;
        }
    }
    
    createAmmoEffect(color) {
        // 弹药拾取特效
        for (let i = 0; i < 15; i++) {
            const particle = new AmmoParticle(this.x + this.width / 2, this.y + this.height / 2, color);
            particles.push(particle);
        }
    }
    
    createHealEffect() {
        // 绿色治疗粒子
        for (let i = 0; i < 20; i++) {
            const particle = new HealParticle(this.x + this.width / 2, this.y + this.height / 2);
            particles.push(particle);
        }
    }
    
    createShieldEffect() {
        // 金色护盾粒子
        for (let i = 0; i < 25; i++) {
            const particle = new ShieldParticle(this.x + this.width / 2, this.y + this.height / 2);
            particles.push(particle);
        }
    }
    
    createBombEffect() {
        // 爆炸粒子
        for (let i = 0; i < 40; i++) {
            const particle = new BombParticle(this.x + this.width / 2, this.y + this.height / 2);
            particles.push(particle);
        }
        
        // 屏幕震动
        let shakeIntensity = 15;
        let shakeCount = 0;
        const shakeInterval = setInterval(() => {
            if (shakeCount > 8) {
                clearInterval(shakeInterval);
                canvas.style.transform = 'translate(0, 0)';
                return;
            }
            const x = (Math.random() - 0.5) * shakeIntensity;
            const y = (Math.random() - 0.5) * shakeIntensity;
            canvas.style.transform = `translate(${x}px, ${y}px)`;
            shakeIntensity *= 0.8;
            shakeCount++;
        }, 50);
    }
}

// 障碍物类
class Obstacle {
    constructor(lane, x = null, type = null) {
        // 随机选择障碍物类型
        this.type = type || this.getRandomType();
        this.setupByType();
        
        this.lane = lane;
        this.x = x !== null ? x : Math.random() * (CONFIG.canvasWidth - this.width);
        this.y = -this.height;
        this.color = this.getRandomColor();
        this.wheelOffset = Math.random() * Math.PI * 2;
        
        // 随机选择一个车辆图片
        this.imageIndex = Math.floor(Math.random() * 3); // 0, 1, 2
        
        // 给每辆车不同的速度
        this.speedVariation = 0.8 + Math.random() * 0.4;
        this.sway = Math.random() * 1.5 - 0.75;
        this.swaySpeed = 0.015 + Math.random() * 0.02;
        this.swayOffset = Math.random() * Math.PI * 2;
        
        // 无敌状态（刚被撞后短暂无敌，避免连续扣血）
        this.justHit = false;
    }
    
    getRandomType() {
        const rand = Math.random();
        if (rand < 0.5) return ObstacleType.CAR; // 50% 普通车
        if (rand < 0.75) return ObstacleType.SPORTS_CAR; // 25% 跑车
        if (rand < 0.9) return ObstacleType.TRUCK; // 15% 卡车
        return ObstacleType.BUS; // 10% 大巴
    }
    
    setupByType() {
        switch(this.type) {
            case ObstacleType.CAR:
                this.width = 40;
                this.height = 60;
                this.damage = 15; // 伤害值
                this.scoreValue = 10;
                this.speedVariation = 0.6 + Math.random() * 0.8; // 0.6-1.4倍，变化更大
                break;
            case ObstacleType.SPORTS_CAR:
                this.width = 38;
                this.height = 55;
                this.damage = 12;
                this.scoreValue = 15;
                this.speedVariation = 1.0 + Math.random() * 0.6; // 1.0-1.6倍，明显更快
                break;
            case ObstacleType.TRUCK:
                this.width = 50;
                this.height = 80;
                this.damage = 25; // 卡车伤害更高
                this.scoreValue = 20;
                this.speedVariation = 0.5 + Math.random() * 0.4; // 0.5-0.9倍，明显较慢
                break;
            case ObstacleType.BUS:
                this.width = 55;
                this.height = 90;
                this.damage = 30; // 大巴伤害最高
                this.scoreValue = 25;
                this.speedVariation = 0.4 + Math.random() * 0.3; // 0.4-0.7倍，最慢
                break;
        }
    }

    getRandomColor() {
        const colors = ['#3498db', '#9b59b6', '#e74c3c', '#f39c12', '#1abc9c', '#2ecc71', '#e67e22'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    draw() {
        // 检查是否接近玩家（危险警告）
        const dangerZone = 100;
        const distance = Math.sqrt(
            Math.pow(this.x - player.x, 2) + 
            Math.pow(this.y - player.y, 2)
        );
        const isDangerous = distance < dangerZone;
        
        // 如果在危险区域，添加红色警告边框
        if (isDangerous) {
            ctx.strokeStyle = '#ff0000';
            ctx.lineWidth = 3;
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#ff0000';
            ctx.strokeRect(this.x - 3, this.y - 3, this.width + 6, this.height + 6);
            ctx.shadowBlur = 0;
        }
        
        // 只有普通小汽车使用图片，其他类型使用默认绘制
        const obstacleImg = carImages.obstacles[this.imageIndex];
        const useImage = (this.type === ObstacleType.CAR) && 
                        carImages.loaded && 
                        obstacleImg && 
                        obstacleImg.complete && 
                        obstacleImg.naturalWidth > 0;
        
        if (useImage) {
            // 只有普通小汽车使用图片
            ctx.drawImage(obstacleImg, this.x, this.y, this.width, this.height);
        } else {
            // 其他类型使用默认绘制
            switch(this.type) {
                case ObstacleType.CAR:
                    this.drawCar();
                    break;
                case ObstacleType.SPORTS_CAR:
                    this.drawSportsCar();
                    break;
                case ObstacleType.TRUCK:
                    this.drawTruck();
                    break;
                case ObstacleType.BUS:
                    this.drawBus();
                    break;
            }
        }
        
        // 绘制碰撞箱（调试用）
        if (CONFIG.showCollisionBox) {
            const box = this.getCollisionBox();
            ctx.strokeStyle = '#ff0000';
            ctx.lineWidth = 2;
            ctx.strokeRect(box.x, box.y, box.width, box.height);
        }
    }
    
    drawCar() {
        // 普通车身
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // 车顶
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fillRect(this.x + 5, this.y + this.height - 25, this.width - 10, 20);
        
        // 尾灯
        const blinkIntensity = Math.sin(Date.now() * 0.01 + this.wheelOffset) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(231, 76, 60, ${blinkIntensity})`;
        ctx.fillRect(this.x + 5, this.y, 10, 8);
        ctx.fillRect(this.x + this.width - 15, this.y, 10, 8);
        
        // 轮子
        ctx.fillStyle = '#2d3436';
        const wheelSpin = Math.sin(this.wheelOffset) * 2;
        ctx.fillRect(this.x - 5, this.y + 10 + wheelSpin, 8, 12);
        ctx.fillRect(this.x + this.width - 3, this.y + 10 + wheelSpin, 8, 12);
        ctx.fillRect(this.x - 5, this.y + this.height - 22 + wheelSpin, 8, 12);
        ctx.fillRect(this.x + this.width - 3, this.y + this.height - 22 + wheelSpin, 8, 12);
    }
    
    drawSportsCar() {
        // 跑车（更流线型）
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y + 5, this.width, this.height - 10);
        
        // 前部楔形
        ctx.beginPath();
        ctx.moveTo(this.x, this.y + 5);
        ctx.lineTo(this.x + this.width / 2, this.y);
        ctx.lineTo(this.x + this.width, this.y + 5);
        ctx.fillStyle = this.color;
        ctx.fill();
        
        // 尾翼
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(this.x + 8, this.y + this.height - 15, this.width - 16, 3);
        
        // 尾灯（更亮）
        ctx.fillStyle = '#ff0000';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ff0000';
        ctx.fillRect(this.x + 3, this.y, 8, 6);
        ctx.fillRect(this.x + this.width - 11, this.y, 8, 6);
        ctx.shadowBlur = 0;
        
        // 轮子
        ctx.fillStyle = '#2d3436';
        const wheelSpin = Math.sin(this.wheelOffset) * 2;
        ctx.fillRect(this.x - 4, this.y + 8 + wheelSpin, 6, 10);
        ctx.fillRect(this.x + this.width - 2, this.y + 8 + wheelSpin, 6, 10);
        ctx.fillRect(this.x - 4, this.y + this.height - 18 + wheelSpin, 6, 10);
        ctx.fillRect(this.x + this.width - 2, this.y + this.height - 18 + wheelSpin, 6, 10);
    }
    
    drawTruck() {
        // 货车车头
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y + 35, this.width, this.height - 35);
        
        // 货箱
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.fillRect(this.x + 3, this.y, this.width - 6, 35);
        
        // 货箱条纹
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fillRect(this.x + 3, this.y + 10, this.width - 6, 2);
        ctx.fillRect(this.x + 3, this.y + 20, this.width - 6, 2);
        
        // 尾灯
        const blinkIntensity = Math.sin(Date.now() * 0.01 + this.wheelOffset) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(231, 76, 60, ${blinkIntensity})`;
        ctx.fillRect(this.x + 5, this.y + 35, 10, 8);
        ctx.fillRect(this.x + this.width - 15, this.y + 35, 10, 8);
        
        // 轮子（更大）
        ctx.fillStyle = '#2d3436';
        const wheelSpin = Math.sin(this.wheelOffset) * 2;
        ctx.fillRect(this.x - 6, this.y + 50 + wheelSpin, 10, 15);
        ctx.fillRect(this.x + this.width - 4, this.y + 50 + wheelSpin, 10, 15);
    }
    
    drawBus() {
        // 大巴车身
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // 窗户
        ctx.fillStyle = '#4ecdc4';
        const windowHeight = 12;
        const windowSpacing = 15;
        for (let i = 0; i < 4; i++) {
            ctx.fillRect(this.x + 5, this.y + 5 + i * windowSpacing, this.width - 10, windowHeight);
        }
        
        // 车门
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(this.x + 5, this.y + 65, 15, 20);
        
        // 尾灯
        const blinkIntensity = Math.sin(Date.now() * 0.01 + this.wheelOffset) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(231, 76, 60, ${blinkIntensity})`;
        ctx.fillRect(this.x + 5, this.y + this.height - 10, 12, 8);
        ctx.fillRect(this.x + this.width - 17, this.y + this.height - 10, 12, 8);
        
        // 轮子（更多更大）
        ctx.fillStyle = '#2d3436';
        const wheelSpin = Math.sin(this.wheelOffset) * 2;
        ctx.fillRect(this.x - 6, this.y + 15 + wheelSpin, 10, 15);
        ctx.fillRect(this.x + this.width - 4, this.y + 15 + wheelSpin, 10, 15);
        ctx.fillRect(this.x - 6, this.y + 60 + wheelSpin, 10, 15);
        ctx.fillRect(this.x + this.width - 4, this.y + 60 + wheelSpin, 10, 15);
    }

    update() {
        // 每辆车有不同的速度
        this.y += gameState.speed * this.speedVariation;
        this.wheelOffset += gameState.speed * 0.3 * this.speedVariation; // 轮子旋转
        
        // 添加轻微的左右摇摆，让车辆看起来在变道
        this.swayOffset += this.swaySpeed;
        const swayAmount = Math.sin(this.swayOffset) * this.sway;
        const newX = this.x + swayAmount;
        
        // 确保不会超出边界
        if (newX >= 0 && newX + this.width <= CONFIG.canvasWidth) {
            this.x = newX;
        }
        
        // 检查与其他障碍物的碰撞
        obstacles.forEach(other => {
            if (other === this) return;
            
            // 检测碰撞
            if (this.collidesWithObstacle(other)) {
                // 障碍物之间的碰撞处理
                this.handleObstacleCollision(other);
            }
        });
    }
    
    // 检测与其他障碍物的碰撞
    collidesWithObstacle(other) {
        const margin = 3; // 碰撞检测边距
        return (
            this.x < other.x + other.width - margin &&
            this.x + this.width > other.x + margin &&
            this.y < other.y + other.height - margin &&
            this.y + this.height > other.y + margin
        );
    }
    
    // 处理障碍物之间的碰撞
    handleObstacleCollision(other) {
        // 计算重叠
        const overlapX = Math.min(
            this.x + this.width - other.x,
            other.x + other.width - this.x
        );
        const overlapY = Math.min(
            this.y + this.height - other.y,
            other.y + other.height - this.y
        );
        
        // 从重叠最小的方向分离
        if (overlapX < overlapY) {
            // 左右分离
            if (this.x < other.x) {
                this.x -= overlapX / 2;
                other.x += overlapX / 2;
            } else {
                this.x += overlapX / 2;
                other.x -= overlapX / 2;
            }
        } else {
            // 上下分离（速度快的推慢的）
            if (this.speedVariation > other.speedVariation) {
                // 这辆车更快，推开慢的车
                other.y += overlapY * 0.5;
            } else {
                // 另一辆车更快，被推开
                this.y -= overlapY * 0.5;
            }
        }
        
        // 确保不超出边界
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > CONFIG.canvasWidth) this.x = CONFIG.canvasWidth - this.width;
        if (other.x < 0) other.x = 0;
        if (other.x + other.width > CONFIG.canvasWidth) other.x = CONFIG.canvasWidth - other.width;
    }

    isOffScreen() {
        return this.y > CONFIG.canvasHeight;
    }
    
    // 获取碰撞箱（缩小一点，让碰撞检测更准确）
    getCollisionBox() {
        const margin = 5; // 碰撞箱缩小5像素
        return {
            x: this.x + margin,
            y: this.y + margin,
            width: this.width - margin * 2,
            height: this.height - margin * 2
        };
    }

    collidesWith(car) {
        const carBox = car.getCollisionBox();
        const obstacleBox = this.getCollisionBox();
        
        return (
            obstacleBox.x < carBox.x + carBox.width &&
            obstacleBox.x + obstacleBox.width > carBox.x &&
            obstacleBox.y < carBox.y + carBox.height &&
            obstacleBox.y + obstacleBox.height > carBox.y
        );
    }
}

// 道路标线类
class RoadLine {
    constructor(y) {
        this.width = 5;
        this.height = 30;
        this.y = y;
    }

    draw() {
        ctx.fillStyle = '#ffffff';
        for (let i = 1; i < 5; i++) {
            ctx.fillRect(i * CONFIG.laneWidth, this.y, this.width, this.height);
        }
    }

    update() {
        this.y += gameState.speed;
        if (this.y > CONFIG.canvasHeight) {
            this.y = -this.height;
        }
    }
}

// 粒子效果类（碰撞时）
class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 8 + 5; // 增大粒子尺寸
        this.speedX = (Math.random() - 0.5) * 15; // 增加扩散速度
        this.speedY = (Math.random() - 0.5) * 15;
        // 使用更鲜艳的颜色（红、橙、黄）
        const hue = Math.random() * 60; // 0-60度，红到黄色范围
        this.color = `hsl(${hue}, 100%, 50%)`;
        this.life = 1;
        this.gravity = 0.3; // 添加重力效果
    }

    draw() {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        // 添加发光效果
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.speedY += this.gravity; // 应用重力
        this.life -= 0.015; // 降低衰减速度，让粒子存活更久
        this.size *= 0.97;
    }

    isDead() {
        return this.life <= 0;
    }
}

// 治疗粒子
class HealParticle extends Particle {
    constructor(x, y) {
        super(x, y);
        this.color = '#2ecc71'; // 绿色
        this.speedY = -Math.abs(this.speedY); // 向上飞
        this.gravity = -0.1; // 负重力，向上飘
    }
}

// 护盾粒子
class ShieldParticle extends Particle {
    constructor(x, y) {
        super(x, y);
        this.color = '#ffd700'; // 金色
        this.speedY = -Math.abs(this.speedY); // 向上飞
        this.gravity = -0.05; // 轻微向上飘
    }
}

// 炸弹粒子
class BombParticle extends Particle {
    constructor(x, y) {
        super(x, y);
        this.color = '#ff6b6b'; // 红色
        this.speedX *= 2; // 更快的扩散
        this.speedY *= 2;
        this.size *= 1.5; // 更大的粒子
    }
}

// 弹药粒子
class AmmoParticle extends Particle {
    constructor(x, y, color) {
        super(x, y);
        this.color = color;
        this.speedY = -Math.abs(this.speedY) * 0.5; // 向上飘
        this.gravity = -0.08;
        this.size *= 0.8;
    }
}

// ===== 武器系统 =====

// 子弹类
class Bullet {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 6;
        this.height = 15;
        this.speed = CONFIG.weapons.bullet.speed;
        this.damage = CONFIG.weapons.bullet.damage;
        this.active = true;
    }
    
    draw() {
        ctx.save();
        
        // 子弹发光效果
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ffd700';
        
        // 子弹主体
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.ellipse(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 子弹尾迹
        const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height * 2);
        gradient.addColorStop(0, 'rgba(255, 215, 0, 0.8)');
        gradient.addColorStop(1, 'rgba(255, 215, 0, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(this.x + 1, this.y + this.height / 2, this.width - 2, this.height);
        
        ctx.restore();
    }
    
    update() {
        this.y -= this.speed;
    }
    
    isOffScreen() {
        return this.y + this.height < 0;
    }
    
    collidesWith(obstacle) {
        const box = obstacle.getCollisionBox();
        return (
            this.x < box.x + box.width &&
            this.x + this.width > box.x &&
            this.y < box.y + box.height &&
            this.y + this.height > box.y
        );
    }
}

// 导弹类（追踪）
class Missile {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 12;
        this.height = 25;
        this.speed = CONFIG.weapons.missile.speed;
        this.damage = CONFIG.weapons.missile.damage;
        this.tracking = CONFIG.weapons.missile.tracking;
        this.velocityX = 0;
        this.velocityY = -this.speed;
        this.active = true;
        this.target = null;
        this.trailParticles = [];
    }
    
    findTarget() {
        // 找到最近的障碍物作为目标
        let minDist = Infinity;
        let closest = null;
        
        obstacles.forEach(obs => {
            const dx = (obs.x + obs.width / 2) - (this.x + this.width / 2);
            const dy = (obs.y + obs.height / 2) - (this.y + this.height / 2);
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            // 只追踪前方的目标
            if (dist < minDist && obs.y < this.y) {
                minDist = dist;
                closest = obs;
            }
        });
        
        this.target = closest;
    }
    
    draw() {
        ctx.save();
        
        // 计算旋转角度
        const angle = Math.atan2(this.velocityY, this.velocityX) + Math.PI / 2;
        
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.rotate(angle);
        
        // 导弹发光
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff4757';
        
        // 导弹主体
        ctx.fillStyle = '#ff4757';
        ctx.beginPath();
        ctx.moveTo(0, -this.height / 2);
        ctx.lineTo(this.width / 2, this.height / 4);
        ctx.lineTo(this.width / 3, this.height / 2);
        ctx.lineTo(-this.width / 3, this.height / 2);
        ctx.lineTo(-this.width / 2, this.height / 4);
        ctx.closePath();
        ctx.fill();
        
        // 尾翼
        ctx.fillStyle = '#c0392b';
        ctx.beginPath();
        ctx.moveTo(-this.width / 3, this.height / 4);
        ctx.lineTo(-this.width / 2 - 4, this.height / 2 + 5);
        ctx.lineTo(-this.width / 3, this.height / 2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(this.width / 3, this.height / 4);
        ctx.lineTo(this.width / 2 + 4, this.height / 2 + 5);
        ctx.lineTo(this.width / 3, this.height / 2);
        ctx.closePath();
        ctx.fill();
        
        // 弹头
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, -this.height / 4, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
        
        // 绘制尾迹火焰
        this.drawTrail();
    }
    
    drawTrail() {
        // 添加尾迹粒子
        this.trailParticles.push({
            x: this.x + this.width / 2 + (Math.random() - 0.5) * 4,
            y: this.y + this.height,
            size: 4 + Math.random() * 3,
            life: 1
        });
        
        // 绘制尾迹
        this.trailParticles.forEach((p, i) => {
            ctx.globalAlpha = p.life * 0.8;
            const hue = 30 + (1 - p.life) * 30; // 从橙色到红色
            ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            ctx.fill();
            
            p.life -= 0.08;
            p.y += 2;
        });
        ctx.globalAlpha = 1;
        
        // 移除消失的粒子
        this.trailParticles = this.trailParticles.filter(p => p.life > 0);
    }
    
    update() {
        // 追踪逻辑
        if (!this.target || this.target.y > CONFIG.canvasHeight) {
            this.findTarget();
        }
        
        if (this.target) {
            const targetX = this.target.x + this.target.width / 2;
            const targetY = this.target.y + this.target.height / 2;
            const dx = targetX - (this.x + this.width / 2);
            const dy = targetY - (this.y + this.height / 2);
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 0) {
                this.velocityX += (dx / dist) * this.tracking * this.speed;
                this.velocityY += (dy / dist) * this.tracking * this.speed;
            }
        }
        
        // 限制速度
        const currentSpeed = Math.sqrt(this.velocityX * this.velocityX + this.velocityY * this.velocityY);
        if (currentSpeed > this.speed) {
            this.velocityX = (this.velocityX / currentSpeed) * this.speed;
            this.velocityY = (this.velocityY / currentSpeed) * this.speed;
        }
        
        this.x += this.velocityX;
        this.y += this.velocityY;
    }
    
    isOffScreen() {
        return this.y + this.height < 0 || this.y > CONFIG.canvasHeight || 
               this.x + this.width < 0 || this.x > CONFIG.canvasWidth;
    }
    
    collidesWith(obstacle) {
        const box = obstacle.getCollisionBox();
        return (
            this.x < box.x + box.width &&
            this.x + this.width > box.x &&
            this.y < box.y + box.height &&
            this.y + this.height > box.y
        );
    }
}

// 激光类（穿透）
class Laser {
    constructor(x, width) {
        this.x = x;
        this.width = width;
        this.damage = CONFIG.weapons.laser.damage;
        this.active = true;
        this.alpha = 1;
    }
    
    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        
        // 激光主体
        const gradient = ctx.createLinearGradient(this.x, 0, this.x + this.width, 0);
        gradient.addColorStop(0, 'rgba(0, 212, 255, 0)');
        gradient.addColorStop(0.3, 'rgba(0, 212, 255, 0.8)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.7, 'rgba(0, 212, 255, 0.8)');
        gradient.addColorStop(1, 'rgba(0, 212, 255, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(this.x, 0, this.width, CONFIG.canvasHeight);
        
        // 中心亮线
        ctx.fillStyle = `rgba(255, 255, 255, ${this.alpha})`;
        ctx.fillRect(this.x + this.width / 2 - 2, 0, 4, CONFIG.canvasHeight);
        
        // 发光效果
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#00d4ff';
        ctx.fillStyle = `rgba(0, 212, 255, ${this.alpha * 0.5})`;
        ctx.fillRect(this.x - 10, 0, this.width + 20, CONFIG.canvasHeight);
        
        ctx.restore();
    }
    
    collidesWith(obstacle) {
        const box = obstacle.getCollisionBox();
        return (
            this.x < box.x + box.width &&
            this.x + this.width > box.x
        );
    }
}

// ===== BOSS系统 =====

// BOSS子弹类
class BossBullet {
    constructor(x, y, targetX, targetY) {
        this.x = x;
        this.y = y;
        this.width = 10;
        this.height = 10;
        this.damage = CONFIG.boss.bulletDamage;
        
        // 计算射向玩家的速度
        const dx = targetX - x;
        const dy = targetY - y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        this.velocityX = (dx / dist) * CONFIG.boss.bulletSpeed;
        this.velocityY = (dy / dist) * CONFIG.boss.bulletSpeed;
        
        this.active = true;
    }
    
    draw() {
        ctx.save();
        
        // 子弹发光
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff0066';
        
        // 子弹主体
        ctx.fillStyle = '#ff0066';
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 内心高亮
        ctx.fillStyle = '#ff66b3';
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 4, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
    
    update() {
        this.x += this.velocityX;
        this.y += this.velocityY;
    }
    
    isOffScreen() {
        return this.y > CONFIG.canvasHeight || this.y < -this.height ||
               this.x > CONFIG.canvasWidth || this.x < -this.width;
    }
    
    collidesWith(car) {
        const carBox = car.getCollisionBox();
        return (
            this.x < carBox.x + carBox.width &&
            this.x + this.width > carBox.x &&
            this.y < carBox.y + carBox.height &&
            this.y + this.height > carBox.y
        );
    }
}

// BOSS类
class Boss {
    constructor() {
        this.width = CONFIG.boss.width;
        this.height = CONFIG.boss.height;
        this.x = (CONFIG.canvasWidth - this.width) / 2;
        this.y = -this.height - 50; // 从屏幕上方出现
        this.maxHealth = CONFIG.boss.health;
        this.health = this.maxHealth;
        this.speed = CONFIG.boss.moveSpeed;
        this.targetX = this.x;
        this.enteringPhase = true; // 进入阶段
        this.targetY = 100; // 进入后的目标位置
        
        // 攻击状态
        this.lastFireTime = 0;
        this.attackPattern = 0; // 政击模式
        this.patternChangeTime = Date.now();
        
        // 激光攻击
        this.chargingLaser = false;
        this.laserChargeStart = 0;
        this.laserActive = false;
        this.laserEndTime = 0;
        this.laserX = this.x + this.width / 2;
        
        // 视觉效果
        this.flashAlpha = 0;
        this.engineGlow = 0;
    }
    
    draw() {
        ctx.save();
        
        // BOSS受击闪烁
        if (this.flashAlpha > 0) {
            ctx.globalAlpha = 1 - this.flashAlpha;
            this.flashAlpha -= 0.1;
        }
        
        // BOSS主体 - 巨大的装甲车
        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;
        
        // 外部装甲
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // 装甲板
        ctx.fillStyle = '#34495e';
        ctx.fillRect(this.x + 5, this.y + 10, this.width - 10, 15);
        ctx.fillRect(this.x + 5, this.y + 30, this.width - 10, 15);
        ctx.fillRect(this.x + 5, this.y + 50, this.width - 10, 15);
        
        // 主炮塔
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(this.x + this.width / 2 - 10, this.y + 70, 20, 25);
        
        // 炮口
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(this.x + this.width / 2 - 6, this.y + 95, 12, 10);
        
        // 引擎发光
        this.engineGlow += 0.1;
        const glowIntensity = Math.sin(this.engineGlow) * 0.3 + 0.7;
        ctx.shadowBlur = 20;
        ctx.shadowColor = `rgba(231, 76, 60, ${glowIntensity})`;
        ctx.fillStyle = `rgba(231, 76, 60, ${glowIntensity})`;
        ctx.fillRect(this.x + 10, this.y + this.height - 10, 15, 8);
        ctx.fillRect(this.x + this.width - 25, this.y + this.height - 10, 15, 8);
        ctx.shadowBlur = 0;
        
        // 激光蓄力效果
        if (this.chargingLaser) {
            const chargeProgress = (Date.now() - this.laserChargeStart) / CONFIG.boss.laserChargeTime;
            ctx.fillStyle = `rgba(255, 0, 102, ${chargeProgress})`;
            ctx.shadowBlur = 30 * chargeProgress;
            ctx.shadowColor = '#ff0066';
            ctx.beginPath();
            ctx.arc(centerX, this.y + 95, 15 * chargeProgress, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
        
        // BOSS眼睛/传感器
        ctx.fillStyle = '#ff0066';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff0066';
        ctx.beginPath();
        ctx.arc(this.x + 20, this.y + 25, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(this.x + this.width - 20, this.y + 25, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        
        ctx.restore();
        
        // 绘制BOSS激光
        if (this.laserActive) {
            this.drawBossLaser();
        }
    }
    
    drawBossLaser() {
        const laserWidth = 20;
        const laserX = this.x + this.width / 2 - laserWidth / 2;
        const laserY = this.y + this.height;
        
        ctx.save();
        
        // 激光闪烁
        const alpha = 0.8 + Math.sin(Date.now() * 0.05) * 0.2;
        ctx.globalAlpha = alpha;
        
        // 激光主体
        const gradient = ctx.createLinearGradient(laserX, 0, laserX + laserWidth, 0);
        gradient.addColorStop(0, 'rgba(255, 0, 102, 0)');
        gradient.addColorStop(0.3, 'rgba(255, 0, 102, 0.8)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.7, 'rgba(255, 0, 102, 0.8)');
        gradient.addColorStop(1, 'rgba(255, 0, 102, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(laserX, laserY, laserWidth, CONFIG.canvasHeight - laserY);
        
        // 发光效果
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#ff0066';
        ctx.fillStyle = `rgba(255, 0, 102, ${alpha * 0.5})`;
        ctx.fillRect(laserX - 10, laserY, laserWidth + 20, CONFIG.canvasHeight - laserY);
        
        ctx.restore();
    }
    
    update() {
        const now = Date.now();
        
        // 进入阶段 - 缓慢下降
        if (this.enteringPhase) {
            if (this.y < this.targetY) {
                this.y += this.speed;
            } else {
                this.enteringPhase = false;
                this.y = this.targetY;
            }
            return;
        }
        
        // 水平移动 - 左右摆动
        const movementAmplitude = 150;
        const movementSpeed = 0.001;
        this.targetX = (CONFIG.canvasWidth - this.width) / 2 + Math.sin(now * movementSpeed) * movementAmplitude;
        
        // 平滑移动
        const dx = this.targetX - this.x;
        this.x += dx * 0.05;
        
        // 确保不超出边界
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > CONFIG.canvasWidth) this.x = CONFIG.canvasWidth - this.width;
        
        // 更换攻击模式
        if (now - this.patternChangeTime > 8000) {
            this.attackPattern = (this.attackPattern + 1) % 3;
            this.patternChangeTime = now;
        }
        
        // 执行攻击
        this.executeAttackPattern(now);
    }
    
    executeAttackPattern(now) {
        switch(this.attackPattern) {
            case 0:
                // 模式1: 单发射击
                if (now - this.lastFireTime > CONFIG.boss.fireRate) {
                    this.fireSingleBullet();
                    this.lastFireTime = now;
                }
                break;
                
            case 1:
                // 模式2: 散弹
                if (now - this.lastFireTime > CONFIG.boss.fireRate * 1.5) {
                    this.fireSpread();
                    this.lastFireTime = now;
                }
                break;
                
            case 2:
                // 模式3: 激光攻击
                if (!this.chargingLaser && !this.laserActive && now - this.lastFireTime > CONFIG.boss.fireRate * 2) {
                    this.startLaserCharge();
                    this.lastFireTime = now;
                }
                break;
        }
        
        // 激光蓄力完成
        if (this.chargingLaser && now - this.laserChargeStart >= CONFIG.boss.laserChargeTime) {
            this.fireLaser();
        }
        
        // 激光结束
        if (this.laserActive && now >= this.laserEndTime) {
            this.laserActive = false;
        }
    }
    
    fireSingleBullet() {
        const bulletX = this.x + this.width / 2;
        const bulletY = this.y + this.height;
        const targetX = player.x + player.width / 2;
        const targetY = player.y + player.height / 2;
        
        bossBullets.push(new BossBullet(bulletX, bulletY, targetX, targetY));
    }
    
    fireSpread() {
        const bulletX = this.x + this.width / 2;
        const bulletY = this.y + this.height;
        const angles = [-30, -15, 0, 15, 30];
        
        angles.forEach(angle => {
            const rad = (angle * Math.PI) / 180;
            const targetX = bulletX + Math.sin(rad) * 200;
            const targetY = bulletY + 200;
            bossBullets.push(new BossBullet(bulletX, bulletY, targetX, targetY));
        });
    }
    
    startLaserCharge() {
        this.chargingLaser = true;
        this.laserChargeStart = Date.now();
    }
    
    fireLaser() {
        this.chargingLaser = false;
        this.laserActive = true;
        this.laserEndTime = Date.now() + CONFIG.boss.laserDuration;
    }
    
    takeDamage(damage) {
        this.health -= damage;
        this.flashAlpha = 1;
        
        if (this.health <= 0) {
            this.health = 0;
            return true; // BOSS被击败
        }
        return false;
    }
    
    getCollisionBox() {
        return {
            x: this.x + 5,
            y: this.y + 5,
            width: this.width - 10,
            height: this.height - 10
        };
    }
}

// 初始化游戏
function initGame() {
    player = new Car();
    obstacles = [];
    particles = [];
    roadLines = [];
    powerUps = []; // 重置道具
    projectiles = []; // 重置子弹
    
    // 创建道路标线
    for (let i = 0; i < CONFIG.canvasHeight; i += 80) {
        roadLines.push(new RoadLine(i));
    }
    
    gameState.score = 0;
    gameState.speed = CONFIG.initialSpeed;
    gameState.gameSpeed = 1.0;
    gameState.running = false;
    gameState.paused = false;
    gameState.health = gameState.maxHealth; // 重置血量
    gameState.invincible = false; // 重置无敌状态
    gameState.invincibleTime = 0;
    
    // 重置武器系统
    gameState.currentWeapon = WeaponType.BULLET;
    gameState.ammo = {
        bullet: CONFIG.weapons.bullet.initialAmmo,
        missile: CONFIG.weapons.missile.initialAmmo,
        laser: CONFIG.weapons.laser.initialAmmo
    };
    gameState.weaponCooldown = 0;
    gameState.lastFireTime = 0;
    gameState.laserActive = false;
    gameState.laserEndTime = 0;
    
    // 重置BOSS系统
    boss = null;
    bossBullets = [];
    gameState.bossActive = false;
    gameState.bossDefeated = false;
    gameState.bossWarningShown = false;
    gameState.bossLevel = 0;
    
    updateScoreDisplay();
}

// 进入全屏
function enterFullscreen() {
    const elem = document.documentElement;
    
    if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(err => {
            console.log('全屏请求失败:', err);
        });
    } else if (elem.webkitRequestFullscreen) { // Safari
        elem.webkitRequestFullscreen();
    } else if (elem.msRequestFullscreen) { // IE11
        elem.msRequestFullscreen();
    }
}

// 开始游戏
function startGame() {
    gameState.running = true;
    hideScreen('startScreen');
    hideScreen('gameOverScreen');
    
    // 进入全屏模式
    enterFullscreen();
    
    // 确保音乐在播放（如果之前被暂停了）
    if (gameState.musicEnabled && bgMusic.paused) {
        playMusic();
    }
    
    gameLoop();
}

// 游戏主循环
function gameLoop() {
    if (!gameState.running) return;
    if (gameState.paused) return;

    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// 更新游戏逻辑
function update() {
    // 处理键盘输入
    handleKeyboardInput();
    
    // 更新无敌状态
    if (gameState.invincible && gameState.invincibleTime > 0) {
        gameState.invincibleTime -= 16; // 假设60FPS，每帧约16ms
        if (gameState.invincibleTime <= 0) {
            gameState.invincible = false;
        }
    }
    
    // 更新玩家
    player.update();

    // 更新道路标线
    roadLines.forEach(line => line.update());
    
    // ===== BOSS系统逻辑 =====
    
    // 检查是否触发BOSS（使用gameSpeed而不是speed）
    if (!gameState.bossActive && !gameState.bossDefeated && gameState.gameSpeed >= CONFIG.boss.triggerSpeed) {
        if (!gameState.bossWarningShown) {
            // 显示BOSS警告
            showBossWarning();
            gameState.bossWarningShown = true;
        }
    }

    // 生成障碍物（BOSS战时不生成）
    if (!gameState.bossActive && Math.random() < CONFIG.obstacleSpawnRate * gameState.gameSpeed) {
        const newX = Math.random() * (CONFIG.canvasWidth - CONFIG.obstacleWidth);
        
        // 避免生成重叠的障碍物
        const minDistance = 80; // 最小距离
        const canSpawn = !obstacles.some(obs => {
            const dx = obs.x - newX;
            const dy = obs.y - (-CONFIG.obstacleHeight);
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance < minDistance;
        });
        
        if (canSpawn) {
            obstacles.push(new Obstacle(null, newX));
        }
    }
    
    // 生成道具（概率很低，BOSS战时不生成）
    if (!gameState.bossActive && Math.random() < CONFIG.powerUpSpawnRate * gameState.gameSpeed) {
        // 确保道具不会与障碍物重叠
        const newPowerUp = new PowerUp();
        const minDistance = 60;
        const canSpawn = !obstacles.some(obs => {
            const dx = obs.x - newPowerUp.x;
            const dy = obs.y - newPowerUp.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance < minDistance;
        }) && !powerUps.some(pu => {
            const dx = pu.x - newPowerUp.x;
            const dy = pu.y - newPowerUp.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance < minDistance;
        });
        
        if (canSpawn) {
            powerUps.push(newPowerUp);
        }
    }

    // 更新障碍物
    obstacles.forEach(obstacle => {
        obstacle.update();
        
        // 检测碰撞
        if (obstacle.collidesWith(player)) {
            if (gameState.invincible) {
                // 无敌状态：撞飞障碍物
                obstacle.y = CONFIG.canvasHeight + 100; // 直接移出屏幕
                gameState.score += obstacle.scoreValue * 2; // 双倍得分
                
                // 创建撞飞特效
                createInvincibleHitEffect(
                    (player.x + obstacle.x) / 2 + player.width / 2,
                    (player.y + obstacle.y) / 2 + player.height / 2
                );
            } else {
                // 普通状态：物理碰撞和伤害
                handleCollision(player, obstacle);
                
                // 伤害处理（仅在未击中状态下）
                if (!obstacle.justHit) {
                    obstacle.justHit = true;
                    gameState.health -= obstacle.damage;
                    
                    // 创建小爆炸效果
                    createCollisionEffect(
                        (player.x + obstacle.x) / 2 + player.width / 2,
                        (player.y + obstacle.y) / 2 + player.height / 2,
                        obstacle.damage
                    );
                    
                    // 检查是否死亡
                    if (gameState.health <= 0) {
                        gameState.health = 0;
                        createExplosion(player.x + player.width / 2, player.y + player.height / 2);
                        gameOver();
                    }
                    
                    // 短暂无敌时间
                    setTimeout(() => {
                        obstacle.justHit = false;
                    }, 1000); // 增加到1秒，避免频繁扣血
                }
            }
        }
    });

    // 移除超出屏幕的障碍物并增加分数
    obstacles = obstacles.filter(obstacle => {
        if (obstacle.isOffScreen()) {
            gameState.score += obstacle.scoreValue;
            updateScoreDisplay();
            return false;
        }
        return true;
    });
    
    // 更新道具
    powerUps.forEach(powerUp => {
        powerUp.update();
        
        // 检测道具碰撞
        if (powerUp.collidesWith(player)) {
            powerUp.activate();
            // 标记为已收集，下面会被过滤掉
            powerUp.collected = true;
            updateScoreDisplay(); // 更新分数显示
        }
    });
    
    // 移除超出屏幕或已收集的道具
    powerUps = powerUps.filter(powerUp => !powerUp.isOffScreen() && !powerUp.collected);

    // 更新粒子
    particles.forEach(particle => particle.update());
    particles = particles.filter(particle => !particle.isDead());
    
    // ===== 武器系统更新 =====
    updateWeaponSystem();
    
    // ===== BOSS系统更新 =====
    updateBossSystem();

    // 增加游戏速度（BOSS战时不增加）
    if (!gameState.bossActive) {
        gameState.speed += CONFIG.speedIncrement;
        gameState.gameSpeed = 1 + (gameState.speed - CONFIG.initialSpeed) / 10;
    }
    updateSpeedDisplay();
}

// 绘制游戏画面
function draw() {
    // 清空画布
    ctx.fillStyle = '#555';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

    // 绘制道路
    ctx.fillStyle = '#2d3436';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

    // 绘制道路标线
    roadLines.forEach(line => line.draw());
    
    // 绘制速度线条（增强动感）
    drawSpeedLines();

    // 绘制障碍物
    obstacles.forEach(obstacle => obstacle.draw());
    
    // 绘制道具
    powerUps.forEach(powerUp => powerUp.draw());

    // 绘制玩家（如果无敌则闪烁）
    if (gameState.invincible) {
        // 无敌时闪烁效果
        const alpha = Math.sin(Date.now() * 0.02) * 0.3 + 0.7;
        ctx.globalAlpha = alpha;
        player.draw();
        ctx.globalAlpha = 1;
        
        // 绘制护盾光环
        drawShieldAura();
    } else {
        player.draw();
    }

    // 绘制粒子
    particles.forEach(particle => particle.draw());
    
    // 绘制子弹和导弹
    projectiles.forEach(proj => proj.draw());
    
    // 绘制BOSS子弹
    bossBullets.forEach(bullet => bullet.draw());
    
    // 绘制BOSS
    if (boss) {
        boss.draw();
    }
    
    // 绘制激光
    if (gameState.laserActive) {
        drawLaser();
    }
    
    // 绘制血条
    drawHealthBar();
    
    // 绘制武器UI
    drawWeaponUI();
    
    // 绘制BOSS血条
    if (boss) {
        drawBossHealthBar();
    }
    
    // 绘制无敌状态提示
    if (gameState.invincible) {
        drawInvincibleTimer();
    }
}

// 绘制速度线条（增强动感）
function drawSpeedLines() {
    const speedLineCount = Math.floor(gameState.gameSpeed * 3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    
    for (let i = 0; i < speedLineCount; i++) {
        const x = Math.random() * CONFIG.canvasWidth;
        const y = (Date.now() * gameState.speed * 0.5 + i * 100) % CONFIG.canvasHeight;
        const length = 20 + Math.random() * 30;
        
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + length);
        ctx.stroke();
    }
}

// 物理碰撞处理
function handleCollision(player, obstacle) {
    // 获取碰撞箱
    const playerBox = player.getCollisionBox();
    const obstacleBox = obstacle.getCollisionBox();
    
    // 计算重叠区域
    const overlapX = Math.min(
        playerBox.x + playerBox.width - obstacleBox.x,
        obstacleBox.x + obstacleBox.width - playerBox.x
    );
    const overlapY = Math.min(
        playerBox.y + playerBox.height - obstacleBox.y,
        obstacleBox.y + obstacleBox.height - playerBox.y
    );
    
    // 计算两个物体的中心点
    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;
    const obstacleCenterX = obstacle.x + obstacle.width / 2;
    const obstacleCenterY = obstacle.y + obstacle.height / 2;
    
    // 计算方向向量
    const dx = playerCenterX - obstacleCenterX;
    const dy = playerCenterY - obstacleCenterY;
    
    // 弹力系数
    const bounceForce = 3;
    
    // 根据重叠最小的方向进行分离
    if (overlapX < overlapY) {
        // 左右碰撞
        if (dx > 0) {
            // 玩家在右侧，向右推
            player.x += overlapX;
            player.velocityX = Math.abs(player.velocityX) * bounceForce;
        } else {
            // 玩家在左侧，向左推
            player.x -= overlapX;
            player.velocityX = -Math.abs(player.velocityX) * bounceForce;
        }
    } else {
        // 上下碰撞
        if (dy > 0) {
            // 玩家在下方，向下推
            player.y += overlapY;
            player.velocityY = Math.abs(player.velocityY) * bounceForce;
        } else {
            // 玩家在上方，向上推
            player.y -= overlapY;
            player.velocityY = -Math.abs(player.velocityY) * bounceForce;
        }
    }
    
    // 限制速度，避免弹飞
    const maxBounceSpeed = player.maxSpeed * 1.5;
    if (Math.abs(player.velocityX) > maxBounceSpeed) {
        player.velocityX = Math.sign(player.velocityX) * maxBounceSpeed;
    }
    if (Math.abs(player.velocityY) > maxBounceSpeed) {
        player.velocityY = Math.sign(player.velocityY) * maxBounceSpeed;
    }
}

// 创建碰撞效果（小爆炸）
function createCollisionEffect(x, y, damage) {
    const particleCount = Math.floor(damage / 2); // 根据伤害决定粒子数量
    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle(x, y));
    }
    
    // 轻微震动
    canvas.style.transform = 'translate(0, 0)';
    let shakeIntensity = damage / 5;
    let shakeCount = 0;
    const shakeInterval = setInterval(() => {
        if (shakeCount > 3) {
            clearInterval(shakeInterval);
            canvas.style.transform = 'translate(0, 0)';
            return;
        }
        const x = (Math.random() - 0.5) * shakeIntensity;
        const y = (Math.random() - 0.5) * shakeIntensity;
        canvas.style.transform = `translate(${x}px, ${y}px)`;
        shakeIntensity *= 0.8;
        shakeCount++;
    }, 50);
}

// 创建爆炸效果（死亡）
function createExplosion(x, y) {
    for (let i = 0; i < 50; i++) { // 增加粒子数量
        particles.push(new Particle(x, y));
    }
    
    // 添加屏幕震动效果
    canvas.style.transform = 'translate(0, 0)';
    let shakeIntensity = 10;
    let shakeCount = 0;
    const shakeInterval = setInterval(() => {
        if (shakeCount > 10) {
            clearInterval(shakeInterval);
            canvas.style.transform = 'translate(0, 0)';
            return;
        }
        const x = (Math.random() - 0.5) * shakeIntensity;
        const y = (Math.random() - 0.5) * shakeIntensity;
        canvas.style.transform = `translate(${x}px, ${y}px)`;
        shakeIntensity *= 0.9;
        shakeCount++;
    }, 50);
}

// 绘制护盾光环
function drawShieldAura() {
    const centerX = player.x + player.width / 2;
    const centerY = player.y + player.height / 2;
    const radius = 35 + Math.sin(Date.now() * 0.01) * 5;
    
    ctx.save();
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#ffd700';
    ctx.globalAlpha = 0.7;
    
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.restore();
}

// 绘制无敌计时器
function drawInvincibleTimer() {
    const timeLeft = Math.ceil(gameState.invincibleTime / 1000);
    if (timeLeft <= 0) return;
    
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#000';
    ctx.fillText(`🛡️ ${timeLeft}`, CONFIG.canvasWidth / 2, 50);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
}

// 创建无敌撞击特效
function createInvincibleHitEffect(x, y) {
    for (let i = 0; i < 15; i++) {
        const particle = new ShieldParticle(x, y);
        particle.speedX *= 2;
        particle.speedY *= 2;
        particles.push(particle);
    }
}

// 绘制血条
function drawHealthBar() {
    const barWidth = 150;
    const barHeight = 20;
    const barX = 10;
    const barY = 10;
    
    // 背景
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4);
    
    // 血条底色（灰色）
    ctx.fillStyle = '#555';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    
    // 当前血量
    const healthPercent = gameState.health / gameState.maxHealth;
    const currentBarWidth = barWidth * healthPercent;
    
    // 根据血量显示不同颜色
    let healthColor;
    if (healthPercent > 0.6) {
        healthColor = '#2ecc71'; // 绿色
    } else if (healthPercent > 0.3) {
        healthColor = '#f39c12'; // 橙色
    } else {
        healthColor = '#e74c3c'; // 红色
    }
    
    ctx.fillStyle = healthColor;
    ctx.fillRect(barX, barY, currentBarWidth, barHeight);
    
    // 血条边框
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barWidth, barHeight);
    
    // 血量文字
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 3;
    ctx.shadowColor = '#000';
    ctx.fillText(`${Math.ceil(gameState.health)}/${gameState.maxHealth}`, barX + barWidth / 2, barY + barHeight / 2 + 5);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
    
    // 血量图标
    ctx.fillStyle = '#e74c3c';
    ctx.font = 'bold 16px Arial';
    ctx.fillText('❤', barX + barWidth + 8, barY + barHeight / 2 + 5);
}

// ===== 武器系统函数 =====

// 更新武器系统
function updateWeaponSystem() {
    const now = Date.now();
    
    // 更新激光状态
    if (gameState.laserActive && now >= gameState.laserEndTime) {
        gameState.laserActive = false;
    }
    
    // 更新子弹和导弹
    projectiles.forEach(proj => {
        proj.update();
        
        // 检测与障碍物的碰撞
        obstacles.forEach(obs => {
            if (proj.active && proj.collidesWith(obs)) {
                // 子弹命中障碍物
                proj.active = false;
                
                // 造成伤害
                obs.health = (obs.health || getObstacleHealth(obs)) - proj.damage;
                
                // 创建命中特效
                createHitEffect(proj.x + proj.width / 2, proj.y, proj.damage);
                
                // 检查障碍物是否被摧毁
                if (obs.health <= 0) {
                    createDestroyEffect(obs.x + obs.width / 2, obs.y + obs.height / 2);
                    obs.destroyed = true;
                    gameState.score += obs.scoreValue * 2; // 击毁双倍得分
                    updateScoreDisplay();
                }
            }
        });
    });
    
    // 激光碰撞检测
    if (gameState.laserActive) {
        const laserX = player.x + player.width / 2 - 15;
        const laserWidth = 30;
        
        obstacles.forEach(obs => {
            if (!obs.laserHit) {
                const box = obs.getCollisionBox();
                if (laserX < box.x + box.width && laserX + laserWidth > box.x) {
                    obs.laserHit = true;
                    obs.health = (obs.health || getObstacleHealth(obs)) - CONFIG.weapons.laser.damage;
                    
                    createHitEffect(obs.x + obs.width / 2, obs.y + obs.height / 2, 30);
                    
                    if (obs.health <= 0) {
                        createDestroyEffect(obs.x + obs.width / 2, obs.y + obs.height / 2);
                        obs.destroyed = true;
                        gameState.score += obs.scoreValue * 3; // 激光击毁三倍得分
                        updateScoreDisplay();
                    }
                }
            }
        });
    }
    
    // 移除已经不活跃或离开屏幕的子弹
    projectiles = projectiles.filter(proj => proj.active && !proj.isOffScreen());
    
    // 移除被摧毁的障碍物
    obstacles = obstacles.filter(obs => !obs.destroyed);
}

// 获取障碍物血量
function getObstacleHealth(obs) {
    switch(obs.type) {
        case ObstacleType.CAR: return 20;
        case ObstacleType.SPORTS_CAR: return 15;
        case ObstacleType.TRUCK: return 50;
        case ObstacleType.BUS: return 60;
        default: return 20;
    }
}

// 发射武器
function fireWeapon() {
    const now = Date.now();
    const weapon = gameState.currentWeapon;
    const config = CONFIG.weapons[weapon];
    
    // 检查冷却和弹药
    if (now - gameState.lastFireTime < config.cooldown) return;
    if (gameState.ammo[weapon] <= 0) return;
    
    // 消耗弹药
    gameState.ammo[weapon]--;
    gameState.lastFireTime = now;
    
    // 根据武器类型发射
    switch(weapon) {
        case WeaponType.BULLET:
            // 发射子弹
            const bullet = new Bullet(
                player.x + player.width / 2 - 3,
                player.y - 10
            );
            projectiles.push(bullet);
            createMuzzleFlash(player.x + player.width / 2, player.y, '#ffd700');
            break;
            
        case WeaponType.MISSILE:
            // 发射导弹
            const missile = new Missile(
                player.x + player.width / 2 - 6,
                player.y - 15
            );
            projectiles.push(missile);
            createMuzzleFlash(player.x + player.width / 2, player.y, '#ff4757');
            break;
            
        case WeaponType.LASER:
            // 激活激光
            gameState.laserActive = true;
            gameState.laserEndTime = now + config.duration;
            createLaserFlash();
            break;
    }
}

// 切换武器
function switchWeapon(direction) {
    const weapons = [WeaponType.BULLET, WeaponType.MISSILE, WeaponType.LASER];
    const currentIndex = weapons.indexOf(gameState.currentWeapon);
    let newIndex;
    
    if (direction > 0) {
        newIndex = (currentIndex + 1) % weapons.length;
    } else {
        newIndex = (currentIndex - 1 + weapons.length) % weapons.length;
    }
    
    gameState.currentWeapon = weapons[newIndex];
}

// 绘制激光
function drawLaser() {
    const laserX = player.x + player.width / 2 - 15;
    const laserWidth = 30;
    
    ctx.save();
    
    // 激光闪烁效果
    const alpha = 0.7 + Math.sin(Date.now() * 0.05) * 0.3;
    ctx.globalAlpha = alpha;
    
    // 激光主体
    const gradient = ctx.createLinearGradient(laserX, 0, laserX + laserWidth, 0);
    gradient.addColorStop(0, 'rgba(0, 212, 255, 0)');
    gradient.addColorStop(0.3, 'rgba(0, 212, 255, 0.8)');
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.7, 'rgba(0, 212, 255, 0.8)');
    gradient.addColorStop(1, 'rgba(0, 212, 255, 0)');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(laserX, 0, laserWidth, player.y);
    
    // 中心亮线
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.fillRect(laserX + laserWidth / 2 - 2, 0, 4, player.y);
    
    // 发光效果
    ctx.shadowBlur = 30;
    ctx.shadowColor = '#00d4ff';
    ctx.fillStyle = `rgba(0, 212, 255, ${alpha * 0.5})`;
    ctx.fillRect(laserX - 10, 0, laserWidth + 20, player.y);
    
    ctx.restore();
}

// 绘制武器UI
function drawWeaponUI() {
    const uiX = CONFIG.canvasWidth - 120;
    const uiY = 10;
    const boxSize = 35;
    const gap = 5;
    
    ctx.save();
    
    // 武器标题
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'left';
    ctx.shadowBlur = 3;
    ctx.shadowColor = '#000';
    ctx.fillText('武器', uiX, uiY + 10);
    
    // 绘制三个武器框
    const weapons = [
        { type: WeaponType.BULLET, icon: '💠', color: '#ffd700', name: '子弹' },
        { type: WeaponType.MISSILE, icon: '🚀', color: '#ff4757', name: '导弹' },
        { type: WeaponType.LASER, icon: '⚡', color: '#00d4ff', name: '激光' }
    ];
    
    weapons.forEach((w, i) => {
        const x = uiX + i * (boxSize + gap);
        const y = uiY + 15;
        const isSelected = gameState.currentWeapon === w.type;
        const ammo = gameState.ammo[w.type];
        
        // 框背景
        ctx.fillStyle = isSelected ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(x, y, boxSize, boxSize);
        
        // 选中边框
        if (isSelected) {
            ctx.strokeStyle = w.color;
            ctx.lineWidth = 3;
            ctx.shadowBlur = 10;
            ctx.shadowColor = w.color;
            ctx.strokeRect(x, y, boxSize, boxSize);
            ctx.shadowBlur = 0;
        } else {
            ctx.strokeStyle = '#555';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, boxSize, boxSize);
        }
        
        // 武器图标
        ctx.font = '18px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = ammo > 0 ? '#fff' : '#666';
        ctx.fillText(w.icon, x + boxSize / 2, y + 22);
        
        // 弹药数量
        ctx.font = 'bold 10px Arial';
        ctx.fillStyle = ammo > 0 ? w.color : '#ff0000';
        ctx.fillText(ammo.toString(), x + boxSize / 2, y + boxSize - 3);
    });
    
    // 冷却进度条
    const config = CONFIG.weapons[gameState.currentWeapon];
    const cooldownProgress = Math.min(1, (Date.now() - gameState.lastFireTime) / config.cooldown);
    
    const barX = uiX;
    const barY = uiY + 55;
    const barWidth = boxSize * 3 + gap * 2;
    const barHeight = 6;
    
    // 冷却背景
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    
    // 冷却进度
    ctx.fillStyle = cooldownProgress >= 1 ? '#2ecc71' : '#f39c12';
    ctx.fillRect(barX, barY, barWidth * cooldownProgress, barHeight);
    
    // 操作提示
    ctx.font = '10px Arial';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.textAlign = 'left';
    ctx.fillText('J发射 Q/E切换', uiX, barY + 15);
    
    ctx.restore();
}

// 枪口火焰特效
function createMuzzleFlash(x, y, color) {
    for (let i = 0; i < 8; i++) {
        const particle = new Particle(x, y);
        particle.color = color;
        particle.speedY = -Math.abs(particle.speedY) * 1.5;
        particle.size *= 0.6;
        particle.life = 0.5;
        particles.push(particle);
    }
}

// 激光闪光特效
function createLaserFlash() {
    const centerX = player.x + player.width / 2;
    for (let i = 0; i < 20; i++) {
        const particle = new Particle(centerX, player.y);
        particle.color = '#00d4ff';
        particle.speedY = -Math.abs(particle.speedY) * 2;
        particle.speedX *= 0.3;
        particle.size *= 0.8;
        particles.push(particle);
    }
}

// 命中特效
function createHitEffect(x, y, damage) {
    const count = Math.min(15, Math.floor(damage / 3));
    for (let i = 0; i < count; i++) {
        const particle = new Particle(x, y);
        particle.color = '#ff6b6b';
        particle.size *= 0.7;
        particles.push(particle);
    }
}

// 摧毁特效
function createDestroyEffect(x, y) {
    // 大爆炸
    for (let i = 0; i < 30; i++) {
        const particle = new Particle(x, y);
        particle.speedX *= 1.5;
        particle.speedY *= 1.5;
        particles.push(particle);
    }
    
    // 屏幕震动
    let shakeIntensity = 8;
    let shakeCount = 0;
    const shakeInterval = setInterval(() => {
        if (shakeCount > 5) {
            clearInterval(shakeInterval);
            canvas.style.transform = 'translate(0, 0)';
            return;
        }
        const sx = (Math.random() - 0.5) * shakeIntensity;
        const sy = (Math.random() - 0.5) * shakeIntensity;
        canvas.style.transform = `translate(${sx}px, ${sy}px)`;
        shakeIntensity *= 0.8;
        shakeCount++;
    }, 40);
}

// ===== BOSS系统函数 =====

// 显示BOSS警告
function showBossWarning() {
    // 3秒后生成BOSS
    setTimeout(() => {
        spawnBoss();
    }, 3000);
}

// 生成BOSS
function spawnBoss() {
    boss = new Boss();
    gameState.bossActive = true;
    
    // 清空障碍物和道具
    obstacles = [];
    powerUps = [];
    
    // 奖励玩家一些弹药
    gameState.ammo.bullet = Math.min(gameState.ammo.bullet + 30, CONFIG.weapons.bullet.maxAmmo);
    gameState.ammo.missile = Math.min(gameState.ammo.missile + 5, CONFIG.weapons.missile.maxAmmo);
    gameState.ammo.laser = Math.min(gameState.ammo.laser + 2, CONFIG.weapons.laser.maxAmmo);
}

// 更新BOSS系统
function updateBossSystem() {
    if (!boss) return;
    
    // 更新BOSS
    boss.update();
    
    // 更新BOSS子弹
    bossBullets.forEach(bullet => {
        bullet.update();
        
        // 检测与玩家碰撞
        if (bullet.collidesWith(player)) {
            if (!gameState.invincible) {
                bullet.active = false;
                gameState.health -= bullet.damage;
                createHitEffect(bullet.x, bullet.y, bullet.damage);
                
                if (gameState.health <= 0) {
                    gameState.health = 0;
                    createExplosion(player.x + player.width / 2, player.y + player.height / 2);
                    gameOver();
                }
            } else {
                bullet.active = false;
            }
        }
    });
    
    // 移除失效的BOSS子弹
    bossBullets = bossBullets.filter(bullet => bullet.active && !bullet.isOffScreen());
    
    // 检测玩家武器与BOSS的碰撞
    projectiles.forEach(proj => {
        if (proj.active && boss.getCollisionBox()) {
            const bossBox = boss.getCollisionBox();
            if (proj.x < bossBox.x + bossBox.width &&
                proj.x + proj.width > bossBox.x &&
                proj.y < bossBox.y + bossBox.height &&
                proj.y + proj.height > bossBox.y) {
                
                proj.active = false;
                const defeated = boss.takeDamage(proj.damage);
                createHitEffect(proj.x + proj.width / 2, proj.y, proj.damage);
                
                if (defeated) {
                    bossDefeated();
                }
            }
        }
    });
    
    // 检测BOSS激光与玩家的碰撞
    if (boss.laserActive) {
        const laserX = boss.x + boss.width / 2 - 10;
        const laserWidth = 20;
        const playerBox = player.getCollisionBox();
        
        if (laserX < playerBox.x + playerBox.width &&
            laserX + laserWidth > playerBox.x &&
            boss.y + boss.height < playerBox.y + playerBox.height) {
            
            if (!gameState.invincible) {
                // 每帧持续伤害
                gameState.health -= 1;
                if (gameState.health <= 0) {
                    gameState.health = 0;
                    createExplosion(player.x + player.width / 2, player.y + player.height / 2);
                    gameOver();
                }
            }
        }
    }
}

// BOSS被击败
function bossDefeated() {
    // 创建大型爆炸特效
    for (let i = 0; i < 100; i++) {
        const particle = new Particle(
            boss.x + boss.width / 2,
            boss.y + boss.height / 2
        );
        particle.speedX *= 2;
        particle.speedY *= 2;
        particle.size *= 1.5;
        particles.push(particle);
    }
    
    // 大型屏幕震动
    let shakeIntensity = 20;
    let shakeCount = 0;
    const shakeInterval = setInterval(() => {
        if (shakeCount > 15) {
            clearInterval(shakeInterval);
            canvas.style.transform = 'translate(0, 0)';
            return;
        }
        const sx = (Math.random() - 0.5) * shakeIntensity;
        const sy = (Math.random() - 0.5) * shakeIntensity;
        canvas.style.transform = `translate(${sx}px, ${sy}px)`;
        shakeIntensity *= 0.85;
        shakeCount++;
    }, 50);
    
    // 奖励分数
    gameState.score += CONFIG.boss.reward;
    updateScoreDisplay();
    
    // 清除BOSS
    boss = null;
    bossBullets = [];
    gameState.bossActive = false;
    gameState.bossDefeated = true;
    gameState.bossWarningShown = false;
    
    // 恢复游戏速度继续
    // 玩家可以继续游戏，并可能触发下一次BOSS战
    gameState.bossLevel++;
}

// 绘制BOSS血条
function drawBossHealthBar() {
    const barWidth = CONFIG.canvasWidth - 40;
    const barHeight = 15;
    const barX = 20;
    const barY = 60;
    
    ctx.save();
    
    // 背景
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(barX - 3, barY - 3, barWidth + 6, barHeight + 6);
    
    // 血条底色
    ctx.fillStyle = '#555';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    
    // 当前血量
    const healthPercent = boss.health / boss.maxHealth;
    const currentBarWidth = barWidth * healthPercent;
    
    // 渐变色
    const gradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
    if (healthPercent > 0.5) {
        gradient.addColorStop(0, '#ff0066');
        gradient.addColorStop(1, '#ff6b6b');
    } else if (healthPercent > 0.25) {
        gradient.addColorStop(0, '#ff6b6b');
        gradient.addColorStop(1, '#ff9900');
    } else {
        gradient.addColorStop(0, '#ff9900');
        gradient.addColorStop(1, '#ffcc00');
    }
    
    ctx.fillStyle = gradient;
    ctx.fillRect(barX, barY, currentBarWidth, barHeight);
    
    // 边框
    ctx.strokeStyle = '#ff0066';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ff0066';
    ctx.strokeRect(barX, barY, barWidth, barHeight);
    ctx.shadowBlur = 0;
    
    // BOSS标签
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#000';
    ctx.fillText(`👾 BOSS ${gameState.bossLevel + 1}`, CONFIG.canvasWidth / 2, barY - 10);
    
    // 血量数值
    ctx.fillText(`${Math.ceil(boss.health)} / ${boss.maxHealth}`, CONFIG.canvasWidth / 2, barY + barHeight / 2 + 5);
    ctx.shadowBlur = 0;
    
    ctx.restore();
}

// 游戏结束
function gameOver() {
    gameState.running = false;
    stopMusic(); // 停止音乐
    
    // 更新最高分
    if (gameState.score > gameState.highScore) {
        gameState.highScore = gameState.score;
        localStorage.setItem('highScore', gameState.highScore);
        document.getElementById('highScoreMsg').textContent = '🎉 新纪录！恭喜你！';
    } else {
        document.getElementById('highScoreMsg').textContent = '';
    }
    
    document.getElementById('finalScore').textContent = gameState.score;
    updateScoreDisplay();
    showScreen('gameOverScreen');
}

// 暂停游戏
function pauseGame() {
    if (!gameState.running) return;
    gameState.paused = true;
    pauseMusic(); // 暂停音乐
    showScreen('pauseScreen');
}

// 继续游戏
function resumeGame() {
    if (!gameState.running) return;
    gameState.paused = false;
    playMusic(); // 继续播放音乐
    hideScreen('pauseScreen');
    gameLoop();
}

// 更新分数显示
function updateScoreDisplay() {
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('highScore').textContent = gameState.highScore;
}

// 更新速度显示
function updateSpeedDisplay() {
    document.getElementById('speed').textContent = gameState.gameSpeed.toFixed(1) + 'x';
}

// 更新音乐按钮
function updateMusicButton() {
    const musicBtn = document.getElementById('musicBtn');
    if (musicBtn) {
        musicBtn.textContent = gameState.musicEnabled ? '🔊' : '🔇';
        musicBtn.title = gameState.musicEnabled ? '关闭音乐' : '开启音乐';
    }
}

// 显示/隐藏屏幕
function showScreen(screenId) {
    document.getElementById(screenId).classList.remove('hidden');
}

function hideScreen(screenId) {
    document.getElementById(screenId).classList.add('hidden');
}

// 键盘控制
const keys = {};

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;

    // 暂停/继续
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        if (gameState.paused) {
            resumeGame();
        } else {
            pauseGame();
        }
    }
    
    // 武器控制
    if (gameState.running && !gameState.paused) {
        // J键或空格发射
        if (e.key === 'j' || e.key === 'J' || e.key === ' ') {
            e.preventDefault();
            fireWeapon();
        }
        
        // Q键切换上一个武器
        if (e.key === 'q' || e.key === 'Q') {
            switchWeapon(-1);
        }
        
        // E键切换下一个武器
        if (e.key === 'e' || e.key === 'E') {
            switchWeapon(1);
        }
        
        // 数字键直接选择武器
        if (e.key === '1') {
            gameState.currentWeapon = WeaponType.BULLET;
        }
        if (e.key === '2') {
            gameState.currentWeapon = WeaponType.MISSILE;
        }
        if (e.key === '3') {
            gameState.currentWeapon = WeaponType.LASER;
        }
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// 持续按键检测（放在游戏循环中更新）
function handleKeyboardInput() {
    if (!gameState.running || gameState.paused) return;
    
    let isMovingX = false;
    let isMovingY = false;
    
    // 左右移动
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
        player.moveLeft();
        isMovingX = true;
    }
    if (keys['ArrowRight'] || keys['d'] || keys['D']) {
        player.moveRight();
        isMovingX = true;
    }
    
    // 上下移动
    if (keys['ArrowUp'] || keys['w'] || keys['W']) {
        player.moveUp();
        isMovingY = true;
    }
    if (keys['ArrowDown'] || keys['s'] || keys['S']) {
        player.moveDown();
        isMovingY = true;
    }
    
    // 如果没有按键，应用摩擦力
    if (!isMovingX) {
        player.stopX();
    }
    if (!isMovingY) {
        player.stopY();
    }
    
    // 持续按住发射键时连续发射（仅子弹）
    if ((keys['j'] || keys['J'] || keys[' ']) && gameState.currentWeapon === WeaponType.BULLET) {
        fireWeapon();
    }
}

// 按钮事件
document.getElementById('startBtn').addEventListener('click', () => {
    initGame();
    startGame();
});

document.getElementById('restartBtn').addEventListener('click', () => {
    initGame();
    startGame();
});

document.getElementById('resumeBtn').addEventListener('click', () => {
    resumeGame();
});

document.getElementById('backBtn').addEventListener('click', () => {
    gameState.running = false;
    gameState.paused = false;
    stopMusic(); // 停止音乐
    hideScreen('pauseScreen');
    showScreen('startScreen');
    initGame();
    draw(); // 绘制初始画面
});

// 音乐按钮事件
document.getElementById('musicBtn').addEventListener('click', () => {
    toggleMusic();
});

// 音乐询问对话框事件
document.getElementById('musicYesBtn').addEventListener('click', () => {
    gameState.musicEnabled = true;
    gameState.musicPromptShown = true;
    localStorage.setItem('musicEnabled', 'true');
    localStorage.setItem('musicPromptShown', 'true');
    
    hideScreen('musicPrompt');
    showScreen('startScreen');
    
    // 播放音乐
    playMusic();
    updateMusicButton();
});

document.getElementById('musicNoBtn').addEventListener('click', () => {
    gameState.musicEnabled = false;
    gameState.musicPromptShown = true;
    localStorage.setItem('musicEnabled', 'false');
    localStorage.setItem('musicPromptShown', 'true');
    
    hideScreen('musicPrompt');
    showScreen('startScreen');
    
    updateMusicButton();
});

// 触摸控制（移动端支持）
let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (!gameState.running || gameState.paused) return;
    
    const touchX = e.touches[0].clientX;
    const touchY = e.touches[0].clientY;
    const diffX = touchX - touchStartX;
    const diffY = touchY - touchStartY;
    
    // 转换触摸位置为canvas坐标
    const rect = canvas.getBoundingClientRect();
    const canvasX = ((touchX - rect.left) / rect.width) * CONFIG.canvasWidth;
    const canvasY = ((touchY - rect.top) / rect.height) * CONFIG.canvasHeight;
    
    // 平滑移动到触摸位置
    const targetX = canvasX - player.width / 2;
    const targetY = canvasY - player.height / 2;
    
    player.velocityX = (targetX - player.x) * 0.2;
    player.velocityY = (targetY - player.y) * 0.2;
});

canvas.addEventListener('touchend', (e) => {
    if (!gameState.running || gameState.paused) return;
    player.stopX();
    player.stopY();
});

// 初始化并加载资源
loadMusic(); // 加载音乐
loadImages().then(() => {
    console.log('车辆图片加载完成');
    initGame();
    draw(); // 绘制初始画面
    updateMusicButton(); // 更新音乐按钮状态
    
    // 检查是否需要显示音乐询问
    checkMusicPrompt();
}).catch(() => {
    console.log('使用默认车辆绘制');
    initGame();
    draw();
    updateMusicButton(); // 更新音乐按钮状态
    
    // 检查是否需要显示音乐询问
    checkMusicPrompt();
});

// 检查是否显示音乐询问
function checkMusicPrompt() {
    if (!gameState.musicPromptShown) {
        // 第一次进入游戏，显示音乐询问
        showScreen('musicPrompt');
        hideScreen('startScreen');
    } else {
        // 已经询问过，根据之前的选择决定是否播放
        if (gameState.musicEnabled) {
            playMusic();
        }
    }
}


