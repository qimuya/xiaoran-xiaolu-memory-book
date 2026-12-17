import type { IslandId } from "../data/islands";

interface IslandArtworkProps {
  id: IslandId;
  image: string;
  name: string;
  isNight: boolean;
  isFocused: boolean;
}

/**
 * 每座浮空岛的「超清透明原画 + 昼夜常驻活体动态叠加层」。
 * 不管白天还是黑夜，每座岛上的特色元素都在持续生动运转；夜晚自动点亮暖金/霓虹光晕。
 */
export function IslandArtwork({
  id,
  image,
  name,
  isNight,
  isFocused,
}: IslandArtworkProps) {
  return (
    <div
      className={`island-artwork-wrap island-kind-${id}${
        isNight ? " is-night" : " is-day"
      }${isFocused ? " is-focused" : ""}`}
    >
      {/* 柔和背光岛晕（夜晚自动切换为温暖星光/霓虹氛围晕） */}
      <div className="island-ambient-aura" aria-hidden="true" />

      {/* 超清独立透明浮空岛原画 */}
      <img
        src={image}
        alt={name}
        className="island-base-img"
        draggable={false}
        decoding="async"
      />

      {/* 每座岛独有的昼夜常驻活体动态元素 SVG 层 */}
      <svg
        className="island-live-fx"
        viewBox="0 0 400 400"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`glow-warm-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff7d6" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#ffc885" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ff9ec4" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`glow-pink-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
            <stop offset="45%" stopColor="#ff9ec8" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ff7aa8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`glow-moon-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff7cc" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#c9a4ff" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#8bb8ff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {id === "cake" ? (
          <g className="fx-cake">
            {/* 流动闪烁的琥珀花茶水流微粒 */}
            <g className="fx-tea-stream">
              <circle cx="136" cy="172" r="3" fill="#ffe694" className="fx-tea-drop d1" />
              <circle cx="140" cy="186" r="2.6" fill="#fff3c4" className="fx-tea-drop d2" />
              <circle cx="143" cy="200" r="2.8" fill="#ffd970" className="fx-tea-drop d3" />
            </g>
            {/* 茶杯上方源源不断升腾的粉色爱心热气云朵 */}
            <g className="fx-steam-hearts">
              <path
                className="fx-steam-heart h1"
                d="M148 206 C148 202 142 199 142 203 C142 206 148 210 148 210 C148 210 154 206 154 203 C154 199 148 202 148 206 Z"
                fill="#ffb8d4"
              />
              <path
                className="fx-steam-heart h2"
                d="M160 198 C160 193 153 190 153 194 C153 198 160 203 160 203 C160 203 167 198 167 194 C167 190 160 193 160 198 Z"
                fill="#fff0f6"
              />
              <path
                className="fx-steam-heart h3"
                d="M141 195 C141 191 136 189 136 192 C136 195 141 199 141 199 C141 199 146 195 146 192 C146 189 141 191 141 195 Z"
                fill="#ffd0e2"
              />
            </g>
            {/* 蛋糕周围闪烁的糖果星芒与暖光晕 */}
            {isNight ? (
              <circle cx="242" cy="158" r="78" fill={`url(#glow-warm-${id})`} opacity="0.48" />
            ) : null}
            <path className="fx-twinkle t1" d="M238 66 L241 74 L249 77 L241 80 L238 88 L235 80 L227 77 L235 74 Z" fill="#fffdf5" />
            <path className="fx-twinkle t2" d="M306 132 L308 138 L314 140 L308 142 L306 148 L304 142 L298 140 L304 138 Z" fill="#ffd0e4" />
            <path className="fx-twinkle t3" d="M88 124 L90 129 L95 131 L90 133 L88 138 L86 133 L81 131 L86 129 Z" fill="#fff4c4" />
            <circle className="fx-orbit-dot od1" cx="290" cy="110" r="3.4" fill="#ffe1ef" />
            <circle className="fx-orbit-dot od2" cx="192" cy="102" r="2.8" fill="#fff5cc" />
          </g>
        ) : null}

        {id === "ferris" ? (
          <g className="fx-ferris">
            {/* 发光摩天轮持续旋转的光轮辐条与 12 颗公转霓虹彩舱星灯 */}
            <g className="fx-ferris-spinner" style={{ transformOrigin: "194px 136px" }}>
              <circle
                cx="194"
                cy="136"
                r="76"
                stroke={isNight ? "#ffd7f0" : "#fff7e0"}
                strokeWidth={isNight ? "2.4" : "1.8"}
                strokeDasharray="6 10"
                opacity={isNight ? "0.86" : "0.68"}
              />
              <circle
                cx="194"
                cy="136"
                r="52"
                stroke={isNight ? "#9cd4ff" : "#ffffff"}
                strokeWidth="1.2"
                strokeDasharray="4 12"
                opacity={isNight ? "0.7" : "0.48"}
              />
              {Array.from({ length: 12 }).map((_, idx) => {
                const ang = (idx / 12) * Math.PI * 2;
                const cx = 194 + Math.cos(ang) * 76;
                const cy = 136 + Math.sin(ang) * 76;
                const colors = ["#ff9ec6", "#9fd4ff", "#ffe28a", "#d9b3ff"];
                return (
                  <g key={idx}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isNight ? 6.5 : 4.2}
                      fill={colors[idx % colors.length]}
                      opacity={isNight ? 0.55 : 0.35}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isNight ? 3.2 : 2.3}
                      fill="#ffffff"
                      opacity="0.95"
                    />
                  </g>
                );
              })}
            </g>
            {/* 摩天轮轴心呼吸亮光 */}
            <circle
              cx="194"
              cy="136"
              r={isNight ? 18 : 12}
              fill={`url(#glow-warm-${id})`}
              className="fx-pulse"
            />
            {/* 右侧小风车叶片持续旋转微光翼 */}
            <g className="fx-windmill-spinner" style={{ transformOrigin: "294px 180px" }}>
              <line x1="294" y1="150" x2="294" y2="210" stroke="#fff8e8" strokeWidth="2.4" strokeLinecap="round" opacity="0.82" />
              <line x1="264" y1="180" x2="324" y2="180" stroke="#fff8e8" strokeWidth="2.4" strokeLinecap="round" opacity="0.82" />
              <circle cx="294" cy="180" r="4.5" fill="#ffe08c" />
            </g>
            {/* 游乐园星星闪烁 */}
            <path className="fx-twinkle t1" d="M126 92 L128 98 L134 100 L128 102 L126 108 L124 102 L118 100 L124 98 Z" fill="#fff9e0" />
            <path className="fx-twinkle t2" d="M276 96 L278 102 L284 104 L278 106 L276 112 L274 106 L268 104 L274 102 Z" fill="#ffd4ec" />
          </g>
        ) : null}

        {id === "gift" ? (
          <g className="fx-gift">
            {/* 礼盒盖缝透出的惊喜呼吸光 */}
            <ellipse
              cx="200"
              cy="150"
              rx="66"
              ry="20"
              fill={`url(#glow-pink-${id})`}
              className="fx-pulse"
              opacity={isNight ? "0.82" : "0.52"}
            />
            {/* 礼盒上空周期性绽放的柔和迷你星光小烟花（昼夜皆绽放！） */}
            <g className="fx-firework fw1" style={{ transformOrigin: "124px 96px" }}>
              {Array.from({ length: 8 }).map((_, i) => {
                const a = (i / 8) * Math.PI * 2;
                return (
                  <line
                    key={i}
                    x1={124 + Math.cos(a) * 6}
                    y1={96 + Math.sin(a) * 6}
                    x2={124 + Math.cos(a) * 24}
                    y2={96 + Math.sin(a) * 24}
                    stroke={i % 2 === 0 ? "#ffd46b" : "#ff9cc4"}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
            <g className="fx-firework fw2" style={{ transformOrigin: "268px 72px" }}>
              {Array.from({ length: 8 }).map((_, i) => {
                const a = (i / 8) * Math.PI * 2;
                return (
                  <line
                    key={i}
                    x1={268 + Math.cos(a) * 5}
                    y1={72 + Math.sin(a) * 5}
                    x2={268 + Math.cos(a) * 20}
                    y2={72 + Math.sin(a) * 20}
                    stroke={i % 2 === 0 ? "#ffffff" : "#a8d8ff"}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
            {/* 前方云端小瀑布持续流动的水光波纹与水雾 */}
            <g className="fx-waterfall">
              <line x1="158" y1="274" x2="152" y2="334" stroke="#ffffff" strokeWidth="2.6" strokeDasharray="10 14" strokeLinecap="round" className="fx-water-flow wf1" />
              <line x1="170" y1="278" x2="165" y2="342" stroke="#d4f0ff" strokeWidth="2.2" strokeDasharray="8 12" strokeLinecap="round" className="fx-water-flow wf2" />
              <ellipse cx="158" cy="342" rx="22" ry="7" fill="#e6f7ff" className="fx-mist" />
            </g>
            {/* 飘浮气球微光点缀 */}
            <circle className="fx-balloon-spark bs1" cx="282" cy="84" r="4" fill="#fff5fa" />
            <circle className="fx-balloon-spark bs2" cx="256" cy="96" r="3" fill="#ffe694" />
          </g>
        ) : null}

        {id === "moon" ? (
          <g className="fx-moon">
            {/* 金色新月柔和呼吸光环 */}
            <circle
              cx="148"
              cy="148"
              r="78"
              fill={`url(#glow-moon-${id})`}
              className="fx-pulse"
              opacity={isNight ? "0.78" : "0.42"}
            />
            {/* 樱花枝头微风轻荡的发光秋千投影微摆 */}
            <g className="fx-swing-pendulum" style={{ transformOrigin: "242px 176px" }}>
              <line x1="234" y1="176" x2="234" y2="232" stroke="#ffecc8" strokeWidth="1.4" opacity="0.72" />
              <line x1="250" y1="176" x2="250" y2="232" stroke="#ffecc8" strokeWidth="1.4" opacity="0.72" />
              <rect x="228" y="230" width="28" height="4.5" rx="2" fill="#ffe2b8" opacity="0.82" />
              <circle cx="242" cy="226" r="3" fill="#ffb8d8" />
            </g>
            {/* 睡莲碧水温泉池面持续扩散的发光水波纹 */}
            <ellipse cx="198" cy="256" rx="24" ry="8" stroke="#ffffff" strokeWidth="1.6" className="fx-ripple-wave rw1" />
            <ellipse cx="212" cy="260" rx="18" ry="6" stroke="#d0f5ff" strokeWidth="1.4" className="fx-ripple-wave rw2" />
            {/* 树冠持续飘落的樱花瓣 */}
            <ellipse className="fx-sakura-fall sf1" cx="256" cy="142" rx="4.5" ry="2.6" fill="#ffc0db" />
            <ellipse className="fx-sakura-fall sf2" cx="222" cy="158" rx="4" ry="2.2" fill="#ffe2ee" />
            <ellipse className="fx-sakura-fall sf3" cx="276" cy="166" rx="3.8" ry="2.2" fill="#ffa8cc" />
            {/* 3 只翩翩飞舞的发光小蝴蝶（白天柔粉白，夜晚梦幻流光蓝紫！） */}
            <g className="fx-butterfly bf1">
              <ellipse cx="-4" cy="-2" rx="5.5" ry="3.4" transform="rotate(-24)" fill={isNight ? "#a8d8ff" : "#ffd0e8"} />
              <ellipse cx="4" cy="-2" rx="5.5" ry="3.4" transform="rotate(24)" fill={isNight ? "#d8b4ff" : "#fff2f8"} />
            </g>
            <g className="fx-butterfly bf2">
              <ellipse cx="-3.5" cy="-1.5" rx="4.6" ry="2.8" transform="rotate(-24)" fill={isNight ? "#c8b2ff" : "#ffe6b8"} />
              <ellipse cx="3.5" cy="-1.5" rx="4.6" ry="2.8" transform="rotate(24)" fill={isNight ? "#9ee0ff" : "#ffffff"} />
            </g>
            <g className="fx-butterfly bf3">
              <ellipse cx="-3" cy="-1" rx="4" ry="2.4" transform="rotate(-24)" fill={isNight ? "#ffbee2" : "#ffc6dc"} />
              <ellipse cx="3" cy="-1" rx="4" ry="2.4" transform="rotate(24)" fill="#ffffff" />
            </g>
          </g>
        ) : null}

        {id === "camera" ? (
          <g className="fx-camera">
            {/* 魔法书页上方柔和脉动的金色书光 */}
            <ellipse
              cx="248"
              cy="206"
              rx="58"
              ry="34"
              fill={`url(#glow-warm-${id})`}
              className="fx-pulse"
              opacity={isNight ? "0.88" : "0.58"}
            />
            {/* 复古相机镜头周期性闪过的晶莹十字光学星芒 */}
            <g className="fx-lens-glint" style={{ transformOrigin: "178px 186px" }}>
              <path
                d="M178 164 L181 183 L200 186 L181 189 L178 208 L175 189 L156 186 L175 183 Z"
                fill="#ffffff"
              />
              <circle cx="178" cy="186" r="10" fill={`url(#glow-warm-${id})`} />
            </g>
            {/* 魔法书页飞出的发光小纸鸟与音符星尘 */}
            <path
              className="fx-paper-bird pb1"
              d="M236 186 L245 178 L252 184 L243 185 Z"
              fill="#fffdf8"
            />
            <path
              className="fx-paper-bird pb2"
              d="M262 174 L270 168 L276 173 L268 174 Z"
              fill="#ffe8f2"
            />
            {/* 围绕相机与魔法书公转的金色胶片微光星点 */}
            <g className="fx-film-orbit" style={{ transformOrigin: "204px 206px" }}>
              <ellipse
                cx="204"
                cy="206"
                rx="132"
                ry="48"
                transform="rotate(-14 204 206)"
                stroke="#ffe19e"
                strokeWidth="1.6"
                strokeDasharray="6 14"
                opacity={isNight ? "0.85" : "0.58"}
              />
              <circle cx="76" cy="222" r="4" fill="#fff6d2" />
              <circle cx="330" cy="188" r="3.6" fill="#ffd2e6" />
              <circle cx="206" cy="156" r="3.2" fill="#ffffff" />
            </g>
            <path className="fx-twinkle t1" d="M294 118 L296 124 L302 126 L296 128 L294 134 L292 128 L286 126 L292 124 Z" fill="#fff7d6" />
          </g>
        ) : null}
      </svg>
    </div>
  );
}
