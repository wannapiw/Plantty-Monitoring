/* ===================================
   🌱 PLANT HUMIDITY MONITOR - APP.JS
   Real-time Data with Mock Mode
   ================================== */

// ===== APP STATE =====
const appState = {
    currentHumidity: 65,
    previousHumidity: 65,
    maxHumidity: 85,
    minHumidity: 30,
    happiness: 60,
    interactionCount: 0,
    checkedInToday: false,
    gameActive: false,
    gameScore: 0,
    gameTime: 30,
    lastUpdateTime: Date.now(),
    humidityJumpDetected: false
};

// ===== MOCK DATA GENERATOR =====
// ใช้สำหรับการทดสอบโดยไม่มีบอร์ด ESP32
class MockDataGenerator {
    constructor() {
        this.baseHumidity = 65;
        this.variation = 0;
    }

    // สร้างค่าความชื้นแบบเสี่ยง (สมจริง)
    generateHumidityData() {
        // เปลี่ยนค่าเล็กน้อยแต่ละครั้ง (Brownian motion)
        this.variation += (Math.random() - 0.5) * 3;
        this.variation = Math.max(-15, Math.min(15, this.variation));

        let humidity = this.baseHumidity + this.variation;
        humidity = Math.max(0, Math.min(100, humidity));

        return {
            humidity: Math.round(humidity),
            temperature: 22 + Math.random() * 8,
            timestamp: new Date().toLocaleTimeString('th-TH')
        };
    }

    // จำลองการระเหย (ความชื้นลดลงตามเวลา)
    evaporate() {
        this.baseHumidity = Math.max(20, this.baseHumidity - 0.5);
    }

    // สร้างความชื้นที่เพิ่มขึ้น (สำหรับ test auto check-in)
    increaseHumidity(amount = 15) {
        this.baseHumidity = Math.min(90, this.baseHumidity + amount);
    }
}

const mockData = new MockDataGenerator();

// ===== REAL-TIME DATA FETCHING =====
// ⭐ จุดเชื่อมต่อกับบอร์ด ESP32 / API จริง
async function fetchRealtimeData() {
    /*
    ╔════════════════════════════════════════════════════════════════════════╗
    ║ 📌 การเชื่อมต่อกับบอร์ด ESP32 / API จริง                                ║
    ║                                                                         ║
    ║ วิธีการแทนที่ Mock Data:                                                ║
    ║ ให้เปลี่ยน USE_MOCK_DATA = false เพื่อเปิดใช้งานโหมดจริง                ║
    ║                                                                         ║
    ║ ตัวอย่างการเชื่อมต่อ:                                                   ║
    ║                                                                         ║
    ║ 1️⃣ Firebase Realtime Database:                                        ║
    ║    const response = await fetch('https://your-firebase.firebaseio.   ║
    ║    com/sensor-data.json?auth=YOUR_TOKEN');                           ║
    ║                                                                         ║
    ║ 2️⃣ REST API (Node-RED / Custom Server):                              ║
    ║    const response = await fetch('http://192.168.1.100:3000/api/    ║
    ║    humidity', { headers: { 'Content-Type': 'application/json' } });  ║
    ║                                                                         ║
    ║ 3️⃣ MQTT (ผ่าน MQTT WebSocket):                                       ║
    ║    const client = new Paho.MQTT.Client(                              ║
    ║        'mqtt.example.com', 9001, 'clientId_' + new Date().getTime()); ║
    ║    client.onMessageArrived = (message) => {                           ║
    ║        const data = JSON.parse(message.payloadString);               ║
    ║        updateDashboard(data.humidity);                               ║
    ║    };                                                                  ║
    ║                                                                         ║
    ║ 4️⃣ WebSocket (Direct Connection):                                    ║
    ║    const ws = new WebSocket('ws://192.168.1.100:8080');              ║
    ║    ws.onmessage = (event) => {                                       ║
    ║        const data = JSON.parse(event.data);                          ║
    ║        updateDashboard(data);                                        ║
    ║    };                                                                  ║
    ║                                                                         ║
    ║ 5️⃣ Google Sheets (ผ่าน Google Apps Script):                         ║
    ║    const scriptUrl = 'https://script.google.com/macros/d/YOUR_ID/    ║
    ║    usercss?method=POST';                                             ║
    ║    const response = await fetch(scriptUrl);                          ║
    ║    const data = await response.json();                               ║
    ║                                                                         ║
    ║ โครงสร้างข้อมูลที่คาดหวัง (Expected Response):                         ║
    ║ {                                                                       ║
    ║     "humidity": 65,          // ค่าความชื้น 0-100                    ║
    ║     "temperature": 25,       // อุณหภูมิ (ไม่บังคับ)                  ║
    ║     "timestamp": "14:30:45"  // เวลาท้องถิ่น (ไม่บังคับ)              ║
    ║ }                                                                       ║
    ║                                                                         ║
    ╚════════════════════════════════════════════════════════════════════════╝
    */

    // ⚙️ ตัวเลือกการเชื่อมต่อ
    const USE_MOCK_DATA = true; // เปลี่ยนเป็น false เมื่อเชื่อมต่อบอร์ด ESP32 จริง
    const API_URL = 'http://192.168.1.100:3000/api/humidity'; // ✏️ แก้ไข URL ของคุณ
    const TIMEOUT = 5000; // Timeout 5 วินาที

    try {
        if (USE_MOCK_DATA) {
            // 📊 Mock Data Mode: ทำงานโดยไม่มีบอร์ด
            mockData.evaporate();
            const data = mockData.generateHumidityData();
            updateConnectionStatus(true);
            return data;
        } else {
            // 🔌 Real Data Mode: ดึงข้อมูลจากบอร์ด ESP32
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), TIMEOUT);

            const response = await fetch(API_URL, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                },
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            updateConnectionStatus(true);

            // ✅ อัปเดตค่าสูงสุด
            if (data.humidity > appState.maxHumidity) {
                appState.maxHumidity = data.humidity;
            }

            return data;
        }
    } catch (error) {
        console.error('❌ Error fetching data:', error.message);
        updateConnectionStatus(false);

        // Return last known good value (fallback)
        return {
            humidity: appState.currentHumidity,
            temperature: 25,
            timestamp: new Date().toLocaleTimeString('th-TH')
        };
    }
}

// ===== UPDATE CONNECTION STATUS =====
function updateConnectionStatus(isConnected) {
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');

    if (isConnected) {
        statusDot.className = 'status-dot connected';
        statusText.textContent = '🟢 Connected (Mock Mode)';
    } else {
        statusDot.className = 'status-dot disconnected';
        statusText.textContent = '🔴 Disconnected';
    }
}

// ===== TREE EMOTION SYSTEM =====
function updateTreeEmotion() {
    const humidity = appState.currentHumidity;
    const treeContainer = document.querySelector('.tree-character');
    const emotionStatus = document.getElementById('treeEmotion');
    const treeParent = treeContainer.parentElement;

    // ลบคลาส emotion เก่า
    treeParent.classList.remove('happy-state', 'sad-state', 'confused-state');

    if (humidity < 35) {
        // แห้งเกินไป - ร้องไห้
        treeParent.classList.add('sad-state');
        emotionStatus.textContent = '😭 ซิงกุแลตแซด (แห้งเกินไปง่ะะ!)';
    } else if (humidity > 80) {
        // แฉะไป - มึนงง
        treeParent.classList.add('confused-state');
        emotionStatus.textContent = '😵 เอ๋อแล้ว (ชุ่มฉ่ำเกิ๊น!)';
    } else {
        // พอดี - ยิ้ม
        treeParent.classList.add('happy-state');
        emotionStatus.textContent = '😊 แฮปปี้ละ';
    }
}

// ===== UPDATE HUMIDITY GAUGE & DISPLAY =====
function updateHumidityGauge() {
    const humidity = appState.currentHumidity;
    const humidityValue = document.getElementById('humidityValue');
    const humidityLabel = document.getElementById('humidityStatus');
    const gaugeNeedle = document.querySelector('.gauge-needle');
    const maxHumidityDisplay = document.getElementById('maxHumidity');
    const minHumidityDisplay = document.getElementById('minHumidityDisplay');

    // อัปเดตค่า
    humidityValue.textContent = humidity;
    maxHumidityDisplay.textContent = appState.maxHumidity + '%';
    minHumidityDisplay.textContent = appState.minHumidity + '%';

    // คำนวณมุม needle (0% = -90°, 50% = 0°, 100% = 90°)
    const angle = (humidity - 50) * 1.8;
    gaugeNeedle.style.transform = `rotate(${angle}deg)`;

    // สถานะข้อความ
    if (humidity < 35) {
        humidityLabel.textContent = 'แห้งเป็นทะเลทรายเลย 🔴';
    } else if (humidity < 50) {
        humidityLabel.textContent = 'อาจจะแห้งนะ 🟡';
    } else if (humidity <= 80) {
        humidityLabel.textContent = 'พอดีเป๊ะ 🟢';
    } else {
        humidityLabel.textContent = 'ชุ่มไป๊ 🔵';
    }
}

// ===== UPDATE HAPPINESS GAUGE =====
function updateHappinessBar() {
    const happiness = Math.min(100, appState.happiness);
    const happinessBar = document.getElementById('happinessBar');
    const happinessValue = document.getElementById('happinessValue');

    happinessBar.style.width = happiness + '%';
    happinessValue.textContent = happiness.toFixed(1);
}

// ===== UPDATE HAPPINESS BASED ON HUMIDITY =====
function updateHappinessByHumidity() {
    const humidity = appState.currentHumidity;
    const previousHumidity = appState.previousHumidity;

    // ตรวจสอบว่า humidity มีการเปลี่ยนแปลงหรือไม่
    if (humidity === previousHumidity) {
        return; // ถ้าไม่เปลี่ยน ให้ return ออก
    }

    // ความสุขจะเพิ่มขึ้นตามความชื้นที่เหมาะสม (40-80%)
    if (humidity >= 40 && humidity <= 80) {
        // ยิ่งใกล้ 60% มากเท่าไร ความสุขก็ยิ่งสูง
        const optimalHumidity = 60;
        const deviation = Math.abs(humidity - optimalHumidity);
        const happinessBoost = Math.max(0, (20 - deviation) * 0.08); // ลดอัตราการเพิ่มให้ช้าลง

        appState.happiness = Math.min(100, appState.happiness + happinessBoost);
    } else if (humidity < 40 || humidity > 80) {
        // ความชื้นไม่เหมาะ ความสุขจะลดลง
        appState.happiness = Math.max(30, appState.happiness - 0.5);
    }
}

// ===== AUTO CHECK-IN WHEN HUMIDITY JUMPS =====
function checkForAutoCheckIn() {
    const humidityChange = appState.currentHumidity - appState.previousHumidity;

    // ถ้าความชื้นเพิ่มขึ้นอย่างชัดเจน (> 10% ครั้งแรกของวัน)
    if (humidityChange > 10 && !appState.humidityJumpDetected && !appState.checkedInToday) {
        appState.humidityJumpDetected = true;
        appState.checkedInToday = true;
        appState.happiness = Math.min(100, appState.happiness + 20);

        const checkinBtn = document.getElementById('checkinBtn');
        const checkinMessage = document.getElementById('checkinMessage');

        checkinBtn.textContent = 'เช็คอินแล้วจ้า!';
        checkinBtn.disabled = true;
        checkinMessage.textContent = 'เช็คอินอัตโนมัติ! ความชื้นเพิ่มขึ้นแล้วน้า 🌱';

        addPlantReaction('🎉');
        updateHappinessBar();

        console.log('✅ Auto check-in triggered! Humidity jump detected:', humidityChange);
    }
}

// ===== ADD PLANT REACTION =====
function addPlantReaction(emoji) {
    const treeContainer = document.querySelector('.tree-container');
    const reaction = document.createElement('div');
    reaction.textContent = emoji;
    reaction.style.position = 'absolute';
    reaction.style.fontSize = '2rem';
    reaction.style.top = '-10px';
    reaction.style.left = '50%';
    reaction.style.transform = 'translateX(-50%)';
    reaction.style.animation = 'floatReaction 1.5s ease-out forwards';

    treeContainer.appendChild(reaction);
    setTimeout(() => reaction.remove(), 1500);
}

// ===== TREE INTERACTION =====
function interactWithTree() {
    appState.interactionCount++;
    appState.happiness = Math.min(100, appState.happiness + 0.1);

    document.getElementById('interactionCount').textContent = appState.interactionCount;
    updateHappinessBar();

    // แสดง reaction
    const reactions = ['💚', '😊', '✨', '🌟', '💫'];
    const randomReaction = reactions[Math.floor(Math.random() * reactions.length)];
    addPlantReaction(randomReaction);

    // ทำให้ต้นไม้เคลื่อนไหว
    const treeContainer = document.querySelector('.tree-container');
    treeContainer.style.animation = 'none';
    setTimeout(() => {
        treeContainer.style.animation = 'float 3s ease-in-out infinite';
    }, 10);

    console.log('💚 Tree interaction! Count:', appState.interactionCount);
}

// ===== MINI GAME: PEST CLICKER =====
class PestGame {
    constructor() {
        this.gameActive = false;
        this.gameScore = 0;
        this.timeRemaining = 30;
        this.gameTimer = null;
    }

    start() {
        this.gameActive = true;
        this.gameScore = 0;
        this.timeRemaining = 30;

        const gameContainer = document.getElementById('gameContainer');
        const startBtn = document.getElementById('startGameBtn');
        const gameTimer = document.getElementById('gameTimer');

        gameContainer.innerHTML = '';
        startBtn.disabled = true;
        startBtn.textContent = 'กำลังเล่น...';

        // สร้างศัตรู (pest) แบบสุ่ม
        this.spawnPestInterval = setInterval(() => {
            if (this.gameActive) {
                this.spawnPest();
            }
        }, 400);

        // Timer countdown
        this.gameTimer = setInterval(() => {
            this.timeRemaining--;
            gameTimer.textContent = this.timeRemaining;

            if (this.timeRemaining <= 0) {
                this.end();
            }
        }, 1000);
    }

    spawnPest() {
        const gameContainer = document.getElementById('gameContainer');
        const pest = document.createElement('div');
        pest.className = 'pest';
        pest.textContent = this.getRandomPest();

        const randomX = Math.random() * (gameContainer.offsetWidth - 50);
        const randomY = Math.random() * (gameContainer.offsetHeight - 50);

        pest.style.left = randomX + 'px';
        pest.style.top = randomY + 'px';

        pest.onclick = (e) => {
            e.stopPropagation();
            this.hitPest(pest);
        };

        gameContainer.appendChild(pest);

        // ลบอัตโนมัติหลังจากเวลา
        setTimeout(() => pest.remove(), 2000);
    }

    hitPest(pest) {
        this.gameScore++;
        appState.happiness = Math.min(100, appState.happiness + 1);
        document.getElementById('gameScore').textContent = this.gameScore;
        updateHappinessBar();

        // Effect
        pest.style.opacity = '0';
        pest.style.transform = 'scale(0.5) rotate(180deg)';
        setTimeout(() => pest.remove(), 200);
    }

    getRandomPest() {
        const pests = ['🐛', '🦟', '🐜', '🕷️'];
        return pests[Math.floor(Math.random() * pests.length)];
    }

    end() {
        this.gameActive = false;
        clearInterval(this.spawnPestInterval);
        clearInterval(this.gameTimer);

        const startBtn = document.getElementById('startGameBtn');
        const gameContainer = document.getElementById('gameContainer');

        gameContainer.innerHTML = `
            <div style="text-align: center;">
                <h2 style="color: #7CB342; margin-bottom: 10px;">🎮 เกมจบแล้ว!</h2>
                <p style="font-size: 2rem; font-weight: bold; color: #FFD700;">คะแนน: ${this.gameScore}</p>
                <p style="color: #666;">ได้ความสุขเพิ่มขึ้น ${this.gameScore * 5} คะแนน! 🎉</p>
            </div>
        `;

        startBtn.disabled = false;
        startBtn.textContent = '🎮 เล่นอีกครั้ง';

        console.log('Game Over! Score:', this.gameScore);
    }
}

const pestGame = new PestGame();

// ===== MAIN DASHBOARD UPDATE LOOP =====
async function updateDashboard() {
    // ดึงข้อมูลเซนเซอร์
    const data = await fetchRealtimeData();
    appState.currentHumidity = data.humidity;

    // อัปเดต UI ทั้งหมด
    updateHumidityGauge();
    updateTreeEmotion();
    updateHappinessByHumidity();
    checkForAutoCheckIn();

    // อัพเดต previousHumidity หลังจากใช้ค่า
    appState.previousHumidity = appState.currentHumidity;

    updateHappinessBar();

    console.log(`📊 Humidity: ${appState.currentHumidity}% | Happiness: ${appState.happiness.toFixed(1)} | ${new Date().toLocaleTimeString('th-TH')}`);
}

// ===== EVENT LISTENERS =====
function initializeEventListeners() {
    // Tree Interaction
    const treeCharacter = document.querySelector('.tree-character');
    if (treeCharacter) {
        treeCharacter.addEventListener('click', interactWithTree);
    }

    // Check-in Button
    const checkinBtn = document.getElementById('checkinBtn');
    if (checkinBtn) {
        checkinBtn.addEventListener('click', () => {
            if (!appState.checkedInToday) {
                appState.checkedInToday = true;
                appState.happiness = Math.min(100, appState.happiness + 15);

                checkinBtn.textContent = '✅ เช็คอินแล้ว!';
                checkinBtn.disabled = true;
                document.getElementById('checkinMessage').textContent = '✅ เช็คอินสำเร็จ! ได้ 15 คะแนนความสุข';

                addPlantReaction('🎉');
                updateHappinessBar();
            }
        });
    }

    // Game Start Button
    document.getElementById('startGameBtn').addEventListener('click', () => {
        pestGame.start();
    });
}

// ===== INITIALIZATION =====
function init() {
    console.log('🌱 Plant Humidity Monitor - Starting...');

    // อัปเดต initial values
    updateDashboard();
    updateHappinessBar();
    initializeEventListeners();

    // อัปเดตข้อมูลทุก 2 วินาที
    setInterval(updateDashboard, 2000);

    // รีเซต daily data ทุกเที่ยงคืน
    setInterval(() => {
        const now = new Date();
        if (now.getHours() === 0 && now.getMinutes() === 0) {
            console.log('💾 Daily reset at midnight');
            appState.checkedInToday = false;
            appState.humidityJumpDetected = false;

            const checkinBtn = document.getElementById('checkinBtn');
            checkinBtn.textContent = '✅ เช็คอินวันนี้';
            checkinBtn.disabled = false;
            document.getElementById('checkinMessage').textContent = 'เมื่อความชื้นเพิ่มขึ้นจะเช็คอินอัตโนมัติ 🌱';
        }
    }, 60000); // ตรวจสอบทุก 1 นาที

    console.log('✅ Application initialized!');
}

// ===== START APP ON PAGE LOAD =====
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
