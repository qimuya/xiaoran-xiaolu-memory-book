import { useMemo, useRef, useState, type FormEvent } from "react";
import { Toast } from "./Toast";
import type { WishCategory, WishItem } from "../types";
import { createId } from "../utils/date";

interface WishlistSectionProps {
  wishes: WishItem[];
  onChange: (wishes: WishItem[]) => void;
  onGlobalToast?: (message: string) => void;
  onHeartBurst?: () => void;
}

const categoryLabels: Record<WishCategory, string> = {
  food: "小冉和小芦想吃的东西",
  activity: "想一起做的事情",
};

const foodEmojis = ["🍲", "🍰", "🧋", "🍜", "🍗"];
const activityEmojis = ["🎬", "🌊", "📷", "🎡", "🌙"];

function getWishEmoji(wish: WishItem, index: number) {
  const pool = wish.category === "food" ? foodEmojis : activityEmojis;
  return pool[index % pool.length];
}

export function WishlistSection({
  wishes,
  onChange,
  onGlobalToast,
  onHeartBurst,
}: WishlistSectionProps) {
  const [form, setForm] = useState({
    category: "food" as WishCategory,
    title: "",
    note: "",
  });
  const [isAdding, setIsAdding] = useState(false);
  const [todayPlan, setTodayPlan] = useState<WishItem | null>(null);
  const [todayFood, setTodayFood] = useState<WishItem | null>(null);
  const [toast, setToast] = useState("");
  const toastTimerRef = useRef<number | null>(null);

  const groupedWishes = useMemo(
    () => ({
      food: wishes.filter((wish) => wish.category === "food"),
      activity: wishes.filter((wish) => wish.category === "activity"),
    }),
    [wishes],
  );

  const addWish = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.title.trim()) {
      return;
    }

    onChange([
      ...wishes,
      {
        id: createId("wish"),
        category: form.category,
        title: form.title.trim(),
        note: form.note.trim(),
        completed: false,
      },
    ]);
    setForm({ category: form.category, title: "", note: "" });
    setIsAdding(false);
    showToast(form.category === "food" ? "新的好吃的已经收进清单。" : "新的小心愿已经收好。");
  };

  const toggleWish = (id: string) => {
    const target = wishes.find((wish) => wish.id === id);
    onChange(
      wishes.map((wish) =>
        wish.id === id ? { ...wish, completed: !wish.completed } : wish,
      ),
    );
    if (target) {
      if (target.completed) {
        showToast("重新放回待完成。");
      } else {
        showToast("又完成了一个属于我们的约定 ♡");
        onHeartBurst?.();
      }
    }
  };

  const removeWish = (id: string) => {
    onChange(wishes.filter((wish) => wish.id !== id));
  };

  const drawTodayPlan = () => {
    const available = wishes.filter((wish) => !wish.completed);
    const pool = available.length > 0 ? available : wishes;
    const next = pool[Math.floor(Math.random() * pool.length)] ?? null;
    setTodayPlan(next);
    if (next) {
      showToast(`今日约会计划：${next.title}`);
      onHeartBurst?.();
    }
  };

  const drawTodayFood = () => {
    const foods = wishes.filter((wish) => wish.category === "food");
    const openFoods = foods.filter((wish) => !wish.completed);
    const pool = openFoods.length > 0 ? openFoods : foods;
    const next = pool[Math.floor(Math.random() * pool.length)] ?? null;
    setTodayFood(next);

    if (next) {
      showToast(`今天也要一起吃点好吃的：${next.title}`);
      onHeartBurst?.();
    }
  };

  const showToast = (message: string) => {
    if (onGlobalToast) {
      onGlobalToast(message);
      return;
    }

    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2200);
  };

  return (
    <section className="section-band section-soft" id="wishlist">
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">Wishlist</p>
          <h2>慢慢完成的小心愿</h2>
          <p className="section-lead">
            有些愿望很小，但和你有关就很重要。今天也要一起吃点好吃的。
          </p>
        </div>
        <div className="button-row">
          <button type="button" className="primary-button" onClick={drawTodayPlan}>
            🌷 随机今日约会
          </button>
          <button type="button" onClick={() => setIsAdding(true)}>
            🍰 添加美食/心愿
          </button>
        </div>
      </div>

      {todayPlan ? (
        <article className="today-plan" aria-live="polite">
          <span>今日抽到</span>
          <strong>{todayPlan.title}</strong>
          {todayPlan.note ? <p>{todayPlan.note}</p> : null}
        </article>
      ) : null}

      {todayFood ? (
        <article className="today-plan today-food" aria-live="polite">
          <span>今日美食</span>
          <strong>{todayFood.title}</strong>
          {todayFood.note ? <p>{todayFood.note}</p> : null}
        </article>
      ) : null}

      {isAdding ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setIsAdding(false)}
        >
          <form
            className="wish-form tool-panel form-modal"
            onSubmit={addWish}
            role="dialog"
            aria-modal="true"
            aria-label="添加心愿"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={() => setIsAdding(false)}
              aria-label="关闭添加心愿"
            >
              ×
            </button>
            <h3>把新的期待放进清单</h3>
            <div className="form-grid">
              <label>
                分类
                <select
                  value={form.category}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      category: event.target.value as WishCategory,
                    }))
                  }
                >
                  <option value="food">想去吃的</option>
                  <option value="activity">想一起做的</option>
                </select>
              </label>
              <label>
                标题
                <input
                  value={form.title}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder="例如 夜市吃热汤面"
                />
              </label>
            </div>
            <label>
              备注
              <input
                value={form.note}
                onChange={(event) =>
                  setForm((current) => ({ ...current, note: event.target.value }))
                }
                placeholder="加一点小条件或期待"
              />
            </label>
            <button type="submit" className="primary-button">
              🎀 加入清单
            </button>
          </form>
        </div>
      ) : null}

      <div className="wishlist-grid">
        {(Object.keys(categoryLabels) as WishCategory[]).map((category) => (
          <div className="wish-column" key={category}>
            <div className="wish-column-heading">
              <div>
                <p>{category === "food" ? "Food Notes" : "Tiny Plans"}</p>
                <h3>{categoryLabels[category]}</h3>
              </div>
              {category === "food" ? (
                <button type="button" onClick={drawTodayFood}>
                  🧋 随机今日美食
                </button>
              ) : null}
            </div>
            <div className="wish-list">
              {groupedWishes[category].map((wish, index) => (
                <article
                  className={`wish-card wish-${wish.category} ${
                    wish.completed ? "is-done" : ""
                  }`}
                  key={wish.id}
                >
                  <span className="wish-emoji">
                    {getWishEmoji(wish, index)}
                  </span>
                  <span className="wish-category">{categoryLabels[wish.category]}</span>
                  <label className="wish-check">
                    <input
                      type="checkbox"
                      checked={wish.completed}
                      onChange={() => toggleWish(wish.id)}
                    />
                    <span>{wish.title}</span>
                  </label>
                  {wish.note ? <p>{wish.note}</p> : null}
                  <span className="wish-status">
                    {wish.completed ? "完成啦 ✓" : "等我们一起去完成"}
                  </span>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => removeWish(wish.id)}
                  >
                    删除
                  </button>
                </article>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Toast message={toast} />
    </section>
  );
}
