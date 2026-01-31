"use client"

import { useEffect, useRef } from "react"

export default function GamePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameInitializedRef = useRef(false)

  useEffect(() => {
    if (gameInitializedRef.current) return
    gameInitializedRef.current = true

    const script = document.createElement("script")
    script.src = "/game.js"
    script.async = true
    document.body.appendChild(script)

    return () => {
      if (script.parentNode) {
        script.parentNode.removeChild(script)
      }
    }
  }, [])

  return (
    <div className="game-container">
      <style jsx global>{`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 20px;
        }

        .container {
          max-width: 500px;
          width: 100%;
        }

        .game-header {
          background: rgba(255, 255, 255, 0.95);
          padding: 20px;
          border-radius: 20px 20px 0 0;
          box-shadow: 0 -5px 20px rgba(0, 0, 0, 0.1);
          position: relative;
        }

        .game-header h1 {
          text-align: center;
          color: #667eea;
          font-size: 2em;
          margin-bottom: 15px;
          text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
        }

        .music-btn {
          position: absolute;
          top: 20px;
          right: 20px;
          width: 45px;
          height: 45px;
          border: none;
          border-radius: 50%;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          font-size: 1.5em;
          cursor: pointer;
          box-shadow: 0 4px 10px rgba(102, 126, 234, 0.3);
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .music-btn:hover {
          transform: translateY(-2px) scale(1.05);
          box-shadow: 0 6px 15px rgba(102, 126, 234, 0.5);
        }

        .music-btn:active {
          transform: translateY(0) scale(0.95);
        }

        .score-board {
          display: flex;
          justify-content: space-around;
          gap: 10px;
        }

        .score-item {
          text-align: center;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 10px 15px;
          border-radius: 10px;
          color: white;
          flex: 1;
        }

        .score-item .label {
          font-size: 0.9em;
          opacity: 0.9;
        }

        .score-item .value {
          display: block;
          font-size: 1.3em;
          font-weight: bold;
          margin-top: 5px;
        }

        .game-wrapper {
          position: relative;
          background: white;
          border-radius: 0 0 20px 20px;
          overflow: hidden;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        }

        #gameCanvas {
          display: block;
          width: 100%;
          height: auto;
          background: #2d3436;
          transition: transform 0.05s ease-out;
        }

        .overlay {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.85);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 10;
          backdrop-filter: blur(5px);
        }

        .overlay.hidden {
          display: none;
        }

        .overlay-content {
          text-align: center;
          color: white;
          padding: 30px 40px;
          max-width: 90%;
          max-height: 95%;
          overflow-y: auto;
        }

        .overlay-content h2 {
          font-size: 2em;
          margin-bottom: 15px;
          color: #fff;
          text-shadow: 0 0 20px rgba(102, 126, 234, 0.8);
        }

        .overlay-content p {
          font-size: 0.95em;
          margin: 8px 0;
          line-height: 1.5;
          opacity: 0.9;
        }

        .final-score {
          font-size: 1.5em !important;
          font-weight: bold;
          color: #ffd700;
          margin: 20px 0 !important;
        }

        .high-score-msg {
          color: #4ecca3;
          font-weight: bold;
          font-size: 1.2em !important;
        }

        .btn {
          padding: 12px 35px;
          font-size: 1em;
          border: none;
          border-radius: 50px;
          cursor: pointer;
          margin: 8px;
          font-weight: bold;
          transition: all 0.3s ease;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .btn-primary {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
          animation: pulse 2s infinite;
        }

        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 7px 20px rgba(102, 126, 234, 0.6);
          animation: none;
        }

        .btn-primary:active {
          transform: translateY(0);
        }

        .btn-secondary {
          background: rgba(255, 255, 255, 0.2);
          color: white;
          border: 2px solid white;
        }

        .btn-secondary:hover {
          background: rgba(255, 255, 255, 0.3);
          transform: translateY(-2px);
        }

        kbd {
          display: inline-block;
          padding: 5px 10px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border-radius: 5px;
          font-weight: bold;
          margin: 0 3px;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
          font-family: "Courier New", monospace;
        }

        @media (max-width: 600px) {
          .game-header h1 {
            font-size: 1.5em;
          }

          .score-item {
            padding: 8px 10px;
          }

          .score-item .value {
            font-size: 1.1em;
          }

          .overlay-content {
            padding: 20px 15px;
            font-size: 0.9em;
          }

          .overlay-content h2 {
            font-size: 1.6em;
          }

          .overlay-content p {
            font-size: 0.9em;
          }

          .btn {
            padding: 10px 25px;
            font-size: 0.9em;
            margin: 6px;
          }
        }

        @keyframes pulse {
          0%,
          100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.05);
          }
        }
      `}</style>

      <div className="container">
        <div className="game-header">
          <h1>{"🏎️ 极速狂飙"}</h1>
          <div className="score-board">
            <div className="score-item">
              <span className="label">{"得分："}</span>
              <span id="score" className="value">
                0
              </span>
            </div>
            <div className="score-item">
              <span className="label">{"最高分："}</span>
              <span id="highScore" className="value">
                0
              </span>
            </div>
            <div className="score-item">
              <span className="label">{"速度："}</span>
              <span id="speed" className="value">
                1.0x
              </span>
            </div>
          </div>
          <button id="musicBtn" className="music-btn" title="关闭音乐">
            {"🔊"}
          </button>
        </div>

        <div className="game-wrapper">
          <canvas ref={canvasRef} id="gameCanvas" width={400} height={700}></canvas>

          {/* Music Prompt Dialog */}
          <div id="musicPrompt" className="overlay hidden">
            <div className="overlay-content">
              <h2>{"🎵 背景音乐"}</h2>
              <p style={{ fontSize: "1.2em", margin: "20px 0" }}>{"是否开启背景音乐？"}</p>
              <p style={{ fontSize: "0.9em", opacity: 0.8 }}>{"您可以随时通过右上角按钮控制音乐开关"}</p>
              <div style={{ display: "flex", gap: "15px", justifyContent: "center", marginTop: "30px" }}>
                <button id="musicYesBtn" className="btn btn-primary">
                  {"🔊 开启音乐"}
                </button>
                <button id="musicNoBtn" className="btn btn-secondary">
                  {"🔇 静音游戏"}
                </button>
              </div>
            </div>
          </div>

          {/* Start Screen */}
          <div id="startScreen" className="overlay">
            <div className="overlay-content">
              <h2>{"准备开始"}</h2>
              <p style={{ fontSize: "1em", marginBottom: "15px" }}>
                {"使用方向键或 WASD 键控制赛车，躲避或摧毁障碍物！"}
              </p>
              <p style={{ fontSize: "0.85em", color: "#4ecca3", marginBottom: "10px" }}>
                {"🖥️ 游戏将自动进入全屏模式"}
              </p>

              <div style={{ margin: "12px 0", fontSize: "0.88em", lineHeight: 1.6 }}>
                <p>
                  <strong>{"🚗 障碍物："}</strong>
                </p>
                <p>{"🏎️ 跑车-伤害12 | 🚙 轿车-伤害15 | 🚚 卡车-伤害25 | 🚌 大巴-伤害30"}</p>

                <p style={{ marginTop: "10px" }}>
                  <strong>{"🔫 武器系统："}</strong>
                </p>
                <p>{"💠 子弹-伤害20 | 🚀 追踪导弹-60 | ⚡ 穿透激光-100"}</p>

                <p style={{ marginTop: "10px" }}>
                  <strong>{"👾 BOSS战："}</strong>
                </p>
                <p style={{ color: "#ff6b6b" }}>{"速度达到1.5x时触发BOSS！击败获得1000分！"}</p>

                <p style={{ marginTop: "10px" }}>
                  <strong>{"🎁 道具："}</strong>
                </p>
                <p>{"❤️ 回血+30 | 🛡️ 无敌5秒 | 💣 清屏炸弹 | 📦 各类弹药"}</p>

                <p style={{ marginTop: "10px" }}>{"❤️ 血量100，耗尽游戏结束"}</p>
              </div>

              <div
                style={{
                  margin: "15px 0",
                  padding: "12px",
                  background: "rgba(255,255,255,0.1)",
                  borderRadius: "10px",
                  fontSize: "0.85em",
                }}
              >
                <p>
                  <strong>{"⌨️ 操作："}</strong>
                </p>
                <p style={{ margin: "6px 0" }}>
                  <kbd>{"↑↓←→"}</kbd>
                  {" 或 "}
                  <kbd>{"WASD"}</kbd>
                  {" - 移动"}
                </p>
                <p style={{ margin: "6px 0" }}>
                  <kbd>{"J"}</kbd>
                  {"/"}
                  <kbd>{"Space"}</kbd>
                  {" - 发射武器"}
                </p>
                <p style={{ margin: "6px 0" }}>
                  <kbd>{"Q"}</kbd>
                  {"/"}
                  <kbd>{"E"}</kbd>
                  {" - 切换武器"}
                  <span style={{ opacity: 0.7 }}>{" （或 1/2/3）"}</span>
                </p>
                <p style={{ margin: "6px 0" }}>
                  <kbd>{"P"}</kbd>
                  {"/"}
                  <kbd>{"Esc"}</kbd>
                  {" - 暂停"}
                </p>
                <p style={{ margin: "6px 0" }}>{"📱 移动端：触摸屏幕移动"}</p>
              </div>

              <button id="startBtn" className="btn btn-primary">
                {"开始游戏"}
              </button>
            </div>
          </div>

          {/* Game Over Screen */}
          <div id="gameOverScreen" className="overlay hidden">
            <div className="overlay-content">
              <h2>{"游戏结束"}</h2>
              <p className="final-score">
                {"你的得分："}
                <span id="finalScore">0</span>
              </p>
              <p className="high-score-msg" id="highScoreMsg"></p>
              <button id="restartBtn" className="btn btn-primary">
                {"再玩一次"}
              </button>
            </div>
          </div>

          {/* Pause Screen */}
          <div id="pauseScreen" className="overlay hidden">
            <div className="overlay-content">
              <h2>{"游戏暂停"}</h2>
              <button id="resumeBtn" className="btn btn-primary">
                {"继续游戏"}
              </button>
              <button id="backBtn" className="btn btn-secondary">
                {"返回主菜单"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
