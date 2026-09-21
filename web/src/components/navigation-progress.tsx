import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const FINISH_DELAY_MS = 300;

// 路由切换时顶部一条细进度条: 路径变化立刻显示, 300ms 后走完并淡出。
export function NavigationProgress() {
  const { pathname } = useLocation();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 路径一变就重放一次动画, 效果体内不需要读路径值
  useEffect(() => {
    setVisible(true);
    setProgress(70);
    const finish = setTimeout(() => setProgress(100), 50);
    const hide = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, FINISH_DELAY_MS);
    return () => {
      clearTimeout(finish);
      clearTimeout(hide);
    };
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 bg-primary transition-[width,opacity] duration-200 ease-out"
      style={{ width: `${progress}%`, opacity: visible ? 1 : 0 }}
    />
  );
}
