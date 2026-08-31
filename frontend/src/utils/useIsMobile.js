import { useEffect, useState } from 'react';

// 与 antd Sider breakpoint="lg" 保持一致:小于 992px 视为移动端
export default function useIsMobile(maxWidth = 991) {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(`(max-width: ${maxWidth}px)`).matches);

  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${maxWidth}px)`);
    const onChange = (e) => setIsMobile(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [maxWidth]);

  return isMobile;
}
