import { CakeIsland } from "./CakeIsland";
import { CameraIsland } from "./CameraIsland";
import { FerrisIsland } from "./FerrisIsland";
import { GiftIsland } from "./GiftIsland";
import { MoonIsland } from "./MoonIsland";
import type { IslandId } from "../data/islands";

interface IslandArtworkProps {
  id: IslandId;
  image: string;
  name: string;
  isNight: boolean;
  isFocused: boolean;
  visualScale?: number;
}

/**
 * 5 座浮空岛全部升级为独立高精手绘水彩 + 60fps 真物理分层 Canvas 组件，
 * 昼夜皆有专属活体动态与浪漫恋爱互动。
 */
export function IslandArtwork({
  id,
  image,
  name,
  isNight,
  isFocused,
  visualScale = 1,
}: IslandArtworkProps) {
  const wrapClass = `island-artwork-wrap island-kind-${id} ${isNight ? "is-night" : "is-day"}${
    isFocused ? " is-focused" : ""
  }`;

  return (
    <div className={wrapClass}>
      <div className="island-ambient-aura" aria-hidden="true" />
      {id === "gift" ? (
        <GiftIsland
          image={image}
          name={name}
          isFocused={isFocused}
          isNight={isNight}
          visualScale={visualScale}
        />
      ) : id === "ferris" ? (
        <FerrisIsland
          image={image}
          name={name}
          isFocused={isFocused}
          isNight={isNight}
          visualScale={visualScale}
        />
      ) : id === "moon" ? (
        <MoonIsland
          image={image}
          name={name}
          isFocused={isFocused}
          isNight={isNight}
          visualScale={visualScale}
        />
      ) : id === "cake" ? (
        <CakeIsland
          image={image}
          name={name}
          isFocused={isFocused}
          isNight={isNight}
          visualScale={visualScale}
        />
      ) : (
        <CameraIsland
          image={image}
          name={name}
          isFocused={isFocused}
          isNight={isNight}
          visualScale={visualScale}
        />
      )}
    </div>
  );
}
